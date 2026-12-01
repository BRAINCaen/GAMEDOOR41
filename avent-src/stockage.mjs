// Stockage du calendrier de l'Avent.
// En ligne : Netlify Blobs (lecture forte). Le vrai site et les aperçus ont
// chacun leur magasin : un essai sur un aperçu ne touche jamais aux vrais joueurs.
// En local (tests) : mémoire.

export function stockageMemoire() {
  const m = new Map();
  return {
    async lire(cle) { return m.has(cle) ? JSON.parse(m.get(cle)) : null; },
    async ecrire(cle, val, { siAbsent = false } = {}) { if (siAbsent && m.has(cle)) return false; m.set(cle, JSON.stringify(val)); return true; },
    async supprimer(cle) { m.delete(cle); },
    async lister(prefixe) { return [...m.keys()].filter((k) => k.startsWith(prefixe)).sort(); },
  };
}

export function stockageNetlify(nom) {
  // Le magasin est rouvert à CHAQUE opération : le jeton d'accès de Netlify Blobs vaut pour la
  // requête en cours et finit par expirer. Le garder d'une requête à l'autre (fonction restée
  // « chaude » des heures) donnait « Token expired » et une erreur 500 (incident du 01/12/2026).
  let blobs = null;
  const magasin = async () => {
    if (!blobs) blobs = await import('@netlify/blobs');
    return blobs.getStore({ name: nom, consistency: 'strong' });
  };
  return {
    async lire(cle) { return (await magasin()).get(cle, { type: 'json' }); },
    async ecrire(cle, val, { siAbsent = false } = {}) {
      const r = await (await magasin()).setJSON(cle, val, siAbsent ? { onlyIfNew: true } : undefined);
      return siAbsent ? !!(r && r.modified) : true;
    },
    async supprimer(cle) { await (await magasin()).delete(cle); },
    async lister(prefixe) {
      const { blobs } = await (await magasin()).list({ prefix: prefixe });
      return blobs.map((b) => b.key).sort();
    },
  };
}
