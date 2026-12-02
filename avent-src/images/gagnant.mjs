// Image « Bravo [prénom] ! » publiée sur les réseaux juste après le tirage de midi (publication 1080 × 1350, story 1080 × 1920).
// Dessinée sur le serveur, au moment où le robot de Synergia la demande : satori (mise en page → SVG),
// resvg (SVG → pixels) et jpeg-js (pixels → JPEG, seul format accepté par Instagram). Outils installés le 02/12/2026
// avec l'accord d'Allan, regroupés dans netlify/avent-coeur.mjs par construire.mjs (rien à installer chez Netlify).
// Même charte que les visuels du jour (avent-src/visuels/gabarit.mjs) ; aucune image générée par IA.
import satori from 'satori';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import jpeg from 'jpeg-js';
import wasmResvg from '@resvg/resvg-wasm/index_bg.wasm';
import oswald500 from './polices/oswald-500.ttf';
import oswald700 from './polices/oswald-700.ttf';
import dmsans400 from './polices/dmsans-400.ttf';
import dmsans700 from './polices/dmsans-700.ttf';

export const FORMATS_GAGNANT = { post: { l: 1080, h: 1350 }, story: { l: 1080, h: 1920 } };
const UNIVERS_DU_JOUR = ['psy', 'gav', 'quiz', '80s']; // comme gabarit.mjs : j % 4
const TEINTES = { gav: '#3D5DC0', psy: '#E0243C', '80s': '#FF3EA5', quiz: '#9D4EDD', final: '#FFD740' };
const ORANGE = '#FF6B00', OR = '#FFD740', CREME = '#F0EBE2', NOIR = '#0a0a0a';
export const universDe = (j) => (j >= 24 ? 'final' : UNIVERS_DU_JOUR[j % 4]);

const POLICES = [
  { name: 'Oswald', data: oswald500, weight: 500, style: 'normal' },
  { name: 'Oswald', data: oswald700, weight: 700, style: 'normal' },
  { name: 'DM Sans', data: dmsans400, weight: 400, style: 'normal' },
  { name: 'DM Sans', data: dmsans700, weight: 700, style: 'normal' },
];

let resvgPret = null;
const preparerResvg = () => (resvgPret ||= initWasm(wasmResvg));

/** Le prénom tel qu'il peut s'écrire sur l'image : lettres latines (accents compris), espace, tiret, apostrophe. */
export function prenomAffichable(brut) {
  const p = String(brut || '').normalize('NFC')
    .replace(/[^A-Za-zÀ-ÖØ-öø-ÿĀ-žƀ-ɏ' ’.-]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 24).trim();
  return /[A-Za-zÀ-ÖØ-öø-ÿĀ-žƀ-ɏ].*[A-Za-zÀ-ÖØ-öø-ÿĀ-žƀ-ɏ]/.test(p) ? p : '';
}

// Petit constructeur d'éléments pour satori (pas de JSX ici).
const e = (style, ...enfants) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: enfants.length === 1 ? enfants[0] : enfants } });
const t = (style, texte) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: texte } });

/** Confettis fixes (toujours au même endroit : l'image d'un même gagnant ne change pas d'un appel à l'autre). */
function confettis(l, h, teinte, n) {
  const couleurs = [OR, ORANGE, teinte, CREME];
  let s = 41;
  const alea = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const cote = alea() < 0.5 ? 0 : 0.8; const x = Math.round((cote + alea() * 0.2) * l), y = Math.round((0.04 + alea() * 0.66) * h);
    const taille = 8 + Math.round(alea() * 14), rond = alea() < 0.45;
    out.push({ type: 'div', props: { style: { position: 'absolute', left: x, top: y, width: taille, height: rond ? taille : Math.round(taille * 0.45), borderRadius: rond ? taille : 2, background: couleurs[i % couleurs.length], opacity: 0.55 + alea() * 0.35, transform: `rotate(${Math.round(alea() * 180)}deg)` } } });
  }
  return out;
}

