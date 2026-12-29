(async () => {
  const zone = document.getElementById("article");
  const id = new URLSearchParams(location.search).get("id") || "";
  const vide = (t) => { zone.innerHTML = `<h1>${t}</h1><p><a class="back" href="./#articles">Retour aux articles</a></p>`; };
  if (!API.pret || !/^[0-9a-f-]{36}$/i.test(id)) return vide("Article introuvable");
  try {
    const [[a], auteurs] = await Promise.all([
      API.lire(`contenus?select=titre,theme,texte,image_url,pdf_url,auteur_id,co_auteur_id,publie_le&type=eq.Article&publie=is.true&id=eq.${id}`),
      API.lire("auteurs?select=id,nom")
    ]);
    if (!a) return vide("Cet article n’est pas en ligne");
    const noms = [a.auteur_id, a.co_auteur_id].map(x => (auteurs.find(u => u.id === x) || {}).nom).filter(Boolean).join(" et ");
    document.title = `${a.titre} — Mahabba Éditions`;
    zone.innerHTML = `<p class="theme">${esc(a.theme)}</p><h1>${esc(a.titre)}</h1><p class="by">${esc(noms)}, ${dateFr(a.publie_le)}</p>
      ${a.image_url ? `<img class="cover-wide" src="${esc(a.image_url)}" alt="">` : ""}
      ${a.texte ? `<div class="texte" dir="auto">${esc(a.texte)}</div>` : ""}
      ${a.pdf_url ? `<div id="pdf" class="pdf"></div><p class="pdf-lien"><a class="btn btn-gold" href="${esc(a.pdf_url)}" target="_blank" rel="noopener">Ouvrir le PDF</a></p>` : ""}<p style="margin-top:40px"><a class="back" href="./#articles">Retour aux articles</a></p>`;
    API.compter(id);
    if (a.pdf_url) afficherPdf(a.pdf_url, document.getElementById("pdf"));
  } catch { vide("L’article ne se charge pas. Réessaie dans un instant."); }
})();

// Affiche les pages du PDF une à une, au fil de la lecture. Si ça échoue, le bouton « Ouvrir le PDF » reste.
async function afficherPdf(url, zone) {
  if (!url.startsWith(MAHABBA.url)) return; // PDF hébergé ailleurs (Google Drive) : bouton seulement
  zone.innerHTML = "<p>Chargement du PDF…</p>";
  try {
    const pdfjs = await import(new URL("js/pdf.min.mjs", document.baseURI).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("js/pdf.worker.min.mjs", document.baseURI).href;
    const doc = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
    const v1 = (await doc.getPage(1)).getViewport({ scale: 1 });
    zone.innerHTML = "";
    const dessiner = async (cadre) => {
      if (cadre.dataset.etat) return;
      cadre.dataset.etat = "oui";
      const page = await doc.getPage(+cadre.dataset.page), brut = page.getViewport({ scale: 1 });
      cadre.style.aspectRatio = `${brut.width} / ${brut.height}`;
      const vue = page.getViewport({ scale: cadre.clientWidth / brut.width * Math.min(2, devicePixelRatio || 1) });
      const c = document.createElement("canvas");
      c.width = Math.round(vue.width); c.height = Math.round(vue.height);
      await page.render({ canvasContext: c.getContext("2d"), viewport: vue }).promise;
      if (cadre.dataset.etat) cadre.replaceChildren(c);
    };
    const vigie = new IntersectionObserver(l => l.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) dessiner(target).catch(() => { delete target.dataset.etat; });
      else { delete target.dataset.etat; target.replaceChildren(); }
    }), { rootMargin: "1200px 0px" });
    for (let n = 1; n <= doc.numPages; n++) {
      const cadre = document.createElement("div");
      cadre.className = "pdf-page"; cadre.dataset.page = n;
      cadre.setAttribute("role", "img"); cadre.setAttribute("aria-label", `Page ${n} sur ${doc.numPages}`);
      cadre.style.aspectRatio = `${v1.width} / ${v1.height}`;
      zone.append(cadre); vigie.observe(cadre);
    }
  } catch (e) { console.warn(e); zone.innerHTML = "<p>Le PDF ne s’affiche pas ici. Tu peux l’ouvrir avec le bouton ci-dessous.</p>"; }
}
