// Lecture des contenus publics dans Supabase et comptage des vues.
const API = (() => {
  const base = (MAHABBA.url || "").replace(/\/+$/, "");
  const pret = Boolean(base && MAHABBA.cle);
  const headers = { apikey: MAHABBA.cle, "Content-Type": "application/json" };
  const lire = async (q) => {
    const r = await fetch(`${base}/rest/v1/${q}`, { headers });
    if (!r.ok) throw new Error("Supabase " + r.status);
    return r.json();
  };
  // Une vue par page, par personne et par jour. Les comptes connectés ne sont pas comptés.
  const compter = (page) => {
    if (!pret) return;
    try {
      if (Object.keys(localStorage).some(k => /^sb-.*-auth-token/.test(k))) return;
      const cle = "vue-" + page, jour = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem(cle) === jour) return;
      localStorage.setItem(cle, jour);
    } catch { /* stockage bloqué : on compte quand même */ }
    fetch(`${base}/rest/v1/rpc/compter_vue`, { method: "POST", headers, body: JSON.stringify({ p_page: page }), keepalive: true }).catch(() => {});
  };
  return { pret, lire, compter };
})();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const dateFr = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
