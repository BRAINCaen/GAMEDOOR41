#!/usr/bin/env node
// Fabrique les fonctions serveur du calendrier de l'Avent.
//   node avent-src/construire.mjs
// Tout est regroupé dans netlify/avent-coeur.mjs (aucune dépendance à installer chez Netlify).
// Les outils (esbuild, @netlify/blobs) sont ceux de l'éditeur : editeur-src/node_modules.
import { writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = join(ICI, '..');
const OUTILS = join(RACINE, 'editeur-src', 'node_modules');
// Outils de dessin de l'image du gagnant (satori, resvg, jpeg-js) : npm install dans avent-src (accord d'Allan du 02/12/2026).
const OUTILS_IMAGES = join(ICI, 'node_modules');
const { build } = await import(pathToFileURL(join(OUTILS, 'esbuild', 'lib', 'main.js')).href);

const COEUR = join(RACINE, 'netlify', 'avent-coeur.mjs');
await build({
  entryPoints: [join(ICI, 'entree.mjs')],
  outfile: COEUR,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  nodePaths: [OUTILS_IMAGES, OUTILS],
  loader: { '.ttf': 'binary', '.wasm': 'binary' },
  minify: false,
  legalComments: 'none',
  // `require` : certains outils de dessin en ont besoin (fichier ESM).
  banner: { js: "// Fichier construit par avent-src/construire.mjs — ne pas modifier à la main.\nimport { createRequire as __avent_require } from 'node:module';\nconst require = __avent_require(import.meta.url);" },
  logLevel: 'warning',
});
const tete = '// Calendrier de l’Avent — écrit par avent-src/construire.mjs.\n';
writeFileSync(join(RACINE, 'netlify', 'functions', 'avent.mjs'), tete + `import { gererAvent } from '../avent-coeur.mjs';

export default async (req, context) => gererAvent(req, context);

export const config = { path: '/api/avent/*' };
`);
writeFileSync(join(RACINE, 'netlify', 'functions', 'avent-tirage.mjs'), tete + `// Fonction planifiée, toutes les demi-heures : tirage de la veille dès midi, mail au gagnant, bilan à l'équipe.
import { tirageDuJour } from '../avent-coeur.mjs';

export default async () => { await tirageDuJour(); };

export const config = { schedule: '1,31 * * * *' };
`);
writeFileSync(join(RACINE, 'netlify', 'functions', 'avent-image.mjs'), tete + `// Image « Bravo [prénom] ! » du gagnant, demandée par Meta quand le robot de Synergia publie (404 avant le tirage).
import { imageAvent } from '../avent-coeur.mjs';

export default async (req) => imageAvent(req);

export const config = { path: '/img/avent/gagnant-*' };
`);
console.log('Calendrier de l’Avent construit : netlify/avent-coeur.mjs (' + Math.round(statSync(COEUR).size / 1024) + ' Ko) + 3 fonctions.');
