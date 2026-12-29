(async () => {
  const zone = document.getElementById("article");
  const id = new URLSearchParams(location.search).get("id") || "";
  const vide = (t) => { zone.innerHTML = `<h1>${t}</h1><p><a class="back" href="./#articles">Retour aux articles</a></p>`; };
  if (!API.pret || !/^[0-9a-f-]{36}$/i.test(id)) return vide("Article introuvable");
  try {
    const [[a], auteurs] = await Promise.all([
      API.lire(`contenus?select=titre,theme,texte,image_url,auteur_id,co_auteur_id,publie_le&type=eq.Article&publie=is.true&id=eq.${id}`),
      API.lire("auteurs?select=id,nom")
    ]);
    if (!a) return vide("Cet article n’est pas en ligne");
    const noms = [a.auteur_id, a.co_auteur_id].map(x => (auteurs.find(u => u.id === x) || {}).nom).filter(Boolean).join(" et ");
    document.title = `${a.titre} — Mahabba Éditions`;
    zone.innerHTML = `<p class="theme">${esc(a.theme)}</p><h1>${esc(a.titre)}</h1><p class="by">${esc(noms)}, ${dateFr(a.publie_le)}</p>
      ${a.image_url ? `<img class="cover-wide" src="${esc(a.image_url)}" alt="">` : ""}
      <div class="texte" dir="auto">${esc(a.texte)}</div><p style="margin-top:40px"><a class="back" href="./#articles">Retour aux articles</a></p>`;
    API.compter(id);
  } catch { vide("L’article ne se charge pas. Réessaie dans un instant."); }
})();
