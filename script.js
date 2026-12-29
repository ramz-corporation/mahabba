const $ = (s) => document.querySelector(s);
const authorById = (id) => AUTHORS.find(a => a.id === id);
// Noms de tous les auteurs d'un livre (auteur principal + co-auteurs)
const authorNames = (b) => [b.authorId, ...(b.coAuthorIds || [])]
  .map(id => (authorById(id) || {}).name).filter(Boolean).join(' & ');

/* ----- Révélation du contenu ----- */
function reveal(targetId) {
  const content = $('#contenu');
  const wasHidden = content.classList.contains('hidden');
  content.classList.remove('hidden');
  const target = $('#' + (targetId || 'presentation'));
  // petit délai pour laisser le navigateur calculer la mise en page
  setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), wasHidden ? 50 : 0);
}

$('#more').addEventListener('click', () => reveal('presentation'));
document.querySelectorAll('[data-go]').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const id = link.dataset.go;
    if (id === 'accueil') window.scrollTo({ top: 0, behavior: 'smooth' });
    else reveal(id);
  });
});

/* ----- Auteurs ----- */
const silhouette = `<svg class="silhouette" viewBox="0 0 100 120"><circle cx="50" cy="38" r="22"/><path d="M5 120 Q5 70 50 70 Q95 70 95 120 Z"/></svg>`;
function showAuthors() {
  $('#authors').innerHTML = AUTHORS.map(a => `
  <article class="author">
    <div class="author-arch">${a.photo ? `<img src="${esc(a.photo)}" alt="${esc(a.name)}">` : silhouette}</div>
    <h4>${esc(a.name)}</h4>
    <p class="role">${esc(a.role)}</p>
    <p class="bio">${esc(a.bio)}</p>
  </article>`).join('');
}

/* ----- Livres ----- */
function coverHTML(b) {
  if (b.cover) return `<div class="cover"><img src="${esc(b.cover)}" alt="Couverture de ${esc(b.title)}"></div>`;
  return `<div class="cover generated">
    <div class="cs">☪</div>
    <div class="ct">${esc(b.title)}</div>
    <div class="ca">${esc(authorNames(b))}</div>
  </div>`;
}

function showBooks() {
  $('#books').innerHTML = BOOKS.map(b => `
  <button class="book" data-id="${esc(b.id)}" aria-label="Ouvrir la fiche de ${esc(b.title)}">
    ${coverHTML(b)}
    <h4>${esc(b.title)}</h4>
    <p class="by">${esc(authorNames(b))}</p>
    <p class="hint">Voir la fiche</p>
  </button>`).join('');
}

/* ----- Fiche livre (modal) ----- */
const modal = $('#modal');
function openBook(id) {
  const b = BOOKS.find(x => x.id === id);
  if (!b) return;
  $('#m-cover').innerHTML = coverHTML(b);
  $('#m-title').textContent = b.title;
  $('#m-desc').textContent = b.description;
  $('#m-author').textContent = authorNames(b);
  $('#m-lang').textContent = b.language;
  $('#m-pages').textContent = b.pages;
  $('#m-dl').href = b.drive || '#';
  $('#m-dl').hidden = !b.drive;
  API.compter(b.id);
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeBook() {
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}
$('#books').addEventListener('click', (e) => {
  const card = e.target.closest('.book');
  if (card) openBook(card.dataset.id);
});
$('#close').addEventListener('click', closeBook);
modal.addEventListener('click', (e) => { if (e.target === modal) closeBook(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeBook(); });

/* ----- Articles ----- */
let ARTICLES = [], shown = 6;
function showArticles() {
  $('#articles').hidden = $('#nav-articles').hidden = !ARTICLES.length;
  $('#articles-list').innerHTML = ARTICLES.slice(0, shown).map(a => `
  <a class="article" href="article.html?id=${encodeURIComponent(a.id)}">
    ${a.image ? `<img class="article-img" src="${esc(a.image)}" alt="" loading="lazy">` : '<div class="article-img arch"><span class="ar">محبة</span></div>'}
    <p class="theme">${esc(a.theme)}</p>
    <h4>${esc(a.title)}</h4>
    <p class="by">${esc(authorNames(a))}, ${dateFr(a.date)}</p>
  </a>`).join('');
  $('#more-articles').hidden = ARTICLES.length <= shown;
}
$('#more-articles').addEventListener('click', () => { shown += 6; showArticles(); });

/* ----- Chargement : Supabase si connecté, sinon data.js ----- */
async function load() {
  if (API.pret) {
    try {
      const [auteurs, contenus] = await Promise.all([
        API.lire('auteurs?select=id,nom,bio,photo_url&order=ordre'),
        API.lire('contenus?select=id,type,titre,theme,image_url,pdf_url,langue,pages,auteur_id,co_auteur_id,publie_le&publie=is.true&order=publie_le.desc')
      ]);
      const livres = contenus.filter(c => c.type === 'Livre');
      const textes = livres.length ? await API.lire('contenus?select=id,texte&type=eq.Livre&publie=is.true') : [];
      const commun = c => ({ id: c.id, title: c.titre, authorId: c.auteur_id, coAuthorIds: c.co_auteur_id ? [c.co_auteur_id] : [] });
      AUTHORS.splice(0, AUTHORS.length, ...auteurs.map(a => ({ id: a.id, name: a.nom, role: 'Auteur', bio: a.bio, photo: a.photo_url })));
      BOOKS.splice(0, BOOKS.length, ...livres.map(c => ({ ...commun(c), description: (textes.find(t => t.id === c.id) || {}).texte || '',
        language: c.langue || '—', pages: c.pages || '—', cover: c.image_url, drive: c.pdf_url })));
      ARTICLES = contenus.filter(c => c.type === 'Article').map(c => ({ ...commun(c), theme: c.theme, image: c.image_url, date: c.publie_le }));
    } catch (e) { console.warn('Base injoignable, contenu de secours affiché.', e); }
  }
  showAuthors(); showBooks(); showArticles();
  const cible = location.hash.slice(1);
  if (['presentation', 'auteurs', 'articles', 'livres'].includes(cible)) reveal(cible);
}
load();
API.compter('accueil');

$('#year').textContent = new Date().getFullYear();

/* ----- Vidéo de soie : lecture robuste sur mobile ----- */
(function () {
  const v = document.querySelector('.satin-video');
  if (!v) return;
  v.muted = true;
  v.setAttribute('playsinline', '');
  v.addEventListener('playing', () => v.classList.add('ready'));
  // si la vidéo ne se charge pas, on la retire : le tissu CSS prend le relais
  const src = v.querySelector('source');
  if (src) src.addEventListener('error', () => v.remove());
  // l'utilisateur a demandé moins d'animations : on garde seulement l'image fixe
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { v.pause(); return; }
  const tryPlay = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
  tryPlay();
  v.addEventListener('canplay', tryPlay);
  // si le navigateur bloque la lecture automatique (ex. économie d'énergie iPhone),
  // le premier toucher ou défilement lance la vidéo
    ['touchend', 'click'].forEach(ev =>
    window.addEventListener(ev, tryPlay, { once: true, passive: true }));
})();
