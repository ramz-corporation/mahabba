// Appelé automatiquement par Vercel (voir vercel.json) pour garder la base Supabase active.
const { url, cle } = require("../config.js");

module.exports = async (req, res) => {
  if (!url || !cle) return res.status(503).json({ ok: false, message: "config.js n'est pas rempli" });
  const base = url.replace(/\/+$/, "") + "/rest/v1/";
  const headers = { apikey: cle, "Content-Type": "application/json" };
  try {
    const r = await fetch(base + "rpc/reveiller", { method: "POST", headers, body: "{}" });
    const lectures = await Promise.all(["auteurs?select=id", "contenus?select=id&limit=5"].map(q => fetch(base + q, { headers })));
    const ok = r.ok && lectures.every(x => x.ok);
    res.status(ok ? 200 : 502).json({ ok });
  } catch {
    res.status(502).json({ ok: false });
  }
};
