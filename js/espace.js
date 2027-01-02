// Espace connecté : auteurs et développeuse. Les droits sont vérifiés par Supabase, pas par cette page.
{
const app = document.getElementById("app");
const sb = MAHABBA.url && MAHABBA.cle ? supabase.createClient(MAHABBA.url, MAHABBA.cle) : null;
const THEMES = ["La Sîra", "Le Fiqh", "Le soufisme et la spiritualité islamique", "L’Islam et ses valeurs", "Les questions contemporaines"];
const I={questions:'<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500q0-2.500 2.500-2.500t2.500 2.300q0 1.700-2.500 2.700v1.500M12 16.800v.2"/>',articles:'<path d="M5 3h11l3 3v15H5zM9 9h6M9 13h6M9 17h4"/>',livres:'<path d="M12 6q-4-3-9-2v14q5-1 9 2 4-3 9-2V4q-5-1-9 2zv14"/>',brouillons:'<path d="M19 13v7H4V5h8M10 14l1-4 8-8 3 3-8 8z"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',home:'<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',items:'<path d="M5 3h11l3 3v15H5zM9 9h6M9 13h6M9 17h4"/>',new:'<path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4"/>',prof:'<circle cx="12" cy="8" r="4"/><path d="M4 21q0-7 8-7t8 7"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20q0-6 7-6t7 6M16 5a3.5 3.5 0 010 6.500M18 14q4 1 4 6"/>',sign:'<path d="M3 17q4-12 6-12t-1 8 3 4 4-4 1 4 5 0M3 21h18"/>',out:'<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>'};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const val = k => document.getElementById(k).value.trim();
const nf = n => n.toLocaleString("fr-FR");
const nv = n => nf(n) + (n > 1 ? " vues" : " vue");
let me = null, auteurs = [], contenus = [], vues = {}, reveil = null;
let questions = null, filtre = "attente", repondre = null;
let menu = false, mode = "texte", tab = "home", edit = null, confirmer = null, range = 30, pts = [], modifie = false, minuteur;

const say = (t, bad, duree = bad ? 8000 : 4200) => { const m = document.getElementById("msg"); m.textContent = t; m.className = bad ? "bad" : ""; m.hidden = false; clearTimeout(minuteur); minuteur = setTimeout(() => m.hidden = true, duree); };
const erreur = e => {
  const t = String(e?.message || e);
  if (/invalid login/i.test(t)) return "E-mail ou mot de passe incorrect.";
  if (t === "ACCES") return "Ce compte n’a pas accès à l’espace, ou il est désactivé.";
  if (/not confirmed/i.test(t)) return "Ce compte n’est pas encore confirmé dans Supabase.";
  if (e?.code === "PGRST116") return "Cette question ou ce contenu vient de changer. Recharge la page.";
  if (/row-level|permission|42501/i.test(t)) return "Ton compte n’a pas le droit de faire ça.";
  if (/exceeded|too large|maximum/i.test(t)) return "Ce fichier est trop lourd (50 Mo au plus).";
  if (/mime/i.test(t)) return "Ce type de fichier n’est pas accepté.";
  if (/different from the old/i.test(t)) return "Choisis un mot de passe différent de l’ancien.";
  if (/password/i.test(t)) return "Mot de passe refusé par Supabase : choisis-en un plus long, ou reconnecte-toi puis réessaie.";
  if (/fetch|network/i.test(t)) return "Pas de connexion à la base. Vérifie internet, puis réessaie.";
  return "Ça n’a pas marché : " + t;
};
const ok = r => { if (r.error) throw r.error; return r.data; };

/* ---------- Données ---------- */
const auteur = id => auteurs.find(a => a.id === id);
const nom = i => [i.auteur_id, i.co_auteur_id].map(k => auteur(k)?.nom).filter(Boolean).map(esc).join(" et ");
const dev = () => me.role === "dev";
const moi = () => dev() ? { nom: "Ramatoulaye" } : auteur(me.auteur_id);
async function charger() {
  const r = await Promise.all([
    sb.from("auteurs").select("*").order("ordre"),
    sb.from("contenus").select("*").order("cree_le", { ascending: false }),
    sb.rpc("mes_vues", { p_jours: 180 }),
    dev() ? sb.from("reveil").select("dernier").maybeSingle() : { data: null },
    sb.from("questions").select("*").order("posee_le", { ascending: false })
  ]);
  auteurs = ok(r[0]);
  contenus = ok(r[1]).filter(i => dev() || [i.auteur_id, i.co_auteur_id].includes(me.auteur_id));
  vues = {};
  for (const v of ok(r[2])) (vues[v.p] ??= {})[v.j] = v.n;
  reveil = ok(r[3])?.dernier;
  questions = r[4].error ? null : r[4].data; // null : la table n’est pas encore créée
}

/* ---------- Vues ---------- */
const jour = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const jourFr = d => new Date(d + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const vue = (p, n) => vues[p]?.[jour(n)] || 0;
const sum = (f, a, b) => { let t = 0; for (let n = a; n < b; n++) t += f(n); return t; };

const av = u => u.photo_url ? `<img class="av" src="${esc(u.photo_url)}" alt="">` : `<span class="av" aria-hidden="true">${esc(u.nom.split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase())}</span>`;
const cov = i => i.image_url ? `<img class="cov" src="${esc(i.image_url)}" alt="">` : `<svg class="cov" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="90" fill="#14284b"/><path d="M50 90V54Q50 24 80 12Q110 24 110 54V90Z" fill="#c79a4b" opacity=".28"/><path d="M58 90V56Q58 32 80 22Q102 32 102 56V90Z" fill="#fff" opacity=".12"/></svg>`;

/* ---------- Écrans ---------- */
const login = (err = "") => `<div class="login"><div><img class="lg" src="img/logo.png" alt="Mahabba Éditions"><h1>Se connecter</h1>
<form id="login"><label>E-mail<input id="email" type="email" autocomplete="username" required></label><label>Mot de passe<input id="mdp" type="password" autocomplete="current-password" required></label>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}<button class="main">Entrer</button></form>
<p class="note">Mot de passe oublié ? Demande à la développeuse du site.</p><a href="./">Retour au site</a></div></div>`;

const chart = f => {
  const sem = range === 90, k = sem ? 7 : 1, c = sem ? 13 : range;
  pts = [];
  for (let j = c - 1; j >= 0; j--) { const a = j * k; pts.push({ l: (sem ? "Semaine du " : "") + jourFr(jour(a + k - 1)), v: sum(f, a, a + k) }); }
  const brut = Math.max(4, ...pts.map(x => x.v)), pas = 10 ** Math.floor(Math.log10(brut)), m = Math.ceil(brut / pas * 2) / 2 * pas;
  return `<div class="ch" id="ch" tabindex="0" role="img" aria-label="Vues ${sem ? "par semaine" : "par jour"}. Le détail est dans le tableau sous le graphique."><span class="max">${nf(m)}</span><div class="bars">${pts.map(x => `<i style="height:${x.v / m * 100}%"></i>`).join("")}</div><div class="ax"><span>${pts[0].l}</span><span>${sem ? "Cette semaine" : "Aujourd’hui"}</span></div></div>
<details><summary>Voir les chiffres en tableau</summary><div><table><tr><th>${sem ? "Semaine" : "Jour"}</th><th>Vues</th></tr>${[...pts].reverse().map(x => `<tr><td>${x.l}</td><td>${nf(x.v)}</td></tr>`).join("")}</table></div></details>`;
};

const accueil = () => {
  const d = dev(), u = moi(), pub = contenus.filter(i => i.publie), br = contenus.length - pub.length;
  const f = n => (d ? vue("accueil", n) : 0) + contenus.reduce((t, i) => t + vue(i.id, n), 0);
  const now = sum(f, 0, range), old = sum(f, range, range * 2), p = old ? Math.round((now - old) / old * 100) : null;
  const top = contenus.filter(i => i.publie).map(i => ({ t: i.titre, v: sum(n => vue(i.id, n), 0, range) }));
  if (d) top.push({ t: "Page d’accueil", v: sum(n => vue("accueil", n), 0, range) });
  top.sort((a, b) => b.v - a.v);
  const mx = Math.max(1, top[0]?.v || 1), eveil = reveil && Date.now() - new Date(reveil) < 2 * 864e5;
  const recents = contenus.filter(i => i.type === "Article" && i.publie).slice(0, 3);
  const cartes = `<section class="bloc"><div class="head"><h2>${d ? "Derniers articles" : "Mes articles"}</h2>${pub.some(i => i.type === "Article") ? `<button class="link" data-act="tab" data-id="articles">Tout voir</button>` : ""}</div>${recents.length ? `<div class="cartes">${recents.map(carte).join("")}</div>` : `<div class="box vide"><p>${d ? "Aucun article en ligne pour le moment." : "Tu n’as pas encore d’article en ligne."}</p><button class="main" data-act="new">Écrire un article</button></div>`}</section>`;
  const stats = `<div class="grid"><div class="box noir">Vues aujourd’hui<span class="num">${nf(f(0))}</span>${nf(f(1))} hier</div>
<div class="box">Vues sur ${range} jours<span class="num">${nf(now)}</span>${p === null ? "Le comptage vient de commencer" : (p >= 0 ? "+" : "−") + nf(Math.abs(p)) + ` % par rapport aux ${range} jours d’avant`}</div>
<div class="box t3">En ligne<span class="num">${pub.length}</span>${br ? br + (br > 1 ? " brouillons" : " brouillon") + " à finir" : "Aucun brouillon en attente"}</div></div>`;
  return `<div class="accueil"><div class="head"><p class="salam">Assalamou alaykoum, ${esc(u.nom.split(" ")[0])}</p><div class="btns">${Object.entries(MODES).map(([k, [t]]) => `<button${k === "texte" ? ` class="main"` : ""} data-act="new" data-id="${k}">${t}</button>`).join("")}</div></div>${d ? stats + cartes : cartes + stats}
<div class="grid"><div class="box w3"><div class="head"><h2>${d ? "Vues du site" : "Vues de mes écrits"}</h2><div class="seg" role="group" aria-label="Période">${[7, 30, 90].map(r => `<button data-act="range" data-id="${r}" aria-pressed="${r === range}">${r} jours</button>`).join("")}</div></div>${chart(f)}</div>
<div class="box ${d ? "w2" : "w3"}"><h2>Les plus lus</h2>${top.slice(0, 5).map(x => `<div class="hb"><div><span>${esc(x.t)}</span><b>${nf(x.v)}</b></div><span style="width:${x.v / mx * 100}%"></span></div>`).join("") || "<p>Publie un premier article pour voir ses vues ici.</p>"}</div>
${d ? `<div class="box t3"><h2>Base de données</h2>${eveil ? `<div class="ok"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12l4 4 7-8"/></svg>Éveillée</div>` : ""}<p>${reveil ? `Dernier réveil automatique : ${new Date(reveil).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}.` : "Le réveil automatique n’est pas encore passé. Il passe toutes les 6 heures une fois le site en ligne."}</p>${reveil && !eveil ? `<p class="err">Le réveil n’est pas passé depuis plus de deux jours. Regarde les Logs dans Vercel.</p>` : ""}</div>` : ""}</div></div>`;
};

const dateCourte = d => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const carte = i => {
  const art = i.type === "Article", suppr = dev() || i.auteur_id === me.auteur_id;
  return `<article class="carte">${cov(i)}<div class="corps"><h3>${esc(i.titre)}</h3><p class="meta">${dev() || i.co_auteur_id ? nom(i) + ", " : ""}${esc(i.theme)}${art && i.pdf_url ? ", PDF" : ""}</p>
<p class="etat"><span class="${i.publie ? "on" : ""}">${i.publie ? "Publié" : "Brouillon"}</span> • ${dateCourte(i.publie ? i.publie_le : i.maj_le)}${i.publie ? " • " + nv(sum(n => vue(i.id, n), 0, 180)) : ""}</p>
${i.publie ? `<a class="voir" href="${art ? "article.html?id=" + i.id : "./#livres"}">${art ? "Voir l’article" : "Voir sur le site"} →</a>` : `<button class="voir" data-act="edit" data-id="${i.id}">Continuer →</button>`}</div>
<div class="acts">${i.publie ? `<button data-act="edit" data-id="${i.id}">Modifier</button>` : ""}<button data-act="flip" data-id="${i.id}">${i.publie ? "Retirer" : "Publier"}</button>${!suppr ? "" : confirmer === i.id ? `<button class="rouge" data-act="del" data-id="${i.id}">Confirmer</button>` : `<button data-act="ask" data-id="${i.id}">Supprimer</button>`}</div></article>`;
};
const VIDES = { articles: "Aucun article en ligne pour le moment.", livres: "Aucun livre en ligne pour le moment.", brouillons: "Aucun brouillon. Tout est publié." };
const liste = () => {
  const l = contenus.filter(i => tab === "brouillons" ? !i.publie : i.publie && i.type === (tab === "livres" ? "Livre" : "Article"));
  const aj = tab === "livres" ? `<button class="main" data-act="new" data-id="livre">Ajouter un livre</button>` : `<button class="main" data-act="new" data-id="texte">Écrire un article</button><button data-act="new" data-id="pdf">Article en PDF</button>`;
  return l.length ? `${tab === "brouillons" ? "" : `<div class="btns ajout">${aj}</div>`}<div class="cartes">${l.map(carte).join("")}</div>` : `<div class="box vide"><p>${VIDES[tab]}</p><div class="btns">${aj}</div></div>`;
};

const pageQuestions = () => {
  if (!questions) return `<div class="box vide"><p>Les questions ne sont pas disponibles pour le moment.${dev() ? " Lance le fichier 3-questions.sql dans Supabase, puis recharge la page. Si c’est déjà fait, vérifie ta connexion." : ""}</p></div>`;
  const att = questions.filter(x => !x.reponse), rep = questions.filter(x => x.reponse).sort((a, b) => b.repondue_le.localeCompare(a.repondue_le)), l = filtre === "attente" ? att : rep;
  return `<div class="seg" role="group" aria-label="Afficher">${[["attente", "À répondre", att], ["faites", "Répondues", rep]].map(([k, t, z]) => `<button data-act="filtre" data-id="${k}" aria-pressed="${k === filtre}">${t} (${z.length})</button>`).join("")}</div>
${dev() ? `<p class="meta">Seuls les auteurs peuvent répondre. Tu peux supprimer une question.</p>` : ""}<div class="quest">${l.map(x => {
    const mien = !x.reponse || x.repondu_par === me.auteur_id;
    return `<div class="box"><p class="meta">${x.prenom ? esc(x.prenom) : "Sans prénom"}, ${dateCourte(x.posee_le)}</p><h3 dir="auto">${esc(x.question)}</h3>${repondre === x.id ? `<form id="r"><label>Ta réponse<textarea id="reponse" class="court" required maxlength="8000" dir="auto">${esc(x.reponse)}</textarea></label><div class="btns"><button class="main">${x.reponse ? "Enregistrer" : "Publier la réponse"}</button><button type="button" class="link" data-act="annuler">Annuler</button></div></form>`
      : `${x.reponse ? `<p class="rep" dir="auto">${esc(x.reponse)}</p><p class="meta">Réponse de ${esc(auteur(x.repondu_par)?.nom)}</p>` : ""}<div class="btns">${!dev() && mien ? `<button${x.reponse ? "" : ` class="main"`} data-act="repondre" data-id="${x.id}">${x.reponse ? "Modifier" : "Répondre"}</button>` : ""}${!dev() && !mien ? "" : confirmer === x.id ? `<button class="rouge" data-act="delq" data-id="${x.id}">Confirmer</button>` : `<button data-act="ask" data-id="${x.id}">Supprimer</button>`}</div>`}</div>`;
  }).join("") || `<div class="box vide"><p>${filtre === "attente" ? "Aucune question en attente." : "Aucune réponse en ligne pour le moment."}</p></div>`}</div>`;
};

const MODES = {
  texte: ["Écrire un article", "Tu tapes ton texte ici", "articles"],
  pdf: ["Article en PDF", "Tu déposes un PDF déjà prêt", "brouillons"],
  livre: ["Ajouter un livre", "Couverture, résumé et PDF", "livres"]
};
const modeDe = i => i.type === "Livre" ? "livre" : i.pdf_url ? "pdf" : "texte";
const choix = () => document.querySelector("#f [name=mode]:checked").value;
// N'affiche que les champs utiles au choix fait en haut du formulaire
const adapter = () => {
  const m = choix(), id = k => document.getElementById(k);
  id("champpdf").hidden = m === "texte";
  id("livre").hidden = id("livre").disabled = m !== "livre";
  id("pl").textContent = m === "livre" ? "Fichier PDF du livre" : "Ton article en PDF";
  id("ps").textContent = m === "livre" ? "50 Mo au plus" : "Les visiteurs le liront directement sur la page. 50 Mo au plus";
  id("bl").textContent = { texte: "Texte de l’article", pdf: "Petite présentation", livre: "Résumé du livre" }[m];
  id("ts").hidden = m !== "pdf";
  id("texte").classList.toggle("court", m === "pdf");
  if (id("perdu")) id("perdu").hidden = m !== "texte";
};
const formulaire = () => {
  const i = contenus.find(x => x.id === edit) || { type: "Article", theme: THEMES[0], langue: "Français" }, m = i.id ? modeDe(i) : mode;
  const themes = THEMES.includes(i.theme) ? THEMES : [i.theme, ...THEMES];
  return `<form id="f"><fieldset class="choix"><legend>Que veux-tu publier ?</legend>${Object.entries(MODES).map(([k, [t, d, c]]) => `<label><input type="radio" name="mode" value="${k}"${k === m ? " checked" : ""}>${ic(k === "texte" ? "new" : k === "pdf" ? "articles" : c)}<span>${t}<small>${d}</small></span></label>`).join("")}</fieldset>
${dev() && !i.id ? `<label>Au nom de<select id="auteur">${auteurs.map(a => `<option value="${a.id}">${esc(a.nom)}</option>`).join("")}</select></label>` : ""}
<label>Titre<input id="titre" required maxlength="160" value="${esc(i.titre)}"></label>
<label>Thème<select id="theme">${themes.map(t => `<option${t === i.theme ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
<div id="champpdf"><label><span id="pl"></span> <small id="ps"></small><input id="pdf" type="file" accept="application/pdf,.pdf"></label>${i.pdf_url ? `<p class="note">Un PDF est déjà enregistré. <a href="${esc(i.pdf_url)}" target="_blank" rel="noopener">Voir le PDF</a></p>` : ""}</div>
<fieldset id="livre"><label>Ou lien du PDF <small>Par exemple un lien Google Drive</small><input id="pdfurl" type="url" pattern="https://.*" value="${esc(i.pdf_url)}"></label><div class="two"><label>Langue<input id="langue" maxlength="40" value="${esc(i.langue)}"></label><label>Nombre de pages<input id="pages" type="number" min="1" value="${esc(i.pages)}"></label></div></fieldset>
${i.pdf_url && i.type === "Article" ? `<p id="perdu" class="warn">Avec ce choix, le PDF déjà enregistré sera retiré de l’article.</p>` : ""}
<label><span id="bl"></span> <small id="ts">Facultative</small><textarea id="texte" dir="auto">${esc(i.texte)}</textarea></label>
<label>Image de couverture <small>${i.image_url ? "Choisis une image seulement pour remplacer l’actuelle" : "Facultative. Une photo ou une image, pas un PDF"}</small><input id="img" type="file" accept="image/*"></label>
<div class="btns"><button class="main" value="1">${i.publie ? "Enregistrer" : "Publier sur le site"}</button><button value="0">${i.publie ? "Retirer et garder en brouillon" : "Garder en brouillon"}</button><button type="button" class="link" data-act="tab" data-id="home">Annuler</button></div></form>`;
};

const profil = () => {
  const u = moi();
  return `${dev() ? "" : `<form id="p"><h2>Mon profil</h2><p>Ces informations s’affichent dans « Nos auteurs ».</p><label>Nom affiché<input id="nom" required minlength="2" maxlength="80" value="${esc(u.nom)}"></label><label>Photo <small>Facultative</small><input id="img" type="file" accept="image/*"></label><label>Présentation<textarea id="bio" maxlength="800">${esc(u.bio)}</textarea></label><div class="btns"><button class="main">Enregistrer</button></div></form>`}
<form id="m"><h2>Mon mot de passe</h2><p>Remplace le mot de passe provisoire par un mot de passe que toi seul(e) connais.</p><label>Nouveau mot de passe <small>10 caractères au moins</small><input id="m1" type="password" minlength="10" autocomplete="new-password" required></label><label>Encore une fois<input id="m2" type="password" minlength="10" autocomplete="new-password" required></label><div class="btns"><button class="main">Changer</button></div></form>`;
};

const comptes = () => `${auteurs.map(a => `<div class="row"><div class="person">${av(a)}<div><h3>${esc(a.nom)}</h3><span class="meta">${a.actif ? "Publie ses propres contenus" : "Accès désactivé, profil masqué"}</span></div></div><div class="acts"><button data-act="onoff" data-id="${a.id}">${a.actif ? "Désactiver l’accès" : "Réactiver l’accès"}</button></div></div>`).join("")}<p class="warn">Toi seule vois cette page. Si un auteur oublie son mot de passe : dans Supabase, Authentication puis Users, supprime son utilisateur et recrée-le avec le même e-mail. Ses écrits sont conservés.</p>`;

const draw = (haut = true) => {
  modifie = false; menu = false;
  const d = dev(), u = moi(), nb = { brouillons: contenus.filter(i => !i.publie).length, questions: (questions || []).filter(x => !x.reponse).length };
  const T = [["home", "Mon espace"], ["articles", d ? "Articles" : "Mes articles"], ["livres", d ? "Livres" : "Mes livres"], ["brouillons", d ? "Brouillons" : "Mes brouillons"], ["new", "Écrire"], ["questions", "Questions"], ...(d ? [["users", "Auteurs"]] : []), ["prof", "Mon profil"]];
  const titre = tab === "new" && edit ? "Modifier" : T.find(([k]) => k === tab)[1];
  const b = tab === "home" ? accueil() : tab === "new" ? formulaire() : tab === "prof" ? profil() : tab === "users" ? comptes() : tab === "questions" ? pageQuestions() : liste();
  app.innerHTML = `<div class="dash"><aside class="side"><div class="haut"><a class="logo" href="./"><img src="img/logo-clair.png" alt="Mahabba Éditions, voir le site"></a><button class="burger" data-act="menu" aria-expanded="false">${ic("menu")}Menu</button></div>
<div class="tiroir"><div class="photo">${av(u)}</div><nav aria-label="Espace connecté">${T.map(([k, t]) => `<button data-act="${k === "new" ? "new" : "tab"}" data-id="${k}"${tab === k ? ` aria-current="page"` : ""}>${ic(k)}<span>${t}</span>${nb[k] ? `<b class="nb">${nb[k]}</b>` : ""}</button>`).join("")}<button data-act="out">${ic("out")}<span>Déconnexion</span></button></nav></div></aside>
<div class="pane"><header class="barre"><p>${d ? "Espace Développeuse" : "Espace Auteur"} — ${esc(u.nom)}</p><a href="./">Voir le site</a></header><div class="contenu">${tab === "home" ? "" : `<h1>${titre}</h1>`}${b}</div></div></div>`;
  if (tab === "new") adapter();
  if (haut) scrollTo(0, 0);
};

/* ---------- Fichiers ---------- */
const reduire = file => new Promise((res, rej) => {
  const im = new Image, url = URL.createObjectURL(file);
  im.onload = () => {
    const c = document.createElement("canvas"), s = Math.min(1, 1400 / Math.max(im.width, im.height));
    c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error("image illisible")), "image/jpeg", .85);
  };
  im.onerror = () => rej(new Error("cette image n’a pas pu être lue"));
  im.src = url;
});
const envoyer = async (file, ext, type, dossier) => {
  const chemin = `${dossier}/${crypto.randomUUID()}.${ext}`;
  ok(await sb.storage.from("medias").upload(chemin, file, { contentType: type, cacheControl: "31536000" }));
  return sb.storage.from("medias").getPublicUrl(chemin).data.publicUrl;
};
const effacer = async (...urls) => {
  const m = "/object/public/medias/", l = urls.filter(u => u && u.includes(m)).map(u => u.split(m)[1]);
  if (l.length) await sb.storage.from("medias").remove(l).catch(() => {});
};

/* ---------- Actions ---------- */
const ACTIONS = {
  menu: () => { menu = !menu; document.querySelector(".side").classList.toggle("ouvert", menu); document.querySelector(".burger").setAttribute("aria-expanded", menu); },
  tab: async id => { tab = id; edit = repondre = null; if (id === "questions") await charger(); draw(); },
  filtre: id => { filtre = id; repondre = null; draw(false); },
  repondre: id => { repondre = id; draw(false); document.getElementById("reponse").focus(); },
  annuler: () => { repondre = null; draw(false); },
  delq: async id => {
    ok(await sb.from("questions").delete().eq("id", id).select("id").single());
    await charger(); draw(false); say("Question supprimée.");
  },
  new: id => { tab = "new"; edit = null; mode = MODES[id] ? id : "texte"; draw(); },
  edit: id => { tab = "new"; edit = id; draw(); },
  range: id => { range = +id; draw(false); },
  ask: id => { confirmer = id; draw(false); },
  out: async () => { await sb.auth.signOut({ scope: "local" }); me = null; app.innerHTML = login(); },
  flip: async id => {
    const i = contenus.find(x => x.id === id);
    ok(await sb.from("contenus").update({ publie: !i.publie }).eq("id", id).select("id").single());
    await charger(); draw(false); say(i.publie ? "Retiré du site, rangé dans les brouillons." : "C’est en ligne sur le site.");
  },
  del: async id => {
    const i = contenus.find(x => x.id === id);
    ok(await sb.from("contenus").delete().eq("id", id).select("id").single());
    await effacer(i.image_url, i.pdf_url); await charger(); draw(false); say("Supprimé.");
  },
  onoff: async id => {
    const a = auteur(id);
    ok(await sb.from("auteurs").update({ actif: !a.actif }).eq("id", id).select("id").single());
    await charger(); draw(false); say(a.actif ? "Accès désactivé." : "Accès réactivé.");
  }
};
app.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act;
  if (modifie && ["tab", "new", "out", "filtre", "repondre", "annuler", "ask"].includes(a) && b.dataset.sur !== "1") { b.dataset.sur = "1"; say("Ton texte n’est pas enregistré. Clique encore une fois pour l’abandonner.", true); return; }
  if (a !== "ask" && a !== "del") confirmer = null;
  b.disabled = true;
  try { await ACTIONS[a](b.dataset.id); } catch (x) { say(erreur(x), true); }
  b.disabled = false;
});
app.addEventListener("input", e => { if (e.target.closest("#f,#p,#r")) modifie = true; });
app.addEventListener("change", e => {
  const champ = e.target, fichier = champ.type === "file" && champ.files[0];
  if (fichier) {
    const estPdf = fichier.type === "application/pdf" || /\.pdf$/i.test(fichier.name);
    let refus = "";
    if (champ.id === "img" && !fichier.type.startsWith("image/")) refus = estPdf && document.getElementById("pdf") ? "Ce fichier est un PDF, pas une image. Choisis « Article en PDF » ou « Ajouter un livre » en haut, puis mets-le dans le champ PDF." : "Ce fichier n’est pas une image.";
    if (champ.id === "pdf" && !estPdf) refus = "Ce fichier n’est pas un PDF.";
    if (champ.id === "pdf" && fichier.size > 50 * 1024 * 1024) refus = "Ce PDF dépasse 50 Mo. Réduis-le, puis réessaie.";
    if (refus) { champ.value = ""; say(refus, true); }
    return;
  }
  if (champ.name === "mode") adapter();
});
addEventListener("beforeunload", e => { if (modifie) e.preventDefault(); });

