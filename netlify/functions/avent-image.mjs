// Calendrier de l’Avent — écrit par avent-src/construire.mjs.
// Image « Bravo [prénom] ! » du gagnant, demandée par Meta quand le robot de Synergia publie (404 avant le tirage).
import { imageAvent } from '../avent-coeur.mjs';

export default async (req) => imageAvent(req);

export const config = { path: '/img/avent/gagnant-*' };
