#!/usr/bin/env node
/**
 * Corrections issues de l'export du cockpit SEO de Synergia (17/12/2026).
 *
 *  1. Plan du site : /alternance/ (page en noindex) retiree, /reserver/ ajoutee.
 *  2. Adresse canonique sur /restauration-seminaire/.
 *  3. Apercu de partage (Open Graph) sur les 6 pages qui n'en avaient pas.
 *  4. Titres de plus de 60 caracteres et descriptions de plus de 160 :
 *     raccourcis, mot-cle au debut. On ne change aucun fait (prix, ages,
 *     capacites) : on retire des mots, on n'en invente pas.
 *
 * Le script peut etre relance : il ne refait pas ce qui est deja fait.
 * Usage : node scripts/seo-corrections-cockpit.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const RACINE = path.resolve(import.meta.dirname, '..');
const lire = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');
const ecrire = (f, s) => fs.writeFileSync(path.join(RACINE, f), s, 'utf8');
const fichier = (page) => (page === '' ? 'index.html' : page + '/index.html');

/* Texte tel que Google l'affiche : une entite vaut un caractere. */
const affiche = (s) => s
  .replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&eacute;/g, 'é')
  .replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const pourTitre = (s) => s.replace(/&/g, '&amp;');
const pourAttribut = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const journal = [];
const alertes = [];

/* ------------------------------------------------------------------ */
/* 1. Plan du site                                                     */
/* ------------------------------------------------------------------ */
{
  let xml = lire('sitemap.xml');
  const avant = xml;
  xml = xml.replace(/[ \t]*<url>\s*<loc>https:\/\/gamedoor41\.fr\/alternance\/<\/loc>[\s\S]*?<\/url>\s*\n/, '');
  if (!xml.includes('<loc>https://gamedoor41.fr/reserver/</loc>')) {
    const repere = /([ \t]*<url>\s*<loc>https:\/\/gamedoor41\.fr\/contact\/<\/loc>)/;
    if (!repere.test(xml)) alertes.push('sitemap : repere /contact/ introuvable, /reserver/ non ajoutee');
    xml = xml.replace(repere,
      '  <url>\n    <loc>https://gamedoor41.fr/reserver/</loc>\n    <lastmod>2026-12-17</lastmod>\n' +
      '    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>\n$1');
  }
  if (xml !== avant) { ecrire('sitemap.xml', xml); journal.push('sitemap.xml : /alternance/ retiree, /reserver/ ajoutee'); }
}

/* ------------------------------------------------------------------ */
/* 2 et 3. Canonique et apercu de partage                              */
/* ------------------------------------------------------------------ */
const SANS_APERCU = ['mentions-legales', 'politique-confidentialite', 'politique-cookies',
  'termes-conditions', 'alternance', 'restauration-seminaire'];

function completerEntete(page) {
  const f = fichier(page);
  let html = lire(f);
  const avant = html;
  const url = 'https://gamedoor41.fr/' + page + '/';

  if (!/<link rel="canonical"/.test(html)) {
    html = html.replace(/(\n[ \t]*<meta name="robots"[^>]*>)/, '$1\n  <link rel="canonical" href="' + url + '">');
  }
  if (!/property="og:title"/.test(html)) {
    const titre = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
    const desc = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/) || [])[1];
    if (!titre || !desc) { alertes.push(f + ' : titre ou description introuvable, apercu non ajoute'); return; }
    const t = pourAttribut(affiche(titre));
    const bloc = [
      '<meta property="og:title" content="' + t + '">',
      '<meta property="og:description" content="' + desc + '">',
      '<meta property="og:url" content="' + url + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:locale" content="fr_FR">',
      '<meta property="og:site_name" content="GAMEDOOR·41">',
      '<meta property="og:image" content="https://gamedoor41.fr/img/og/og-default.jpg">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="' + t + '">',
      '<meta name="twitter:description" content="' + desc + '">',
      '<meta name="twitter:image" content="https://gamedoor41.fr/img/og/og-default.jpg">',
    ].map((l) => '  ' + l).join('\n');
    if (!/<link rel="canonical"[^>]*>/.test(html)) { alertes.push(f + ' : pas de canonique, apercu non ajoute'); return; }
    html = html.replace(/(<link rel="canonical"[^>]*>)/, '$1\n' + bloc);
  }
  if (html !== avant) { ecrire(f, html); journal.push(f + ' : canonique / apercu de partage'); }
}