const ENVOIS = {
  r: async () => {
    if (!val("reponse")) return say("Il manque la réponse.", true);
    ok(await sb.from("questions").update({ reponse: val("reponse") }).eq("id", repondre).select("id").single());
    repondre = null; await charger(); draw(false); say("Ta réponse est en ligne sur le site.");
  },
  login: async () => {
    ok(await sb.auth.signInWithPassword({ email: val("email"), password: document.getElementById("mdp").value }));
    await entrer();
  },
  p: async () => {
    const u = moi(), img = document.getElementById("img").files[0], maj = { nom: val("nom"), bio: val("bio") };
    if (img) maj.photo_url = await envoyer(await reduire(img), "jpg", "image/jpeg", me.auteur_id);
    ok(await sb.from("auteurs").update(maj).eq("id", me.auteur_id).select("id").single());
    if (img) await effacer(u.photo_url);
    await charger(); draw(); say("Profil enregistré.");
  },
  m: async () => {
    if (val("m1") !== val("m2")) return say("Les deux mots de passe sont différents.", true);
    ok(await sb.auth.updateUser({ password: document.getElementById("m1").value }));
    draw(); say("Mot de passe changé.");
  },
  f: async publie => {
    const i = contenus.find(x => x.id === edit), m = choix(), livre = m === "livre";
    const signataire = i?.auteur_id || (dev() ? val("auteur") : me.auteur_id), dossier = dev() ? signataire : me.auteur_id;
    const img = document.getElementById("img").files[0], pdf = m !== "texte" && document.getElementById("pdf").files[0];
    // Livre : le lien du formulaire. Article en PDF : le PDF déjà enregistré. Article écrit : aucun.
    const pdfActuel = (livre ? val("pdfurl") : m === "pdf" ? i?.pdf_url : "") || null;
    if (!val("titre")) return say("Il manque le titre.", true);
    if (m === "pdf" && !pdf && !pdfActuel) return say("Choisis le PDF de ton article.", true);
    if (m !== "pdf" && !val("texte")) return say(livre ? "Il manque le résumé du livre." : "Il manque le texte de l’article.", true);
    const c = { type: livre ? "Livre" : "Article", theme: val("theme"), titre: val("titre"), texte: val("texte"), publie,
      langue: livre ? val("langue") || null : null, pages: livre && val("pages") ? +val("pages") : null, pdf_url: pdfActuel };
    say(pdf ? "Envoi du PDF en cours… Garde cette page ouverte." : "Enregistrement en cours…", false, 6e5);
    if (img) c.image_url = await envoyer(await reduire(img), "jpg", "image/jpeg", dossier);
    if (pdf) c.pdf_url = await envoyer(pdf, "pdf", "application/pdf", dossier);
    ok(await (i ? sb.from("contenus").update(c).eq("id", i.id) : sb.from("contenus").insert({ ...c, auteur_id: signataire })).select("id").single());
    if (i) await effacer(img && i.image_url, i.pdf_url !== c.pdf_url && i.pdf_url);
    edit = null; tab = !publie ? "brouillons" : livre ? "livres" : "articles"; await charger(); draw();
    say(publie ? "C’est en ligne sur le site." : "Brouillon gardé. Les visiteurs ne le voient pas.");
  }
};
app.addEventListener("submit", async e => {
  e.preventDefault();
  const id = e.target.id, bs = [...e.target.querySelectorAll("button")], pub = e.submitter?.value !== "0", email = id === "login" ? val("email") : "";
  bs.forEach(b => b.disabled = true);
  try { await ENVOIS[id](pub); }
  catch (x) {
    if (id === "login") { app.innerHTML = login(erreur(x)); document.getElementById("email").value = email; } else say(erreur(x), true);
  }
  bs.forEach(b => b.disabled = false);
});