const logo = (taille) => e({ alignItems: 'baseline', fontFamily: 'Oswald', fontSize: taille, lineHeight: 1, letterSpacing: -1 },
  t({ fontWeight: 700, color: '#fff' }, 'GAME'), t({ fontWeight: 500, color: '#fff' }, 'DOOR'), t({ fontWeight: 700, color: ORANGE }, '·41'));

function porte(j, largeur, teinte) {
  const sombre = teinte === TEINTES.final;
  return e({ width: largeur, height: Math.round(largeur * 1.45), alignItems: 'center', justifyContent: 'center', borderRadius: '14px 14px 5px 5px', backgroundImage: `linear-gradient(160deg, ${teinte} 0%, ${teinte} 45%, #111 160%)`, boxShadow: `0 0 0 8px ${NOIR}, 0 0 0 13px ${OR}`, transform: 'rotate(-3deg)' },
    t({ fontFamily: 'Oswald', fontWeight: 700, fontSize: Math.round(largeur * 0.66), lineHeight: 1, color: sombre ? '#1a1400' : '#fff' }, String(j)));
}

/** Taille du prénom selon sa longueur, pour qu'il tienne sur une ligne. */
const tailleNom = (nom, story) => { const n = [...nom].length; const max = story ? 150 : 132; return n <= 7 ? max : Math.max(64, Math.round(max * 7.5 / n)); };
const tailleLot = (lot, story) => { const n = lot.length; return story ? (n > 70 ? 46 : 56) : (n > 70 ? 40 : 48); };

/**
 * Arbre de la page. `annonce` :
 *  { jour, prenom, lot, participants }                 gagnant d'une porte (jour 1 à 24)
 *  { demain: { jour, lot } }                           la porte du jour, rappelée en bas (absente le 25)
 *  { fin: [{ titre, prenom, lot }, …] }                le 25 décembre : porte 24, grand tirage, tirage des 24 portes
 */