/* ------------------------------------------------------------------ */
/* 4. Titres et descriptions                                           */
/* ------------------------------------------------------------------ */
/* {AVIS} = nombre d'avis deja present dans la page (le robot de nuit le tient a jour). */
const PAGES = {
  '': {
    t: 'Escape Game Caen-Mondeville, Quiz Game | GAMEDOOR·41 ★ 4.9/5',
    d: 'Escape game (3 univers, 5 salles, game master acteur) et quiz game sur plateau TV à Mondeville, à 5 min de Caen. ★ 4.9/5 sur {AVIS} avis Google. Réservez 7j/7.',
  },
  'escape-game-caen': {
    t: 'Escape Game Caen : quelle salle choisir ? | GAMEDOOR·41',
    d: "Horreur à Psychiatric, enquête à Garde à Vue ou fun rétro à Back to the 80's : comparez nos 3 escape games à Mondeville, près de Caen. 2 à 6 joueurs, dès 24 €.",
  },
  'escape-game-caen/psychiatric': {
    t: 'Escape Game Horreur à Caen : Psychiatric | GAMEDOOR·41',
    d: "Escape game d'horreur à Caen-Mondeville : Psychiatric, l'hôpital psychiatrique oppressant, jamais gore, game master acteur. 2 à 6 joueurs, dès 12 ans, dès 24 €.",
  },
  'escape-game-caen/garde-a-vue': {
    t: 'Garde à Vue — Escape Game Famille à Caen | GAMEDOOR·41',
  },
  'escape-game-caen/back-to-the-80s': {
    t: "Back to the 80's — Escape Game Fun à Caen | GAMEDOOR·41",
  },
  'escape-game-mondeville': {
    t: 'Escape Game Mondeville : GAMEDOOR·41, 41 bis rue Pasteur',
    d: "L'escape game de Mondeville, c'est GAMEDOOR·41 (escape games BRAIN) : 41 bis rue Pasteur, ZAC Calix, parking privé, 5 salles. Rue Pasteur, pas route de Paris.",
  },
  'quiz-game-caen': {
    t: 'Quiz Game Caen-Mondeville & Blind Test · Vrai plateau TV',
    d: "Quiz game à Caen-Mondeville sur un vrai plateau TV : buzzers, blind test, 15 émissions. Quizz ou quiz room, c'est ici : 4 à 16 candidats, 60 min, dès 15 €/pers.",
  },
  'team-building-caen': {
    t: 'Team Building Caen : escape game & quiz dès 13,64 € HT',
    d: "Team building à Caen : escape game, quiz plateau TV, soirée d'équipe, de 2 à 46 collaborateurs. 750 entreprises depuis 2017, devis sous 48h, facture entreprise.",
  },
  'anniversaire-caen': {
    t: 'Anniversaire enfant, ado, adulte à Caen · Escape & Quiz Game',
    d: "Anniversaire à Caen-Mondeville : quiz Kids dès 8 ans, escape game dès 7 ans avec un adulte, formules ados et adultes, jusqu'à 46 invités. Dès 15 €/pers.",
  },
  'tarifs': {
    t: 'Tarifs Escape Game & Quiz Caen · Dès 15€/pers | GAMEDOOR·41',
    d: "Prix escape game à Caen-Mondeville : 24 à 37 €/pers. selon l'équipe ; quiz plateau TV : 15 à 21 €/pers. Tout compris, tarif étudiant, CSE, ANCV. Réservez 7j/7.",
  },
  'brain-devient-gamedoor41': {
    t: "Brain Escape Game Caen : le lieu s'appelle GAMEDOOR·41",
    d: "Brain Caen s'appelle désormais GAMEDOOR·41. Les escape games BRAIN et le quiz Buzz Your Brain y sont toujours : même équipe, même adresse, mêmes salles.",
  },
  'code-promo': {
    t: 'Codes promo & réductions GAMEDOOR·41 : la liste officielle',
    d: 'Codes promo valables chez GAMEDOOR·41 (escape game & quiz à Caen) : CEZAM, Trip Normand, PAN, City Pass, CSE, ANCV, mariage, tarif étudiant. Où saisir le code.',
  },
  'faq': {
    t: 'FAQ escape game & quiz à Caen : vos questions | GAMEDOOR·41',
    d: "Vos questions sur l'escape game et le quiz Buzz Your Brain à Caen : âge, prix, réservation, accès, peur, groupes, carte cadeau. Les réponses de GAMEDOOR·41.",
  },
  'moyens-de-paiement': {
    t: 'Moyens de paiement : carte, PayPal, chacun sa part',
  },
  'references-entreprises-caen': {
    d: '750+ entreprises accueillies depuis 2017. GAMEDOOR·41 : team building à Caen pour PME, grands groupes, banques, collectivités. Escape game et quiz entreprise.',
  },
  'reserver': {
    d: 'Réservez votre escape game ou quiz game chez GAMEDOOR·41 à Mondeville, près de Caen : disponibilités en direct, paiement en ligne sécurisé, combo escape + quiz.',
  },
  'restauration-seminaire': {
    d: "Repas de votre groupe chez GAMEDOOR·41 : accueil café, plateaux-repas et apéritif dînatoire, servis froids en salle d'accueil privatisée. Devis sous 48 h.",
  },
  'alternance': {
    d: 'Les recrutements en alternance 2026 chez GAMEDOOR·41 sont terminés. Merci pour toutes les candidatures reçues. Prochaines opportunités : contact@gamedoor41.fr.',
  },

  /* ---- Magazine ---- */
  'post/activites-indoor-caen-pluie': { t: 'Activités indoor à Caen quand il pleut — 12 idées' },
  'post/anniversaire-ado-caen': {
    d: "Anniversaire ado à Caen (13-17 ans) : escape game Garde à Vue ou Psychiatric, quiz Buzz Your Brain en autonomie. Dès 18 €/pers, jusqu'à 30 ados.",
  },
  'post/anniversaire-enfant-caen': {
    d: "Anniversaire enfant à Caen (7-12 ans) : escape game Back to the 80's, quiz Kids avec buzzers. À 5 min de Caen centre. Dès 15 €/pers, 4 à 30 enfants. Réservez !",
  },
  'post/caen-4eme-ville-etudiante-2026': {
    t: 'Caen, 4ᵉ ville étudiante 2026 · Idées de sorties',
    d: "Caen, 4ᵉ ville étudiante au classement L'Étudiant 2026 : pourquoi, et nos idées de sorties entre étudiant·es (escape game, quiz, −10 % étudiant).",
  },
  'post/canicule-caen-escape-game-climatise': {
    d: "Canicule à Caen ? Notre escape game Back to the 80's est climatisé : 60 min au frais, classé Top 100 The Escapers 2026. Dès 7 ans. Réservation 7j/7.",
  },
  'post/carte-cadeau-escape-quiz-caen': {
    t: "Le cadeau qu'il vous faut : carte cadeau escape game à Caen",
  },
  'post/chacun-paie-sa-part-escape-game-caen': { t: 'Chacun paie sa part : escape game et quiz à Caen' },
  'post/escape-game-a-deux-astuces-avantages': { t: 'Escape Game à deux à Caen — Astuces & avantages' },
  'post/escape-game-back-to-80s-famille-caen': { t: "Escape game en famille : Back to the 80's à Caen" },
  'post/escape-game-caen-tarif-etudiant': {
    d: "Tarif étudiant escape game à Caen : −10 % sur toutes nos salles, 7j/7 hors juillet-août. Prix exacts, conditions, mode d'emploi, formats BDE jusqu'à 46 pers.",
  },
  'post/escape-game-ou-action-game-caen': {
    t: 'Action Game ou Escape Game à Caen ? Comment choisir',
    d: "Action game ou escape game à Caen : 2 formats immersifs très différents. Notre guide pour choisir selon votre groupe et l'occasion, et où en est Death Zone.",
  },
  'post/evjf-evg-caen-quiz-buzz-your-brain': { t: 'EVJF & EVG à Caen — Vivez le Quiz Buzz Your Brain' },
  'post/halloween-caen-escape-game-psychiatric': {
    t: "Halloween à Caen : Psychiatric, l'escape game épouvante",
    d: "Halloween à Caen : Psychiatric, l'escape game hôpital psychiatrique de Mondeville, fait peur toute l'année. 2 salles en duel, dès 12 ans, dès 24 €.",
  },
  'post/horror-quiz-caen': {
    t: 'HORROR QUIZ à Caen — le quiz télé qui fait peur',
    d: "HORROR QUIZ, l'émission du quiz Buzz Your Brain : plateau TV rouge sang, jumpscares, méchants cultes du cinéma. 4 à 16 joueurs, dès 15 €, près de Caen.",
  },
  'post/payer-en-4-fois-avec-paypal-escape-game-caen': { t: 'Payer en 4 fois avec PayPal son escape game à Caen' },
  'post/plages-debarquement-caen': {
    t: 'Plages du Débarquement : que faire à Caen avant ou après ?',
    d: 'Vous visitez les plages du Débarquement depuis Caen ? Nos idées pour vos soirées et jours de pluie : escape game, quiz plateau TV, itinéraire 48h.',
  },
  'post/pont-14-juillet-caen-2026': {
    d: "14 juillet 2026 à Caen : défilé, bal des pompiers, feu d'artifice + 10 idées sorties pour le pont. Programme, lieux, escape game et quiz pour le long week-end.",
  },
  'post/pont-ascension-caen-mai-2026': {
    t: "Pont de l'Ascension à Caen — 10 idées 14-17 mai",
    d: "Pont de l'Ascension, du 14 au 17 mai 2026 à Caen : 10 idées de sorties testées, du Mémorial aux plages du Débarquement, et l'escape game & quiz GAMEDOOR·41.",
  },
  'post/quiz-game-noel-caen-buzz-your-brain': {
    t: 'Quiz de Noël à Caen : Buzz Your Brain pendant les fêtes',
    d: 'Quiz à Caen pendant les fêtes : plateau TV, buzzers, 4 à 16 candidats dès 8 ans, émission au choix, vacances de Noël du 19 décembre au 4 janvier, carte cadeau.',
  },
  'post/quiz-personnalise-caen-questions-perso': { t: 'Quiz personnalisé à Caen : vos 10 questions perso' },
  'post/sortie-couple-caen': {
    d: "Sortie en couple à Caen : 10 idées pour surprendre votre moitié. Escape game en duo, restaurants, balades, quiz géant. Saint-Valentin et toute l'année.",
  },
  'post/sortie-equipe-fin-annee-caen': {
    t: "Sortie d'équipe de fin d'année à Caen : nos idées pour Noël",
  },
  'post/vacances-ete-caen-2026': {
    t: "Vacances d'été 2026 à Caen — Sorties juillet & août",
    d: "Vacances d'été 2026 à Caen : 10 sorties pour juillet et août, en famille, en couple ou entre ami·e·s. Plages, Mémorial, escape game, quiz géant à Mondeville.",
  },
  'post/vacances-toussaint-caen-2026': {
    t: 'Vacances de la Toussaint 2026 à Caen : 12 sorties Halloween',
    d: '12 sorties Halloween autour de Caen à la Toussaint 2026 : Psychiatric, châteaux et parcs hantés, zoos, défilés. Prochaines vacances : Noël, dès le 19 décembre.',
  },
};

