export const esc = (s) => (s == null ? "" : String(s));
export const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const ist = (d) =>
  d
    ? new Date(d).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      })
    : "";
export const nm = (p) => (p ? [p.title, p.first_name, p.middle_name, p.last_name].filter(Boolean).join(" ").trim() : "");
export const addr = (a) => (a ? [a.house_no, a.street_address, a.address, a.city, a.state, a.zipcode].filter(Boolean).join(", ") : "");
export const pname = (o) => nm(o.patient);
export const tests = (o) => o.orders || [];
export const total = (o) => tests(o).reduce((s, t) => s + (+t.price || 0), 0);
export const pad = (n) => String(n).padStart(2, "0");
export const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const isoOf = (d) => iso(d.getFullYear(), d.getMonth(), d.getDate());
export const lbl = (i) =>
  i ? new Date(i + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";
export const MN = ["January","February","March","April","May","June","July","August","September","October","November","December"];
export const uniq = (a) => [...new Set(a.filter((x) => x != null && x !== ""))];
export const pretty = (v) => String(v).replace(/_/g, " ");
export const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB");

export function shift(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

export const jget = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch { return d; }
};
export const ssGet = (k) => {
  try { return JSON.parse(sessionStorage.getItem(k) || "null"); } catch { return null; }
};
export const ssSet = (k, v) => {
  try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
};

/* ---- discount detection ----
   Healthray's order object may carry the discount under different key names, so we look for any
   numeric field whose name contains "disc" (on the order, its payer_details/bill objects, or on each
   test line). Percent fields are only used when no amount field is present. */
const num = (v) => { const n = typeof v === "number" ? v : parseFloat(v); return Number.isFinite(n) ? n : 0; };
const PCT = /percent|perc|pct|rate/i;
const SKIP = /^(is_|can_|has_)|approv|_id$|type|reason|remark|mode|code|label|name|status|note/i;

function scanDisc(obj, out) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
  for (const [k, v] of Object.entries(obj)) {
    if (!/disc/i.test(k) || SKIP.test(k)) continue;
    if (v == null || typeof v === "object" || v === "") continue;
    const n = num(v);
    if (PCT.test(k)) out.pct = Math.max(out.pct, n); else out.amt += n;
    out.keys.push(k);
  }
}

const discCache = new WeakMap();
export function discountInfo(o) {
  if (!o || typeof o !== "object") return { amt: 0, keys: [] };
  if (discCache.has(o)) return discCache.get(o);
  const ord = { amt: 0, pct: 0, keys: [] };
  scanDisc(o, ord);
  scanDisc(o.payer_details, ord);
  scanDisc(o.bill, ord);
  scanDisc(o.billing, ord);
  const lines = { amt: 0, pct: 0, keys: [] };
  tests(o).forEach((t) => scanDisc(t, lines));
  let amt = ord.amt > 0 ? ord.amt : lines.amt;
  const gross = total(o);
  if (!(amt > 0)) {
    const pct = ord.pct || lines.pct;
    if (pct > 0 && gross > 0) amt = Math.round((gross * pct) / 100 * 100) / 100;
  }
  amt = Math.min(Math.max(amt, 0), gross || amt);
  const res = { amt, keys: [...new Set([...ord.keys, ...lines.keys])] };
  discCache.set(o, res);
  return res;
}
export const discount = (o) => discountInfo(o).amt;
export const net = (o) => Math.max(total(o) - discount(o), 0);
export const hasDiscKey = (o) => discountInfo(o).keys.length > 0;
