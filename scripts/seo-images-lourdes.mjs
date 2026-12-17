#!/usr/bin/env node
/**
 * Allege les images de plus de 300 Ko appelees par les pages (audit du
 * cockpit SEO, 17/12/2026).
 *
 *  - Les grands originaux servis comme plus grande taille d'un srcset
 *    (jusqu'a 4032 px de large) : on cree une version « -1440w » (ou a la
 *    largeur d'origine si elle est plus petite) sous 280 Ko et on y fait
 *    pointer les pages. L'ORIGINAL N'EST PAS TOUCHE.
 *  - Les PNG de secours (-480w, -720w, -768w), lus seulement par les
 *    navigateurs sans WebP/AVIF : recompresses sur place en palette.
 *
 * Relancable : ne refait pas ce qui est deja fait.
 * Usage : node scripts/seo-images-lourdes.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RACINE = path.resolve(import.meta.dirname, '..');
const SEUIL = 300 * 1024;
const CIBLE = 280 * 1024;
const LARGEUR_MAX = 1440;
const HORS = new Set(['node_modules', 'editeur', 'editeur-src', 'netlify', 'scripts', 'signatures',
  'apps-script', 'avent-src', 'img', 'css', 'js', 'fonts', 'video', 'data']);

function pages(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || HORS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) pages(p, out);
    else if (e.name === 'index.html') out.push(p);
  }
  return out;
}

const BALISE = /<(?:img|source)\b[^>]*>/g;
const fichiers = pages(RACINE);
const contenus = new Map(fichiers.map((f) => [f, fs.readFileSync(f, 'utf8')]));

/* 1. Inventaire des images lourdes appelees dans une balise img / source. */
const lourdes = new Set();
for (const html of contenus.values()) {
  for (const b of html.matchAll(BALISE)) {
    for (const m of b[0].matchAll(/\/img\/[^"\s,?]+\.(?:jpe?g|png|webp|avif)/g)) {
      const disque = path.join(RACINE, decodeURI(m[0]));
      if (fs.existsSync(disque) && fs.statSync(disque).size > SEUIL) lourdes.add(m[0]);
    }
  }
}

async function encoder(source, largeur, ext) {
  const qualites = ext === 'avif' ? [55, 50, 45, 40] : ext === 'webp' ? [78, 72, 66, 60] : [80, 76, 72, 68, 64, 60];
  let dernier;
  for (const q of qualites) {
    let img = sharp(source).rotate().resize({ width: largeur, withoutEnlargement: true });
    if (ext === 'avif') img = img.avif({ quality: q, effort: 6 });
    else if (ext === 'webp') img = img.webp({ quality: q, effort: 6 });
    else img = img.jpeg({ quality: q, mozjpeg: true });
    dernier = await img.toBuffer();
    if (dernier.length <= CIBLE) return { buf: dernier, q };
  }
  return { buf: dernier, q: qualites.at(-1) };
}

const remplacements = []; /* [ancienne adresse, nouvelle adresse, largeur] */
const journal = [];

for (const adresse of [...lourdes].sort()) {
  const disque = path.join(RACINE, decodeURI(adresse));
  const ext = adresse.split('.').pop().toLowerCase().replace('jpeg', 'jpg');
  const avant = fs.statSync(disque).size;

  if (/-\d+w\.png$/.test(adresse)) {
    /* PNG de secours : palette, sur place. */
    const entree = fs.readFileSync(disque);
    let mieux = null;
    for (const q of [90, 80, 70]) {
      const buf = await sharp(entree).png({ palette: true, quality: q, effort: 10, compressionLevel: 9 }).toBuffer();
      mieux = buf;
      if (buf.length <= CIBLE) break;
    }
    if (mieux.length < avant) {
      fs.writeFileSync(disque, mieux);
      journal.push(`${adresse} : ${Math.round(avant / 1024)} Ko > ${Math.round(mieux.length / 1024)} Ko (PNG de secours)`);
    }
    continue;
  }

  if (/-\d+w\.[a-z]+$/.test(adresse)) { journal.push(`${adresse} : deja une declinaison, laissee (${Math.round(avant / 1024)} Ko)`); continue; }

  const meta = await sharp(disque).metadata();
  const tourne = (meta.orientation || 1) >= 5;
  const largeurReelle = tourne ? meta.height : meta.width;
  const largeur = Math.min(largeurReelle, LARGEUR_MAX);
  const nouvelle = adresse.replace(/\.([a-z]+)$/i, `-${largeur}w.$1`);
  const sortie = path.join(RACINE, decodeURI(nouvelle));
  if (!fs.existsSync(sortie)) {
    const { buf, q } = await encoder(disque, largeur, ext);
    fs.writeFileSync(sortie, buf);
    journal.push(`${adresse} (${largeurReelle} px, ${Math.round(avant / 1024)} Ko) > ${nouvelle} : ${Math.round(buf.length / 1024)} Ko (qualite ${q})`);
  }
  remplacements.push([adresse, nouvelle, largeur]);
}

/* 2. Les pages pointent vers les versions allegees (balises img / source seulement). */
let pagesModifiees = 0;
for (const [f, html] of contenus) {
  const neuf = html.replace(BALISE, (balise) => {
    let b = balise;
    for (const [ancienne, nouvelle, largeur] of remplacements) {
      const a = ancienne.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      b = b.replace(new RegExp(a + '(\\s+)\\d+w', 'g'), nouvelle + '$1' + largeur + 'w');
      b = b.replace(new RegExp(a + '(?=["\\s,])', 'g'), nouvelle);
    }
    return b;
  });
  if (neuf !== html) { fs.writeFileSync(f, neuf, 'utf8'); pagesModifiees++; }
}

console.log(journal.join('\n'));
console.log(`\n${lourdes.size} image(s) lourde(s) trouvee(s), ${pagesModifiees} page(s) mise(s) a jour`);
