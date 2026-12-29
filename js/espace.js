// Espace connecté : auteurs et développeuse. Les droits sont vérifiés par Supabase, pas par cette page.
{
const app = document.getElementById("app");
const sb = MAHABBA.url && MAHABBA.cle ? supabase.createClient(MAHABBA.url, MAHABBA.cle) : null;
const THEMES = ["La Sîra", "Le Fiqh", "Le soufisme et la spiritualité islamique", "L’Islam et ses valeurs", "Les questions contemporaines"];
const I={home:'<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',items:'<path d="M5 3h11l3 3v15H5zM9 9h6M9 13h6M9 17h4"/>',new:'<path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4"/>',prof:'<circle cx="12" cy="8" r="4"/><path d="M4 21q0-7 8-7t8 7"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20q0-6 7-6t7 6M16 5a3.5 3.5 0 010 6.500M18 14q4 1 4 6"/>',sign:'<path d="M3 17q4-12 6-12t-1 8 3 4 4-4 1 4 5 0M3 21h18"/>',out:'<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>'};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const val = k => document.getElementById(k).value.trim();
const nf = n => n.toLocaleString("fr-FR");
const nv = n => nf(n) + (n > 1 ? " vues" : " vue");
let me = null, auteurs = [], contenus = [], vues = {}, reveil = null;
let tab = "home", edit = null, confirmer = null, range = 30, pts = [], modifie = false, minuteur;

const say = (t, bad) => { const m = document.getElementById("msg"); m.textContent = t; m.className = bad ? "bad" : ""; m.hidden = false; clearTimeout(minuteur); minuteur = setTimeout(() => m.hidden = true, bad ? 8000 : 4200); };
const erreur = e => {
  const t = String(e?.message || e);
  if (/invalid login/i.test(t)) return "E-mail ou mot de passe incorrect.";
  if (t === "ACCES") return "Ce compte n’a pas accès à l’espace, ou il est désactivé.";
  if (/not confirmed/i.test(t)) return "Ce compte n’est pas encore confirmé dans Supabase.";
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
    dev() ? sb.from("reveil").select("dernier").maybeSingle() : { data: null }
  ]);
  auteurs = ok(r[0]);
  contenus = ok(r[1]).filter(i => dev() || [i.auteur_id, i.co_auteur_id].includes(me.auteur_id));
  vues = {};
  for (const v of ok(r[2])) (vues[v.p] ??= {})[v.j] = v.n;
  reveil = ok(r[3])?.dernier;
}

/* ---------- Vues ---------- */
const jour = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const jourFr = d => new Date(d + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const vue = (p, n) => vues[p]?.[jour(n)] || 0;
const sum = (f, a, b) => { let t = 0; for (let n = a; n < b; n++) t += f(n); return t; };

const av = u => u.photo_url ? `<img class="av" src="${esc(u.photo_url)}" alt="">` : `<span class="av" aria-hidden="true">${esc(u.nom.split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase())}</span>`;
const cov = i => i.image_url ? `<img class="cov" src="${esc(i.image_url)}" alt="">` : `<svg class="cov" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#14284b"/><path d="M25 100V55Q25 22 50 12Q75 22 75 55V100Z" fill="#fff" opacity=".18"/></svg>`;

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
  return `<div class="hello">${av(u)}<div><h1>Assalamou alaykoum, ${esc(u.nom.split(" ")[0])}</h1><p>${d ? "Voici comment se porte le site." : "Voici comment tes écrits sont lus."}</p></div>${d ? "" : `<button class="main" data-act="new">Écrire un article</button>`}</div>
<div class="grid"><div class="box navy">Vues aujourd’hui<span class="num">${nf(f(0))}</span>${nf(f(1))} hier</div>
<div class="box">Vues sur ${range} jours<span class="num">${nf(now)}</span>${p === null ? "Le comptage vient de commencer" : (p >= 0 ? "+" : "−") + nf(Math.abs(p)) + ` % par rapport aux ${range} jours d’avant`}</div>
<div class="box t3">En ligne<span class="num">${pub.length}</span>${br ? br + (br > 1 ? " brouillons" : " brouillon") + " à finir" : "Aucun brouillon en attente"}</div>
<div class="box w3"><div class="head" style="margin:0;align-items:center"><h2>${d ? "Vues du site" : "Vues de tes publications"}</h2><div class="seg" role="group" aria-label="Période">${[7, 30, 90].map(r => `<button data-act="range" data-id="${r}" aria-pressed="${r === range}">${r} jours</button>`).join("")}</div></div>${chart(f)}</div>
<div class="box ${d ? "w2" : "w3"}"><h2>Les plus lus</h2>${top.slice(0, 5).map(x => `<div class="hb"><div><span>${esc(x.t)}</span><b>${nf(x.v)}</b></div><span style="width:${x.v / mx * 100}%"></span></div>`).join("") || "<p>Publie un premier article pour voir ses vues ici.</p>"}</div>
${d ? `<div class="box t3"><h2>Base de données</h2>${eveil ? `<div class="ok"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12l4 4 7-8"/></svg>Éveillée</div>` : ""}<p>${reveil ? `Dernier réveil automatique : ${new Date(reveil).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}.` : "Le réveil automatique n’est pas encore passé. Il passe toutes les 6 heures une fois le site en ligne."}</p>${reveil && !eveil ? `<p class="err">Le réveil n’est pas passé depuis plus de deux jours. Regarde les Logs dans Vercel.</p>` : ""}</div>` : ""}</div>`;
};