export function pageGagnant(annonce, format) {
  const { l, h } = FORMATS_GAGNANT[format];
  const story = format === 'story';
  const fin = Array.isArray(annonce.fin);
  const teinte = TEINTES[fin ? 'final' : universDe(annonce.jour)];
  const fond = { position: 'absolute', left: 0, top: 0, width: l, height: h, backgroundColor: NOIR, backgroundImage: `linear-gradient(180deg, ${NOIR} 0%, ${teinte}55 ${story ? 40 : 38}%, ${teinte}33 ${story ? 52 : 50}%, ${NOIR} 88%)` };
  const haut = [
    logo(story ? 64 : 58),
    t({ marginTop: story ? 40 : 26, fontFamily: 'Oswald', fontWeight: 500, fontSize: story ? 40 : 36, letterSpacing: 5, color: ORANGE }, 'CALENDRIER DE L’AVENT'),
  ];
  let milieu;
  if (!fin) {
    const nom = (annonce.prenom || '').toLocaleUpperCase('fr-FR');
    milieu = [
      t({ marginTop: 4, fontFamily: 'Oswald', fontWeight: 700, fontSize: story ? 62 : 54, color: '#fff' }, 'TIRAGE DE LA PORTE ' + annonce.jour),
      e({ marginTop: story ? 70 : 40 }, porte(annonce.jour, story ? 230 : 190, teinte)),
      t({ marginTop: story ? 70 : 44, fontFamily: 'Oswald', fontWeight: 500, fontSize: story ? 56 : 48, letterSpacing: 6, color: OR }, nom ? 'BRAVO' : 'BRAVO À NOTRE GAGNANT'),
      nom ? t({ fontFamily: 'Oswald', fontWeight: 700, fontSize: tailleNom(nom, story), lineHeight: 1.05, color: '#fff', textAlign: 'center' }, nom + ' !') : t({}, ''),
      t({ marginTop: story ? 34 : 22, fontFamily: 'DM Sans', fontWeight: 400, fontSize: story ? 40 : 34, color: CREME }, 'qui remporte'),
      t({ marginTop: 8, maxWidth: l - 140, fontFamily: 'Oswald', fontWeight: 700, fontSize: tailleLot(annonce.lot, story), lineHeight: 1.15, color: OR, textAlign: 'center', justifyContent: 'center' }, annonce.lot.toLocaleUpperCase('fr-FR')),
      annonce.participants > 1 ? t({ marginTop: story ? 30 : 18, fontFamily: 'DM Sans', fontWeight: 400, fontSize: story ? 32 : 28, color: CREME }, 'Tiré au sort parmi ' + annonce.participants + ' participants') : t({}, ''),
    ];
  } else {
    milieu = [
      t({ marginTop: 4, fontFamily: 'Oswald', fontWeight: 700, fontSize: story ? 66 : 56, color: '#fff' }, 'LES GRANDS GAGNANTS'),
      e({ flexDirection: 'column', alignItems: 'stretch', width: l - 140, marginTop: story ? 60 : 34 },
        ...annonce.fin.map((x, i) => e({ flexDirection: 'column', alignItems: 'center', marginTop: i ? (story ? 34 : 22) : 0, padding: story ? '26px 24px' : '18px 22px', borderRadius: 18, border: `3px solid ${OR}`, backgroundColor: 'rgba(0,0,0,.55)' },
          t({ fontFamily: 'Oswald', fontWeight: 500, fontSize: story ? 38 : 32, letterSpacing: 4, color: OR }, x.titre.toLocaleUpperCase('fr-FR')),
          t({ marginTop: 4, fontFamily: 'Oswald', fontWeight: 700, fontSize: story ? 84 : 66, lineHeight: 1.05, color: '#fff' }, x.prenom ? x.prenom.toLocaleUpperCase('fr-FR') : 'PAS DE GAGNANT'),
          t({ marginTop: 6, fontFamily: 'DM Sans', fontWeight: 400, fontSize: story ? 32 : 28, color: CREME, textAlign: 'center', justifyContent: 'center' }, x.lot)))),
    ];
  }
  const bas = annonce.demain
    ? ['AUJOURD’HUI, PORTE ' + annonce.demain.jour + ' : ' + annonce.demain.lot.toLocaleUpperCase('fr-FR'), 'gamedoor41.fr/calendrier-de-l-avent']
    : [fin ? 'MERCI D’AVOIR JOUÉ · JOYEUX NOËL' : 'UN DÉFI D’UNE MINUTE · UN GAGNANT PAR JOUR', 'gamedoor41.fr/calendrier-de-l-avent'];
  // (satori compte la largeur sans les marges intérieures : on les retire de la largeur)
  const bande = e({ position: 'absolute', left: story ? 70 : 0, width: story ? l - 140 - 48 : l - 80, bottom: story ? 250 : 0, flexDirection: 'column', alignItems: 'center', backgroundColor: ORANGE, color: NOIR, padding: story ? '26px 24px' : '24px 40px 28px', borderRadius: story ? 18 : 0 },
    t({ fontFamily: 'Oswald', fontWeight: 500, fontSize: story ? 32 : 30, letterSpacing: 2, textAlign: 'center', justifyContent: 'center' }, bas[0]),
    t({ marginTop: 6, fontFamily: 'Oswald', fontWeight: 700, fontSize: story ? 46 : 46, letterSpacing: 1 }, bas[1].toLocaleUpperCase('fr-FR')));
  return e({ position: 'relative', width: l, height: h, flexDirection: 'column', alignItems: 'center', fontFamily: 'DM Sans', color: '#fff' },
    { type: 'div', props: { style: fond } },
    ...confettis(l, h, teinte, story ? 46 : 38),
    e({ position: 'absolute', left: 0, top: story ? 200 : 56, width: l, flexDirection: 'column', alignItems: 'center' }, ...haut, ...milieu),
    bande);
}

/** JPEG de l'image du gagnant (Buffer). */
export async function dessinerGagnant(annonce, format) {
  const { l, h } = FORMATS_GAGNANT[format];
  const svg = await satori(pageGagnant(annonce, format), { width: l, height: h, fonts: POLICES });
  await preparerResvg();
  const rendu = new Resvg(svg, { fitTo: { mode: 'width', value: l } }).render();
  const donnees = jpeg.encode({ data: Buffer.from(rendu.pixels), width: rendu.width, height: rendu.height }, 88).data;
  rendu.free?.();
  return Buffer.from(donnees);
}