/* ---------- Lecture du graphique ---------- */
const tip = j => {
  const c = document.getElementById("ch");
  if (!c) return;
  c.querySelector(".tip")?.remove();
  const bs = [...c.querySelectorAll(".bars i")];
  bs.forEach((x, k) => x.classList.toggle("on", k === j));
  if (j == null) return;
  c.dataset.j = j;
  const t = document.createElement("span");
  t.className = "tip"; t.textContent = `${pts[j].l} : ${nv(pts[j].v)}`; c.append(t);
  const h = t.offsetWidth / 2;
  t.style.left = Math.min(c.clientWidth - h, Math.max(h, bs[j].offsetLeft + bs[j].offsetWidth / 2)) + "px";
};
const pres = e => {
  const c = e.target.closest?.("#ch");
  if (!c) return tip(null);
  const r = c.getBoundingClientRect();
  tip(Math.max(0, Math.min(pts.length - 1, Math.floor((e.clientX - r.left) / r.width * pts.length))));
};
app.addEventListener("pointermove", pres);
app.addEventListener("pointerdown", pres);
app.addEventListener("keydown", e => {
  if (e.target.id !== "ch" || !/Arrow(Left|Right)/.test(e.key)) return;
  e.preventDefault();
  tip(Math.max(0, Math.min(pts.length - 1, +(e.target.dataset.j ?? pts.length) + (e.key === "ArrowLeft" ? -1 : 1))));
});

/* ---------- Démarrage ---------- */
async function entrer() {
  me = ok(await sb.rpc("mon_compte"));
  if (!me?.role) { await sb.auth.signOut({ scope: "local" }); me = null; throw new Error("ACCES"); }
  await charger(); tab = "home"; draw();
}
(async () => {
  if (!sb) { app.innerHTML = `<div class="login"><div><img class="lg" src="img/logo.png" alt="Mahabba Éditions"><h1>Bientôt prêt</h1><p style="margin-top:14px">L’espace n’est pas encore relié à Supabase. Il reste à remplir le fichier config.js.</p><a href="./">Retour au site</a></div></div>`; return; }
  try { if ((await sb.auth.getSession()).data.session) await entrer(); else app.innerHTML = login(); }
  catch (x) { app.innerHTML = login(erreur(x)); }
})();
}