const ligne = i => `<div class="row">${cov(i)}<div><h3>${esc(i.titre)}</h3><span class="meta" style="margin:6px 0 0"><span class="st ${i.publie ? "on" : ""}">${i.publie ? "En ligne" : "Brouillon"}</span>${i.type}${dev() || i.co_auteur_id ? ", " + nom(i) : ""}, ${dateFr(i.publie_le || i.cree_le)}. ${nv(sum(n => vue(i.id, n), 0, 180))}</span></div>
<div class="acts"><button data-act="edit" data-id="${i.id}">Modifier</button><button data-act="flip" data-id="${i.id}">${i.publie ? "Retirer du site" : "Publier"}</button>${!dev() && i.auteur_id !== me.auteur_id ? "" : confirmer === i.id ? `<button class="main" data-act="del" data-id="${i.id}">Confirmer la suppression</button>` : `<button data-act="ask" data-id="${i.id}">Supprimer</button>`}</div></div>`;

const formulaire = () => {
  const i = contenus.find(x => x.id === edit) || { type: "Article", theme: THEMES[0], langue: "Français" }, L = i.type === "Livre";
  const themes = THEMES.includes(i.theme) ? THEMES : [i.theme, ...THEMES];
  return `<form id="f"><h2>${i.id ? "Modifier" : "Écrire et publier"}</h2>
<div class="two"><label>Type<select id="type">${["Article", "Livre"].map(t => `<option${t === i.type ? " selected" : ""}>${t}</option>`).join("")}</select></label><label>Thème<select id="theme">${themes.map(t => `<option${t === i.theme ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>
${dev() && !i.id ? `<label>Au nom de<select id="auteur">${auteurs.map(a => `<option value="${a.id}">${esc(a.nom)}</option>`).join("")}</select></label>` : ""}
<label>Titre<input id="titre" required maxlength="160" value="${esc(i.titre)}"></label>
<label>Image de couverture <small>${i.image_url ? "Choisis une image seulement pour remplacer l’actuelle" : "Facultative"}</small><input id="img" type="file" accept="image/*"></label>
<div id="livre" style="display:grid;gap:18px"${L ? "" : " hidden"}><div class="two"><label>Langue<input id="langue" maxlength="40" value="${esc(i.langue)}"></label><label>Nombre de pages<input id="pages" type="number" min="1" value="${esc(i.pages)}"></label></div>
<label>Fichier PDF <small>50 Mo au plus</small><input id="pdf" type="file" accept="application/pdf"></label><label>Ou lien du PDF <small>Par exemple un lien Google Drive</small><input id="pdfurl" type="url" pattern="https://.*" value="${esc(i.pdf_url)}"></label></div>
<label><span id="bl">${L ? "Résumé du livre" : "Texte de l’article"}</span><textarea id="texte" required dir="auto">${esc(i.texte)}</textarea></label>
<div class="btns"><button class="main" value="1">${i.publie ? "Enregistrer" : "Publier sur le site"}</button><button value="0">${i.publie ? "Retirer et garder en brouillon" : "Garder en brouillon"}</button><button type="button" class="link" data-act="tab" data-id="items">Annuler</button></div></form>`;
};

const profil = () => {
  const u = moi();
  return `${dev() ? "" : `<form id="p"><h2>Mon profil</h2><p>Ces informations s’affichent dans « Nos auteurs ».</p><label>Nom affiché<input id="nom" required minlength="2" maxlength="80" value="${esc(u.nom)}"></label><label>Photo <small>Facultative</small><input id="img" type="file" accept="image/*"></label><label>Présentation<textarea id="bio" maxlength="800">${esc(u.bio)}</textarea></label><div class="btns"><button class="main">Enregistrer</button></div></form>`}
<form id="m"><h2>Mon mot de passe</h2><p>Remplace le mot de passe provisoire par un mot de passe que toi seul(e) connais.</p><label>Nouveau mot de passe <small>10 caractères au moins</small><input id="m1" type="password" minlength="10" autocomplete="new-password" required></label><label>Encore une fois<input id="m2" type="password" minlength="10" autocomplete="new-password" required></label><div class="btns"><button class="main">Changer</button></div></form>`;
};

const comptes = () => `<div class="head"><h2>Auteurs du site</h2></div>${auteurs.map(a => `<div class="row" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))"><div class="person" style="align-items:center">${av(a)}<div><h3>${esc(a.nom)}</h3><span class="meta">${a.actif ? "Publie ses propres contenus" : "Accès désactivé, profil masqué"}</span></div></div><div class="acts"><button data-act="onoff" data-id="${a.id}">${a.actif ? "Désactiver l’accès" : "Réactiver l’accès"}</button></div></div>`).join("")}<p class="warn">Toi seule vois cette page. Si un auteur oublie son mot de passe : dans Supabase, Authentication puis Users, supprime son utilisateur et recrée-le avec le même e-mail. Ses écrits sont conservés.</p>`;

const draw = (haut = true) => {
  modifie = false;
  const d = dev(), T = d ? [["home", "Accueil"], ["items", "Contenus"], ["users", "Comptes"], ["prof", "Profil"]] : [["home", "Accueil"], ["items", "Écrits"], ["new", "Écrire"], ["prof", "Profil"]];
  const b = tab === "home" ? accueil() : tab === "new" ? formulaire() : tab === "prof" ? profil() : tab === "users" ? comptes()
    : `<div class="head"><h2>${d ? "Tous les contenus" : "Mes publications"}</h2><button class="main" data-act="new">Écrire un article</button></div>${contenus.map(ligne).join("") || "<p>Rien pour le moment.</p>"}`;
  app.innerHTML = `<div class="dash"><aside class="side"><div class="brand"><a href="./"><img src="img/logo.png" alt="Mahabba Éditions, voir le site"></a></div><nav aria-label="Espace connecté">${T.map(([k, t]) => `<button data-act="${k === "new" ? "new" : "tab"}" data-id="${k}"${tab === k || (d && tab === "new" && k === "items") ? ` aria-current="page"` : ""}>${ic(k)}${t}</button>`).join("")}</nav><button class="out" data-act="out">${ic("out")}Se déconnecter</button></aside><div class="pane">${b}<p class="mob"><button data-act="out">Se déconnecter</button> <a href="./" class="see">Voir le site</a></p></div></div>`;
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
  const m = "/object/public/medias/", l = urls.filter(u => u?.includes(m)).map(u => u.split(m)[1]);
  if (l.length) await sb.storage.from("medias").remove(l).catch(() => {});
};

/* ---------- Actions ---------- */
const ACTIONS = {
  tab: id => { tab = id; edit = null; draw(); },
  new: () => { tab = "new"; edit = null; draw(); },
  edit: id => { tab = "new"; edit = id; draw(); },
  range: id => { range = +id; draw(false); },
  ask: id => { confirmer = id; draw(false); },
  out: async () => { await sb.auth.signOut({ scope: "local" }); me = null; app.innerHTML = login(); },
  flip: async id => {
    const i = contenus.find(x => x.id === id);
    ok(await sb.from("contenus").update({ publie: !i.publie }).eq("id", id).select("id").single());
    await charger(); draw(false); say(i.publie ? "Retiré du site, gardé en brouillon." : "C’est en ligne sur le site.");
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
  if (modifie && ["tab", "new", "out"].includes(a) && b.dataset.sur !== "1") { b.dataset.sur = "1"; say("Ton texte n’est pas enregistré. Clique encore une fois pour l’abandonner.", true); return; }
  if (a !== "ask" && a !== "del") confirmer = null;
  b.disabled = true;
  try { await ACTIONS[a](b.dataset.id); } catch (x) { say(erreur(x), true); }
  b.disabled = false;
});
app.addEventListener("input", e => { if (e.target.closest("#f,#p")) modifie = true; });
app.addEventListener("change", e => {
  if (e.target.id !== "type") return;
  const l = e.target.value === "Livre";
  document.getElementById("livre").hidden = !l;
  document.getElementById("bl").textContent = l ? "Résumé du livre" : "Texte de l’article";
});
addEventListener("beforeunload", e => { if (modifie) e.preventDefault(); });

const ENVOIS = {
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
    const i = contenus.find(x => x.id === edit), livre = val("type") === "Livre";
    if (!val("titre") || !val("texte")) return say("Il manque le titre ou le texte.", true);
    const signataire = i?.auteur_id || (dev() ? val("auteur") : me.auteur_id), dossier = dev() ? signataire : me.auteur_id;
    const img = document.getElementById("img").files[0], pdf = document.getElementById("pdf").files[0];
    const c = { type: val("type"), theme: val("theme"), titre: val("titre"), texte: val("texte"), publie,
      langue: livre ? val("langue") || null : null, pages: livre && val("pages") ? +val("pages") : null, pdf_url: livre ? val("pdfurl") || null : null };
    say("Enregistrement en cours…");
    if (img) c.image_url = await envoyer(await reduire(img), "jpg", "image/jpeg", dossier);
    if (livre && pdf) c.pdf_url = await envoyer(pdf, "pdf", "application/pdf", dossier);
    ok(await (i ? sb.from("contenus").update(c).eq("id", i.id) : sb.from("contenus").insert({ ...c, auteur_id: signataire })).select("id").single());
    if (i) await effacer(img && i.image_url, i.pdf_url !== c.pdf_url && i.pdf_url);
    edit = null; tab = "items"; await charger(); draw();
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