const motsDe = (s) => new Set(affiche(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .split(/[^a-z0-9]+/).filter((m) => m.length >= 4));

for (const [page, neuf] of Object.entries(PAGES)) {
  const f = fichier(page);
  if (!fs.existsSync(path.join(RACINE, f))) { alertes.push(f + ' : page introuvable'); continue; }
  let html = lire(f);
  const avant = html;

  if (neuf.t) {
    if (neuf.t.length > 60) { alertes.push(f + ' : titre propose de ' + neuf.t.length + ' car. (> 60), ignore'); }
    else {
      const m = html.match(/<title>([\s\S]*?)<\/title>/);
      if (!m) alertes.push(f + ' : pas de balise titre');
      else if (affiche(m[1]) !== neuf.t) {
        /* Garde-fou : un mot qui quitte le titre doit rester ailleurs dans la page. */
        const corps = motsDe(html.replace(m[0], ''));
        const gardes = motsDe(neuf.t);
        const perdus = [...motsDe(m[1])].filter((w) => !gardes.has(w) && !corps.has(w));
        if (perdus.length) alertes.push(f + ' : mots du titre absents du reste de la page : ' + perdus.join(', '));
        html = html.replace(m[0], '<title>' + pourTitre(neuf.t) + '</title>');
        journal.push(f + '\n   titre ' + String(affiche(m[1]).length).padStart(3) + ' > ' + String(neuf.t.length).padStart(2) + ' : ' + neuf.t);
      }
    }
  }

  if (neuf.d) {
    const m = html.match(/<meta\s+name="description"\s+content="([^"]*)"/);
    if (!m) alertes.push(f + ' : pas de description');
    else {
      let d = neuf.d;
      if (d.includes('{AVIS}')) {
        const n = affiche(m[1]).match(/(\d{1,3}(?:[  ]\d{3})+)\s*avis Google/);
        if (!n) { alertes.push(f + ' : nombre d\'avis introuvable, description inchangee'); d = null; }
        else d = d.replace('{AVIS}', n[1]);
      }
      if (d && d.length > 160) { alertes.push(f + ' : description proposee de ' + d.length + ' car. (> 160), ignoree'); d = null; }
      if (d && affiche(m[1]) !== d) {
        html = html.replace(m[0], m[0].replace('content="' + m[1] + '"', 'content="' + pourAttribut(d) + '"'));
        journal.push(f + '\n   desc. ' + String(affiche(m[1]).length).padStart(3) + ' > ' + String(d.length).padStart(3));
      }
    }
  }

  if (html !== avant) ecrire(f, html);
}

for (const p of SANS_APERCU) completerEntete(p);

console.log(journal.join('\n'));
console.log('\n' + journal.length + ' modification(s)');
if (alertes.length) { console.log('\nA REGARDER :'); for (const a of alertes) console.log('  ' + a); }
