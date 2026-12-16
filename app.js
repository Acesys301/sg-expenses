/* SG Expenses — installable web app that saves to Google Sheets and Drive. */
(() => {
const VERSION = "1.4.0";
const DEF = {
  log: "1f55WMYU-4Ux5gQAvXu-i0wt5mTZ0EYk5oV3ZiyftZME",   // Monthly Expenses 2026-2027
  src: "1oBJ3WROwlvQ8HpWhCwpWG5YdwgAZUA25lJxjVlc19Ig",   // Maiphaeng: Petty cash tracking 2026
  receipts: "1MBFQHK-2W-r3C73JpQWd6Z2QuyVkPPIi",         // Accounting/Receipts
  reports: "1kFLC2c7bHYzYb2wbvU_GMN7OIkoPdwS4"           // Accounting/Expenses Reports
};
const SCOPES = "openid email https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive";
const LOGR = "'Expense Log'", CATR = "'Expense Categories'", CASHR = "'Petty Cash'";
const PAY = ["Petty cash", "Bank transfer", "Own money"];
const HIST_TABS = [["Feb-26","2026-02"],["Mar-26","2026-03"],["April-26","2026-04"],["May-26","2026-05"],["June-26","2026-06"],["July-26","2026-07"],["August-26","2026-08"],["September-26","2026-09"],["October-26","2026-10"],["November-26","2026-11"],["December-26","2026-12"]];
const ENTS = ["LTA", "SGC", "Shared"];
const CURS = ["LAK", "THB", "USD"];
const SYM = {LAK: "₭", THB: "฿", USD: "$"};
const QUICK = {LAK: [10000, 50000, 100000, 500000], THB: [20, 100, 500, 1000], USD: [1, 5, 10, 50]};
const RET = "Cash returned (not an expense)";
const DEFAULT_CATS = [
  ["Drinking water","water 235"],["Water bill","water bill"],["Electricity","electricity"],["Internet & phone","wifi, mobile data"],["Tax","tax"],
  ["Staff house","bed, pillow, rice cooker, sleeping mat, cabinet, accommodation, water heater"],["Uniforms & clothing","uniform, shirt, clothing, outfit, polo"],
  ["Food & staff party","party, chicken, pig, snack, tea, ice"],["Customer gifts","basket, red envelope"],
  ["Transport & delivery","gasoline, expressway, express way, ferry, toll, dhl, shipping, logistics, delivery"],["Visa","visa"],
  ["Office supplies","paper, pen, envelope, epson, tape, lanyard, notebook, cardboard"],["Cleaning","garbage, clean, broom, brush, alcohol"],
  ["Equipment & repairs","fan, tv, ups, monitor, bulb, led, cable, battery, paint, remote"],["Tech wages",""],["Staff wages",""],["Other",""]
].map(([name, keys]) => ({name, keys}));
// Rules for Maiphaeng's old descriptions (more exact than keywords).
const RULES = [
  [RET,/return|reyurned|remaining cash|remaining amount|^\s*$/i],
  ["Drinking water",/water\s*235/i],["Water bill",/water bill/i],["Electricity",/electricity/i],["Internet & phone",/wifi|mobile data/i],["Tax",/\btax\b/i],
  ["Staff house",/\bbed\b|pillow|rice cooker|sleeping mat|cabinet|accommodation|water heater/i],["Uniforms & clothing",/uniform|shirt|clothing|outfit|polo/i],
  ["Food & staff party",/party|chicken|\bpig\b|snack|\btea\b|\bice\b/i],["Customer gifts",/basket|red envelope/i],
  ["Transport & delivery",/gasoline|express ?way|ferry|toll|dhl|shipping|logistics|delivery|fee for items/i],["Visa",/visa/i],
  ["Office supplies",/paper|\bpen\b|envelope|epson|tape|lanyard|document holder|notebook|cardboard|office supplies/i],
  ["Cleaning",/garbage|gargage|clean|broom|brush|alcohol/i],
  ["Equipment & repairs",/fan\b|\btv\b|ups|monitor|mornitor|bulb|\bled\b|cable|batter|tester|paint|color|remote|name plate|edge protect|microphone|charger/i]
];

// ---------- small helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = s => { const n = parseFloat(String(s ?? "").replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : 0; };
const MN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => ymd(new Date());
const mLabel = k => { const [y, m] = String(k).split("-"); return m ? MN[+m - 1] + " " + y : "No date"; };
const addM = (k, d) => { let [y, m] = k.split("-").map(Number); m += d; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + "-" + pad(m); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 18);
const fmt = (n, c) => { const v = Math.round(n * (c === "USD" ? 100 : 1)) / (c === "USD" ? 100 : 1); return v.toLocaleString("en-US", {maximumFractionDigits: c === "USD" ? 2 : 0}); };
const money = (n, c) => (SYM[c] || "") + fmt(n, c) + " " + c;
const LS = {
  get(k, d) { try { const v = localStorage.getItem("mx." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("mx." + k, JSON.stringify(v)); } catch (e) { toast("This device is out of storage space."); } }
};
let toastT;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2600); }
function parseDate(s) {
  s = String(s || "").trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return {y: +m[1], m: +m[2], d: +m[3]};
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return {y, m: +m[2], d: +m[1]}; }
  return null;
}
const isoOf = s => { const p = parseDate(s); return p ? p.y + "-" + pad(p.m) + "-" + pad(p.d) : ""; };

// ---------- local files (receipts waiting to upload) ----------
const idb = (() => {
  let p;
  const open = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open("mx", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const tx = (mode, f) => open().then(db => new Promise((ok, no) => { const t = db.transaction("files", mode); const req = f(t.objectStore("files")); t.oncomplete = () => ok(req && req.result); t.onerror = () => no(t.error); }));
  return {put: (k, v) => tx("readwrite", s => s.put(v, k)), get: k => tx("readonly", s => s.get(k)), del: k => tx("readwrite", s => s.delete(k))};
})();

// ---------- state ----------
let exps = LS.get("exps", []);          // my expenses (Expense Log)
let hist = LS.get("hist", {lines: [], topups: {}, at: 0});
let cats = LS.get("cats", DEFAULT_CATS);
let rates = LS.get("rates", {usd: 32.40, lak: 685});
let budget = LS.get("budget", 0);
let cash = LS.get("cash", []);          // petty cash opening balances and top-ups
let outbox = LS.get("outbox", []);      // [{t:"add"|"edit"|"del", id}]
let month = today().slice(0, 7);
const saveState = () => { LS.set("exps", exps); LS.set("cash", cash); LS.set("outbox", outbox); };
const toTHB = (amt, cur, rate) => amt * (rate || (cur === "THB" ? 1 : cur === "USD" ? rates.usd : 1 / rates.lak));
const toCur = (e, c) => { const t = toTHB(e.amt, e.cur, e.rate); return c === "THB" ? t : t * rates.lak; };
const showHist = () => LS.get("showHist", true);
const allLines = () => exps.concat(showHist() ? hist.lines : []);
const spend = e => e.cat !== RET;
const keyCat = d => {
  const t = String(d).toLowerCase();
  for (const c of cats) for (const k of String(c.keys || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean)) if (t.includes(k)) return c.name;
  return "";
};
const ruleCat = d => { for (const [n, r] of RULES) if (r.test(d)) return n; return "Other"; };

// ---------- Google sign-in ----------
let token = null, tokenExp = 0, tokenClient = null;
const hasToken = () => token && Date.now() < tokenExp - 30000;
function initAuth() {
  const cid = LS.get("client", "");
  if (!cid || !(window.google && google.accounts && google.accounts.oauth2)) return false;
  tokenClient = google.accounts.oauth2.initTokenClient({client_id: cid, scope: SCOPES, login_hint: LS.get("email", ""), callback: () => {}});
  return true;
}
function signIn() {
  // Must run straight from a tap: Google opens a pop-up.
  if (!LS.get("client", "")) { $("sClient").closest("details").open = true; location.hash = "settings"; toast("Add your Google Client ID first (see SETUP.md)."); return; }
  if (!tokenClient && !initAuth()) { toast("Google sign-in is still loading. Try again in a moment."); return; }
  tokenClient.callback = async r => {
    if (r.error) { setSync("Sign-in cancelled", true); return; }
    token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; LS.set("signedIn", true);
    try { const u = await api("https://www.googleapis.com/oauth2/v3/userinfo"); if (u && u.email) LS.set("email", u.email); } catch {}
    renderSettings(); sync(true);
  };
  tokenClient.error_callback = e => setSync(e && e.type === "popup_closed" ? "Sign-in closed" : "Sign-in pop-up was blocked", true);
  tokenClient.requestAccessToken({prompt: LS.get("signedIn", false) ? "" : "consent"});
}
function signOut() {
  if (token && window.google) try { google.accounts.oauth2.revoke(token, () => {}); } catch {}
  token = null; tokenExp = 0; LS.set("signedIn", false); LS.set("email", ""); renderSettings(); setSync("Signed out");
}

// ---------- Google APIs ----------
async function api(url, opt = {}) {
  if (!hasToken()) throw {code: "auth"};
  const r = await fetch(url, {...opt, headers: {Authorization: "Bearer " + token, ...(opt.headers || {})}});
  if (r.status === 401) { token = null; throw {code: "auth"}; }
  if (!r.ok) { let m = ""; try { m = (await r.json()).error.message; } catch {} throw {code: "http", status: r.status, message: m || ("HTTP " + r.status)}; }
  return r.status === 204 ? null : r.json();
}
const SH = "https://sheets.googleapis.com/v4/spreadsheets/";
const enc = encodeURIComponent;
const jsonOpt = (method, body) => ({method, headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
const batchGet = (id, ranges) => api(SH + id + "/values:batchGet?" + ranges.map(r => "ranges=" + enc(r)).join("&")).then(r => (r.valueRanges || []).map(v => v.values || []));
const putV = (id, range, values) => api(SH + id + "/values/" + enc(range) + "?valueInputOption=RAW", jsonOpt("PUT", {values}));
const batchPut = (id, data) => api(SH + id + "/values:batchUpdate", jsonOpt("POST", {valueInputOption: "RAW", data}));
const appendV = (id, range, values) => api(SH + id + "/values/" + enc(range) + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", jsonOpt("POST", {values}));
const DR = "https://www.googleapis.com/drive/v3/files";
const folderCache = {};
async function monthFolder(ym) {
  if (folderCache[ym]) return folderCache[ym];
  const q = `'${DEF.receipts}' in parents and name = '${ym}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const r = await api(DR + "?fields=files(id)&q=" + enc(q));
  let id = r.files && r.files[0] && r.files[0].id;
  if (!id) id = (await api(DR + "?fields=id", jsonOpt("POST", {name: ym, mimeType: "application/vnd.google-apps.folder", parents: [DEF.receipts]}))).id;
  return folderCache[ym] = id;
}
async function uploadFile(blob, name, parent) {
  const fd = new FormData();
  fd.append("metadata", new Blob([JSON.stringify({name, parents: [parent]})], {type: "application/json"}));
  fd.append("file", blob);
  const r = await api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {method: "POST", body: fd});
  return r.webViewLink || "https://drive.google.com/file/d/" + r.id + "/view";
}

async function childFolder(parent, name) {
  const q = `'${parent}' in parents and name = '${name.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const r = await api(DR + "?fields=files(id)&q=" + enc(q));
  return r.files && r.files[0] ? r.files[0].id : (await api(DR + "?fields=id", jsonOpt("POST", {name, mimeType: "application/vnd.google-apps.folder", parents: [parent]}))).id;
}
const reportsRoot = DEF.reports;
async function reportsFolder(ym) { return folderCache["rep" + ym] || (folderCache["rep" + ym] = await childFolder(reportsRoot, ym)); }
// Save a report into Accounting/Expenses Reports/<folder>; a report with the same name is replaced, not duplicated.
async function saveReport(blob, name, sub) {
  const folder = await reportsFolder(sub);
  const q = `'${folder}' in parents and name = '${name.replace(/'/g, "\\'")}' and trashed = false`;
  const ex = (await api(DR + "?fields=files(id)&q=" + enc(q))).files || [];
  const fd = new FormData();
  fd.append("metadata", new Blob([JSON.stringify(ex.length ? {} : {name, parents: [folder]})], {type: "application/json"}));
  fd.append("file", blob);
  const r = ex.length ? await api("https://www.googleapis.com/upload/drive/v3/files/" + ex[0].id + "?uploadType=multipart&fields=id,webViewLink", {method: "PATCH", body: fd})
    : await api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {method: "POST", body: fd});
  const url = r.webViewLink || "https://drive.google.com/file/d/" + r.id + "/view";
  const saved = LS.get("reports", []).filter(x => x.name !== name); saved.unshift({name, url, at: Date.now()}); LS.set("reports", saved.slice(0, 20)); renderSaved();
  return url;
}
function renderSaved() {
  const s = LS.get("reports", []), el = $("savedReps"); if (!el) return;
  el.innerHTML = `<a class="small" href="https://drive.google.com/drive/folders/${esc(reportsRoot)}" target="_blank" rel="noopener">Open the Expenses Reports folder in Drive</a>` +
    s.slice(0, 6).map(x => `<div class="ci"><span>${esc(x.name)}</span><a href="${esc(x.url)}" target="_blank" rel="noopener">Open in Drive</a></div>`).join("");
}
async function deliver(blob, name, d) {
  await download(blob, name);
  const m = $("dlMsg");
  if (!hasToken()) { m.innerHTML = 'Downloaded. <a href="#" id="dlSign">Sign in</a> to also save it to Google Drive.'; $("dlSign").onclick = ev => { ev.preventDefault(); signIn(); }; return; }
  m.textContent = "Saving to Google Drive…";
  const sub = d.from.slice(0, 7) === d.to.slice(0, 7) ? d.from.slice(0, 7) : d.from.slice(0, 4);
  try { const url = await saveReport(blob, name, sub); m.innerHTML = `Saved to Drive: Expenses Reports/${esc(sub)}. <a href="${esc(url)}" target="_blank" rel="noopener">Open it</a>`; }
  catch (e) { m.textContent = "Downloaded, but couldn't save to Drive: " + (e.message || (e.code === "auth" ? "sign in again" : "offline")); }
}

// ---------- sheet rows ----------
const toRow = e => [e.date, e.desc, e.ref, e.cat, e.amt, e.cur, e.rate || "", Math.round(toTHB(e.amt, e.cur, e.rate) * 100) / 100, e.ent, e.remark, e.added, (e.rcpts || []).join(" "), e.id, e.paid || "Petty cash"];
function fromRow(r, row) {
  const d = isoOf(r[0]);
  return {id: String(r[12] || ""), row, date: d, desc: String(r[1] || ""), ref: String(r[2] || ""), cat: String(r[3] || "") || keyCat(r[1]) || "Other",
    amt: num(r[4]), cur: CURS.includes(String(r[5]).toUpperCase()) ? String(r[5]).toUpperCase() : "LAK", rate: num(r[6]), ent: String(r[8] || "LTA"),
    remark: String(r[9] || ""), added: String(r[10] || ""), rcpts: String(r[11] || "").split(/\s+/).filter(u => /^https:\/\//.test(u)), files: [], src: "me", paid: PAY.includes(String(r[13] || "")) ? String(r[13]) : "Petty cash"};
}
function parseHistTab(tab, mk, rows, topups, out) {
  const h = rows.findIndex(r => String(r[0]).trim() === "Date" && /desc/i.test(r[1] || "")); if (h < 0) return;
  topups[mk] = 0;
  for (let i = 0; i < h; i++) { const r = rows[i]; if (/^add/i.test(String(r[4] || "").trim())) topups[mk] += num(r[5]); }
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i], amt = num(r[4]), raw = String(r[1] || "").trim(); if (!amt) continue;
    let ref = "", desc = raw; const rm = raw.match(/-?\s*Ref\s*\.?\s*No\s*:?\s*([0-9A-Za-z]*)/i);
    if (rm) { ref = rm[1] || ""; desc = raw.slice(0, rm.index).replace(/[\s\-–]+$/, "").trim(); }
    desc = desc.replace(/^[“"]|[”"]$/g, "").trim();
    const p = parseDate(r[0]); let m = mk, note = "";
    if (p) { const k = p.y + "-" + pad(p.m); if (k === addM(mk, 1)) { m = k; note = "Dated " + r[0] + " in her " + tab + " tab"; } }
    const date = p && p.y > 2020 && (p.y + "-" + pad(p.m)) === m ? p.y + "-" + pad(p.m) + "-" + pad(p.d) : m + "-01";
    out.push({id: "h" + tab + i, month: m, date, rawDate: String(r[0] || ""), desc: desc || "(no description)", ref, cat: ruleCat(desc), amt, cur: "LAK", rate: 0,
      ent: /\bSGC\b/i.test(raw) ? "SGC" : /\bLTA\b/i.test(raw) ? "LTA" : "Shared", remark: note || (raw ? String(r[6] || "") : "Line with no description"), rcpts: [], src: "mai", tab});
  }
}
const monthOf = e => e.month || String(e.date).slice(0, 7);
const cashLAK = c => c.cur === "LAK" ? c.amt : c.amt * (c.rate || (c.cur === "THB" ? rates.lak : rates.usd * rates.lak));
const toCashRow = c => [c.date, c.type, c.amt, c.cur, c.rate || "", Math.round(cashLAK(c)), c.note, c.added, c.id];
const fromCashRow = (r, row) => ({id: String(r[8] || ""), row, date: isoOf(r[0]), type: /open/i.test(r[1]) ? "Opening" : "Top-up", amt: num(r[2]), cur: CURS.includes(String(r[3]).toUpperCase()) ? String(r[3]).toUpperCase() : "LAK", rate: num(r[4]), note: String(r[6] || ""), added: String(r[7] || "")});
const fromPetty = e => e.src === "me" && (e.paid || "Petty cash") === "Petty cash" && e.cat !== RET;
// Balance at the end of day `day` (YYYY-MM-DD): last opening on or before it, plus top-ups, minus petty cash expenses since then.
function balance(day) {
  const op = cash.filter(c => c.type === "Opening" && c.date <= day).sort((a, b) => a.date.localeCompare(b.date) || String(a.added).localeCompare(String(b.added))).pop();
  if (!op) return null;
  const tu = cash.filter(c => c.type === "Top-up" && c.date >= op.date && c.date <= day).reduce((a, c) => a + cashLAK(c), 0);
  const sp = exps.filter(e => fromPetty(e) && e.date >= op.date && e.date <= day).reduce((a, e) => a + toCur(e, "LAK"), 0);
  return {open: op, value: cashLAK(op) + tu - sp};
}
function pettyPeriod(from, to) {   // dates inclusive
  const before = new Date(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10) - 1), b = balance(ymd(before));
  const end = balance(to);
  const opIn = cash.filter(c => c.type === "Opening" && c.date >= from && c.date <= to).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const since = opIn ? opIn.date : from;
  const tops = cash.filter(c => c.type === "Top-up" && c.date >= since && c.date <= to);
  const spent = exps.filter(e => fromPetty(e) && e.date >= since && e.date <= to);
  return {start: opIn ? cashLAK(opIn) : b ? b.value : null, startLabel: opIn ? "Opening balance " + (d => d ? d.d + " " + MN[d.m - 1] : opIn.date)(parseDate(opIn.date)) : "Brought forward", tops, topTotal: tops.reduce((a, c) => a + cashLAK(c), 0), spentTotal: spent.reduce((a, e) => a + toCur(e, "LAK"), 0), end: end ? end.value : null};
}

// ---------- sync ----------
let syncing = false, lastSync = LS.get("lastSync", 0);
function setSync(t, warn) { const el = $("sync"); el.textContent = t; el.style.color = warn ? "#ffd2ca" : ""; }
function syncLabel() {
  const n = outbox.length;
  if (!LS.get("client", "") || !LS.get("signedIn", false)) return setSync(n ? n + " waiting · sign in to save to Drive" : "Not signed in · tap to set up", true);
  if (!hasToken()) return setSync((n ? n + " waiting · " : "") + "Tap here to sync", !!n);
  setSync(n ? n + " waiting to sync" : lastSync ? "Synced " + new Date(lastSync).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}) : "Signed in");
}
async function findRows() {
  const [ids, cids] = await batchGet(DEF.log, [LOGR + "!M2:M5000", CASHR + "!I2:I2000"]);
  const map = {}, cmap = {}; ids.forEach((r, i) => { if (r && r[0]) map[r[0]] = i + 2; }); cids.forEach((r, i) => { if (r && r[0]) cmap[r[0]] = i + 2; }); return [map, cmap];
}
async function runOp(op, rowMap, cashMap) {
  if (op.k === "cash") {
    const row = cashMap[op.id];
    if (op.t === "del") { if (row) { await putV(DEF.log, `${CASHR}!A${row}:I${row}`, [Array(9).fill("")]); delete cashMap[op.id]; } return; }
    const c = cash.find(x => x.id === op.id); if (!c) return;
    if (row) await putV(DEF.log, `${CASHR}!A${row}:I${row}`, [toCashRow(c)]);
    else { const r = await appendV(DEF.log, CASHR + "!A1", [toCashRow(c)]); const m = r && r.updates && String(r.updates.updatedRange || "").match(/![A-Z]+(\d+)/); if (m) cashMap[c.id] = +m[1]; }
    return;
  }
  if (op.t === "del") {
    const row = rowMap[op.id]; if (!row) return;
    await putV(DEF.log, `${LOGR}!A${row}:N${row}`, [Array(14).fill("")]); delete rowMap[op.id]; return;
  }
  const e = exps.find(x => x.id === op.id); if (!e) return;
  // Upload receipts that are still on this device.
  for (const fid of [...(e.files || [])]) {
    const blob = await idb.get(fid);
    if (blob) {
      const folder = await monthFolder(e.date.slice(0, 7));
      const ext = blob.type === "application/pdf" ? "pdf" : blob.type === "image/png" ? "png" : "jpg";
      const name = `${e.date}${e.ref ? " Ref " + e.ref : ""} - ${e.desc}`.replace(/[\\/:*?"<>|]+/g, " ").slice(0, 110) + ((e.rcpts || []).length ? " (" + (e.rcpts.length + 1) + ")" : "") + "." + ext;
      const url = await uploadFile(blob, name, folder);
      e.rcpts = (e.rcpts || []).concat(url);
    }
    e.files = e.files.filter(f => f !== fid); saveState(); idb.del(fid).catch(() => {});
  }
  const row = rowMap[e.id];
  if (row) await putV(DEF.log, `${LOGR}!A${row}:N${row}`, [toRow(e)]);
  else {
    const r = await appendV(DEF.log, LOGR + "!A1", [toRow(e)]);
    const m = r && r.updates && String(r.updates.updatedRange || "").match(/![A-Z]+(\d+)/); if (m) rowMap[e.id] = +m[1];
  }
}
async function pull(forceHist) {
  const [log, cr, rr, br, pc] = await batchGet(DEF.log, [LOGR + "!A2:N5000", CATR + "!A2:B200", "Setup!C4:C5", "Setup!C7", CASHR + "!A2:I2000"]);
  const fix = [], list = [];
  log.forEach((r, i) => {
    if (!r || !r[1] || !num(r[4])) return;
    const e = fromRow(r, i + 2);
    if (!e.id) { e.id = uid(); fix.push({range: `${LOGR}!M${i + 2}`, values: [[e.id]]}); }
    list.push(e);
  });
  const clist = [];
  pc.forEach((r, i) => { if (!r || !r[0] || (!num(r[2]) && !/open/i.test(r[1] || ""))) return; const c = fromCashRow(r, i + 2); if (!c.id) { c.id = uid(); fix.push({range: `${CASHR}!I${i + 2}`, values: [[c.id]]}); } clist.push(c); });
  cash = clist;
  if (fix.length) await batchPut(DEF.log, fix);  // give older rows an App ID so they can be edited safely
  // Keep receipts still waiting on this device.
  for (const old of exps) if (old.files && old.files.length) { const n = list.find(x => x.id === old.id); if (n) n.files = old.files; }
  exps = list;
  const cl = []; cr.forEach(r => { const n = String(r[0] || "").trim(); if (n && !cl.some(c => c.name === n)) cl.push({name: n, keys: String(r[1] || "")}); });
  if (cl.length) { cats = cl; LS.set("cats", cats); }
  const u = num(rr[0] && rr[0][0]), k = num(rr[1] && rr[1][0]); if (u) rates.usd = u; if (k) rates.lak = k; LS.set("rates", rates);
  budget = num(br[0] && br[0][0]); LS.set("budget", budget);
  if (showHist() && (forceHist || !hist.at || Date.now() - hist.at > 6 * 3600e3)) {
    const res = await batchGet(DEF.src, HIST_TABS.map(([t]) => `'${t}'!A1:G120`));
    const lines = [], topups = {}; res.forEach((rows, i) => parseHistTab(HIST_TABS[i][0], HIST_TABS[i][1], rows, topups, lines));
    hist = {lines, topups, at: Date.now()}; LS.set("hist", hist);
  }
  saveState();
}
async function sync(force) {
  if (syncing) return; if (!hasToken()) { syncLabel(); return; }
  if (!navigator.onLine) { setSync("Offline · " + outbox.length + " waiting", true); return; }
  syncing = true; setSync("Syncing…");
  try {
    if (!LS.get("hdrM", false)) { await putV(DEF.log, LOGR + "!M1", [["App ID"]]); LS.set("hdrM", true); }
    if (outbox.length) { const [map, cmap] = await findRows(); while (outbox.length) { await runOp(outbox[0], map, cmap); outbox.shift(); saveState(); } }
    await pull(force);
    lastSync = Date.now(); LS.set("lastSync", lastSync); syncLabel();
  } catch (e) {
    setSync(e.code === "auth" ? "Tap here to sync" : "Sync failed: " + (e.status === 403 ? "no access to the Drive file" : e.message || "offline"), true);
  } finally { syncing = false; render(); }
}
function queue(op) {
  if (op.t === "edit" && outbox.some(o => o.id === op.id && (o.t === "add" || o.t === "edit"))) { saveState(); return; }
  outbox.push(op); saveState();
}

// ---------- navigation ----------
const VIEWS = ["home", "add", "expenses", "settings"];
function route() {
  let v = location.hash.slice(1); if (!VIEWS.includes(v)) v = "home";
  if (v === "add" && !editing && !$("v-add").classList.contains("on")) resetForm();
  VIEWS.forEach(x => $("v-" + x).classList.toggle("on", x === v));
  document.querySelectorAll("#tabs a").forEach(a => a.classList.toggle("on", a.dataset.v === v));
  $("mPrev").style.visibility = $("mNext").style.visibility = (v === "home" || v === "expenses") ? "" : "hidden";
  $("mName").textContent = v === "settings" ? "Settings" : v === "add" ? (editing ? "Edit expense" : "Add expense") : mLabel(month);
  scrollTo(0, 0);
}
addEventListener("hashchange", route);
document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) { location.hash = g.dataset.go; } });
$("mPrev").onclick = () => { month = addM(month, -1); render(); route(); };
$("mNext").onclick = () => { month = addM(month, 1); render(); route(); };
$("sync").parentElement.onclick = () => { if (!LS.get("client", "")) { location.hash = "settings"; return; } if (!hasToken()) signIn(); else sync(true); };

// ---------- render ----------
function monthLines() { return allLines().filter(e => monthOf(e) === month); }
function renderCash() {
  const first = month + "-01", lastDay = month + "-" + pad(new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate());
  const t = today(), to = t < lastDay && t >= first ? t : lastDay;
  const p = pettyPeriod(first, to), any = cash.some(c => c.type === "Opening");
  const el = $("cashLeft");
  if (!any) { el.textContent = "Not set"; el.classList.remove("neg"); $("cashRows").innerHTML = '<p class="small">Add your opening petty cash amount. Every expense paid with petty cash is then taken off it, and each top-up is added.</p><button class="btn pri cash-set" type="button" id="setOpen">Set opening petty cash</button>'; $("cashList").innerHTML = ""; return; }
  if (p.end == null) { el.textContent = "Starts later"; $("cashRows").innerHTML = '<p class="small">Your opening balance is dated after this month.</p>'; $("cashList").innerHTML = ""; return; }
  el.textContent = "₭" + fmt(p.end, "LAK"); el.classList.toggle("neg", p.end < 0);
  $("cashRows").innerHTML = [[p.startLabel, p.start == null ? "–" : "₭" + fmt(p.start, "LAK")], ["+ Top-ups this month", "₭" + fmt(p.topTotal, "LAK")], ["− Paid from petty cash", "₭" + fmt(p.spentTotal, "LAK")], [to === t ? "= Left today" : "= Left at month end", "₭" + fmt(p.end, "LAK")]].map(([a, b]) => `<div class="cl"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("") + (p.end < 0 ? '<p class="msg err">Petty cash is overspent. Add a top-up.</p>' : "");
  const items = cash.filter(c => c.date >= first && c.date <= lastDay).sort((a, b) => a.date.localeCompare(b.date));
  $("cashList").innerHTML = items.map(c => { const d = parseDate(c.date), w = outbox.some(o => o.id === c.id); return `<div class="ci" data-cid="${esc(c.id)}"><span>${d ? d.d + " " + MN[d.m - 1] : ""} · ${esc(c.type === "Opening" ? "Opening balance" : "Top-up")}${c.cur !== "LAK" ? " · " + esc(SYM[c.cur] + fmt(c.amt, c.cur)) + " @" + esc(c.rate || "") : ""}${c.note ? " · " + esc(c.note) : ""}${w ? ' <span class="tag wait">waiting</span>' : ""}</span><span><b>₭${esc(fmt(cashLAK(c), "LAK"))}</b> <button type="button" data-ce="1" aria-label="Edit">✎</button></span></div>`; }).join("");
}
function renderHome() {
  renderCash();
  const ls = monthLines().filter(spend);
  const by = {}; ls.forEach(e => { by[e.cur] = (by[e.cur] || 0) + e.amt; });
  const curs = CURS.filter(c => by[c]);
  $("totals").innerHTML = curs.length ? curs.map((c, i) => `<div class="tot${i ? " sm" : ""}"><b>${esc(SYM[c] + fmt(by[c], c))}</b><span>${esc(c)}</span></div>`).join("") : `<div class="tot"><b>${SYM.LAK}0</b><span>LAK</span></div>`;
  const lak = ls.reduce((a, e) => a + toCur(e, "LAK"), 0);
  if (budget) {
    const p = Math.min(100, lak / budget * 100), left = budget - lak;
    $("budget").innerHTML = `<div class="bud"><div class="tr"><i class="${left < 0 ? "over" : ""}" style="width:${p.toFixed(1)}%"></i></div><p>${left >= 0 ? esc(fmt(left, "LAK")) + " LAK left of " : esc(fmt(-left, "LAK")) + " LAK over the "}${esc(fmt(budget, "LAK"))} LAK budget</p></div>`;
  } else $("budget").innerHTML = `<div class="bud"><p>${curs.length > 1 ? "All currencies ≈ " + esc(fmt(lak, "LAK")) + " LAK · " : ""}<a href="#settings" style="color:var(--lime)">Set a monthly budget</a></p></div>`;
  const cb = {}; ls.forEach(e => { cb[e.cat] = (cb[e.cat] || 0) + toCur(e, "LAK"); });
  const cs = Object.entries(cb).sort((a, b) => b[1] - a[1]); const max = cs[0] ? cs[0][1] : 1;
  $("homeCats").innerHTML = cs.length ? cs.map(([c, v]) => `<div class="cr"><span>${esc(c)}</span><b>${esc(fmt(v, "LAK"))} ₭</b><span class="tr"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span></div>`).join("") + `<p class="small">Converted to LAK at 1 THB = ${esc(rates.lak)} LAK.</p>` : '<p class="small">No expenses this month yet.</p>';
  const rec = monthLines().sort((a, b) => b.date.localeCompare(a.date) || String(b.added).localeCompare(String(a.added))).slice(0, 5);
  $("recent").innerHTML = rec.length ? rec.map(itemHtml).join("") : '<p class="small">Nothing yet. Tap “+ Add expense”.</p>';
  $("needSetup").hidden = LS.get("signedIn", false);
}
function itemHtml(e) {
  const mine = e.src === "me", wait = mine && outbox.some(o => o.id === e.id);
  const d = parseDate(e.date);
  return `<div class="it" data-id="${esc(e.id)}"><span class="d">${esc(e.desc)}</span><span class="a">${esc(SYM[e.cur] + fmt(e.amt, e.cur))}</span>
  <span class="m">${e.cat === RET ? '<span class="tag warn">not spending</span>' : `<span class="tag">${esc(e.cat)}</span>`}${d ? `<span>${d.d} ${MN[d.m - 1]}</span>` : ""}${e.ref ? `<span>Ref ${esc(e.ref)}</span>` : ""}<span>${esc(e.ent)}</span>${e.src === "me" && e.paid && e.paid !== "Petty cash" ? `<span class="tag">${esc(e.paid)}</span>` : ""}${e.remark ? `<span>${esc(e.remark)}</span>` : ""}${!mine ? "<span>Maiphaeng's sheet</span>" : (e.rcpts.length || (e.files || []).length) ? "" : '<span class="tag warn">no receipt</span>'}${wait ? '<span class="tag wait">waiting to sync</span>' : ""}</span>
  ${mine ? `<span class="acts">${e.rcpts.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener" title="Open receipt">📎${e.rcpts.length > 1 ? i + 1 : ""}</a>`).join("")}${(e.files || []).length ? `<button type="button" data-a="local" title="Receipts on this device">🖼${e.files.length}</button>` : ""}<button type="button" data-a="edit" aria-label="Edit">✎</button><button type="button" class="del" data-a="del" aria-label="Delete">×</button></span>` : ""}</div>`;
}
function filteredList() {
  const q = $("q").value.trim().toLowerCase(), c = $("fCat").value, en = $("fEnt").value;
  return monthLines().filter(e => (!c || e.cat === c) && (!en || e.ent === en) && (!q || (e.desc + " " + e.ref + " " + e.remark).toLowerCase().includes(q)));
}
function renderList() {
  const fc = $("fCat"), cv = fc.value, names = [...new Set(cats.map(c => c.name).concat(allLines().map(e => e.cat)))];
  fc.innerHTML = '<option value="">All categories</option>' + names.map(n => `<option>${esc(n)}</option>`).join(""); fc.value = names.includes(cv) ? cv : "";
  const ls = filteredList().sort((a, b) => b.date.localeCompare(a.date) || String(b.added).localeCompare(String(a.added)));
  if (!ls.length) { $("list").innerHTML = `<div class="empty">No expenses in ${esc(mLabel(month))}${$("q").value || fc.value || $("fEnt").value ? " for this filter" : ""}.</div>`; return; }
  const groups = []; for (const e of ls) { const g = groups[groups.length - 1]; if (g && g.k === e.date) g.items.push(e); else groups.push({k: e.date, items: [e]}); }
  $("list").innerHTML = groups.map(g => {
    const d = parseDate(g.k), tot = {}; g.items.filter(spend).forEach(e => { tot[e.cur] = (tot[e.cur] || 0) + e.amt; });
    return `<div class="day"><span>${d ? d.d + " " + MN[d.m - 1] + " " + d.y : esc(g.k)}</span><span>${Object.entries(tot).map(([c, v]) => esc(SYM[c] + fmt(v, c))).join(" · ")}</span></div>` + g.items.map(itemHtml).join("");
  }).join("");
}
function renderSettings() {
  const em = LS.get("email", ""), si = LS.get("signedIn", false);
  $("acct").textContent = si ? (hasToken() ? "Signed in as " + (em || "your Google account") + ". Expenses save to your Drive." : "Signed in as " + (em || "your Google account") + ". Tap Sync now to reconnect.") : LS.get("client", "") ? "Not signed in. Your expenses stay on this device until you sign in." : "Add your Google Client ID below first, then sign in.";
  $("signIn").hidden = si && hasToken(); $("signOut").hidden = !si;
  $("sClient").value = LS.get("client", "");
  $("sUsd").value = rates.usd; $("sLak").value = rates.lak; $("sBudget").value = budget || "";
  $("sKey").value = LS.get("gkey", ""); $("sModel").value = LS.get("gmodel", "");
  $("sHist").checked = showHist();
  $("catEdit").innerHTML = cats.map((c, i) => `<div class="ce" data-i="${i}"><input value="${esc(c.name)}" aria-label="Category name" data-k="name"><input value="${esc(c.keys)}" placeholder="Keywords" aria-label="Keywords" data-k="keys"><button type="button" data-rm="${i}" aria-label="Remove ${esc(c.name)}">×</button></div>`).join("");
  $("links").innerHTML = [["Expense Log tab", `https://docs.google.com/spreadsheets/d/${DEF.log}/edit`], ["Receipts folder", `https://drive.google.com/drive/folders/${DEF.receipts}`], ["Expenses Reports folder", `https://drive.google.com/drive/folders/${DEF.reports}`], ["Maiphaeng's Petty cash tracking 2026", `https://docs.google.com/spreadsheets/d/${DEF.src}/edit`]].map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join("");
  $("ver").textContent = "Version " + VERSION;
}
function render() { renderHome(); renderList(); syncLabel(); if ($("v-settings").classList.contains("on")) renderSettings(); }

// ---------- list actions ----------
function listClick(ev) {
  const b = ev.target.closest("button[data-a]"); if (!b) return;
  const id = b.closest(".it").dataset.id, e = exps.find(x => x.id === id); if (!e) return;
  if (b.dataset.a === "edit") { startEdit(e); }
  else if (b.dataset.a === "local") showLocal(e);
  else if (b.dataset.a === "del") {
    if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Delete?"; setTimeout(() => { b.classList.remove("armed"); b.textContent = "×"; }, 4000); return; }
    removeExp(e);
  }
}
$("list").addEventListener("click", listClick); $("recent").addEventListener("click", listClick);
function removeExp(e) {
  const pendingAdd = outbox.some(o => o.id === e.id && o.t === "add");
  outbox = outbox.filter(o => o.id !== e.id);
  if (!pendingAdd) outbox.push({t: "del", id: e.id});
  (e.files || []).forEach(f => idb.del(f).catch(() => {}));
  exps = exps.filter(x => x !== e); saveState(); render(); toast("Expense deleted" + (e.rcpts.length ? ". Its receipt stays in Drive." : ".")); sync();
}
async function showLocal(e) {
  const urls = []; for (const f of e.files || []) { const b = await idb.get(f); if (b) urls.push(b.type === "application/pdf" ? null : URL.createObjectURL(b)); }
  $("vBody").innerHTML = urls.map(u => u ? `<img src="${u}" alt="Receipt">` : '<p class="small">PDF receipt (opens after it uploads to Drive)</p>').join("<br>") || "<p>No receipts.</p>";
  $("viewer").showModal();
}
$("vClose").onclick = () => $("viewer").close();

// ---------- add / edit form ----------
let editing = null, draft = [], catPicked = false, selCat = "", selEnt = LS.get("dEnt", "LTA"), selPay = "Petty cash";
function chips() {
  $("catChips").innerHTML = cats.map(c => `<button type="button" class="chip${c.name === selCat ? " on" : ""}" data-c="${esc(c.name)}">${esc(c.name)}</button>`).join("");
  $("payChips").innerHTML = PAY.map(n => `<button type="button" class="chip${n === selPay ? " on" : ""}" data-p="${n}">${n}</button>`).join("");
  $("entChips").innerHTML = ENTS.map(n => `<button type="button" class="chip${n === selEnt ? " on" : ""}" data-e="${n}">${n}</button>`).join("");
  const c = $("iCur").value; $("quick").innerHTML = QUICK[c].map(v => `<button type="button" class="chip" data-q="${v}">+${esc(SYM[c] + v.toLocaleString("en-US"))}</button>`).join("");
  $("readBtn").hidden = !(LS.get("gkey", "") && draft.some(d => d.blob.type.startsWith("image/")));
  $("thumbs").innerHTML = (editing ? editing.rcpts.map((u, i) => `<a class="th" href="${esc(u)}" target="_blank" rel="noopener">📎 In Drive ${i + 1}</a>`).join("") : "") + draft.map((d, i) => `<div class="th">${d.url ? `<img src="${d.url}" alt="Receipt">` : "PDF"}<button type="button" data-rmf="${i}" aria-label="Remove">×</button></div>`).join("");
  thb();
}
function thb() { const a = num($("iAmt").value), c = $("iCur").value, r = num($("iRate").value); $("thbOut").textContent = a ? "฿" + fmt(toTHB(a, c, r), "THB") + " · ₭" + fmt(toTHB(a, c, r) * rates.lak, "LAK") : "–"; }
function resetForm() {
  editing = null; draft.forEach(d => d.url && URL.revokeObjectURL(d.url)); draft = []; catPicked = false; selCat = "";
  $("frm").reset(); $("iDate").value = today(); $("iCur").value = LS.get("dCur", "LAK"); selEnt = LS.get("dEnt", "LTA"); selPay = "Petty cash";
  $("fTitle").textContent = "Add expense"; $("fSave").textContent = "Add expense"; $("fmsg").textContent = ""; $("fx").open = false; chips();
}
function startEdit(e) {
  resetForm(); editing = e; catPicked = true; selCat = e.cat; selEnt = e.ent; selPay = e.paid || "Petty cash";
  $("iAmt").value = e.amt; $("iCur").value = e.cur; $("iDesc").value = e.desc; $("iDate").value = e.date; $("iRef").value = e.ref; $("iRem").value = e.remark; $("iRate").value = e.rate || ""; $("fx").open = !!e.rate;
  if (!cats.some(c => c.name === e.cat)) cats.push({name: e.cat, keys: ""});
  $("fTitle").textContent = "Edit expense"; $("fSave").textContent = "Save changes"; chips();
  location.hash = "add"; route();
}
$("catChips").onclick = ev => { const b = ev.target.closest("[data-c]"); if (!b) return; selCat = b.dataset.c; catPicked = true; chips(); };
$("payChips").onclick = ev => { const b = ev.target.closest("[data-p]"); if (!b) return; selPay = b.dataset.p; chips(); };
$("entChips").onclick = ev => { const b = ev.target.closest("[data-e]"); if (!b) return; selEnt = b.dataset.e; chips(); };
$("quick").onclick = ev => { const b = ev.target.closest("[data-q]"); if (!b) return; $("iAmt").value = Math.round((num($("iAmt").value) + num(b.dataset.q)) * 100) / 100; thb(); };
$("iCur").onchange = chips; $("iAmt").oninput = thb; $("iRate").oninput = thb;
$("iDesc").oninput = () => { if (catPicked) return; const g = keyCat($("iDesc").value); if (g && g !== selCat) { selCat = g; chips(); } };
$("thumbs").onclick = ev => { const b = ev.target.closest("[data-rmf]"); if (!b) return; const d = draft.splice(+b.dataset.rmf, 1)[0]; if (d && d.url) URL.revokeObjectURL(d.url); chips(); };
$("fCancel").onclick = () => { resetForm(); history.length > 1 ? history.back() : (location.hash = "home"); };

async function shrink(file) {
  if (!file.type.startsWith("image/") || file.size < 700000) return file;
  try {
    const img = await createImageBitmap(file); const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), "image/jpeg", .82));
  } catch { return file; }
}
async function addFiles(list) {
  for (const f of list) {
    if (draft.length + (editing ? editing.rcpts.length : 0) >= 8) { toast("Up to 8 receipts per expense."); break; }
    const b = await shrink(f); draft.push({blob: b, url: b.type.startsWith("image/") ? URL.createObjectURL(b) : ""});
  }
  chips();
}
$("iCam").onchange = e => { addFiles([...e.target.files]); e.target.value = ""; };
$("iUp").onchange = e => { addFiles([...e.target.files]); e.target.value = ""; };

$("frm").onsubmit = async ev => {
  ev.preventDefault();
  const amt = num($("iAmt").value), desc = $("iDesc").value.trim(), date = $("iDate").value;
  if (!amt || !desc || !date) { $("fmsg").className = "msg err"; $("fmsg").textContent = "Add the amount, a description and the date."; return; }
  const e = editing || {id: uid(), rcpts: [], files: [], src: "me", added: new Date().toLocaleString("en-GB")};
  Object.assign(e, {amt, desc, date, cur: $("iCur").value, cat: selCat || keyCat(desc) || "Other", ent: selEnt, ref: $("iRef").value.trim(), remark: $("iRem").value.trim(), rate: num($("iRate").value), paid: selPay});
  for (const d of draft) { const fid = uid(); try { await idb.put(fid, d.blob); e.files = (e.files || []).concat(fid); } catch { toast("Couldn't keep a receipt on this device."); } }
  if (!editing) { exps.push(e); queue({t: "add", id: e.id}); } else queue({t: "edit", id: e.id});
  LS.set("dCur", e.cur); LS.set("dEnt", e.ent);
  const wasEdit = !!editing; month = e.date.slice(0, 7);
  resetForm(); render();
  toast(wasEdit ? "Changes saved" : "Expense added" + (hasToken() ? "" : " on this device. It syncs when you're signed in."));
  if (wasEdit) location.hash = "expenses"; else { $("fmsg").className = "msg"; $("fmsg").textContent = "Saved. Add another, or go to Home."; }
  sync();
};

// ---------- receipt reading (Google AI) ----------
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
async function gemini(parts) {
  const key = LS.get("gkey", ""), models = [LS.get("gmodel", "") || "gemini-flash-latest", "gemini-2.5-flash"];
  let last;
  for (const m of [...new Set(models)]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${enc(m)}:generateContent`, {method: "POST", headers: {"Content-Type": "application/json", "x-goog-api-key": key}, body: JSON.stringify({contents: [{parts}], generationConfig: {responseMimeType: "application/json", temperature: 0}})});
    if (r.ok) { const j = await r.json(); return (j.candidates && j.candidates[0] && j.candidates[0].content.parts.map(p => p.text || "").join("")) || ""; }
    let msg = ""; try { msg = (await r.json()).error.message; } catch {} last = {status: r.status, message: msg};
    if (r.status !== 404) break;
  }
  throw last;
}
$("readBtn").onclick = async () => {
  const img = draft.find(d => d.blob.type.startsWith("image/")); if (!img) return;
  const b = $("readBtn"); b.disabled = true; b.textContent = "Reading…";
  try {
    const prompt = `Read this receipt or payment slip from Laos or Thailand. Reply with JSON only: {"amount": number (the total paid), "currency": "LAK" | "THB" | "USD", "date": "YYYY-MM-DD", "description": short English description of what was bought, "ref_no": receipt, bill or slip number or the last 4 digits of the transaction reference, "category": one of ${JSON.stringify(cats.map(c => c.name))}}. Use null for anything you can't read. ₭ or Kip means LAK, ฿ or Baht means THB.`;
    const txt = await gemini([{inline_data: {mime_type: img.blob.type, data: await b64(img.blob)}}, {text: prompt}]);
    const j = JSON.parse(txt.replace(/^```(json)?|```$/g, "").trim());
    if (j.amount) $("iAmt").value = j.amount;
    if (CURS.includes(j.currency)) $("iCur").value = j.currency;
    if (j.date && /^\d{4}-\d{2}-\d{2}$/.test(j.date)) $("iDate").value = j.date;
    if (j.description && !$("iDesc").value) $("iDesc").value = j.description;
    if (j.ref_no && !$("iRef").value) $("iRef").value = j.ref_no;
    if (j.category && cats.some(c => c.name === j.category)) { selCat = j.category; catPicked = true; }
    chips(); $("fmsg").className = "msg"; $("fmsg").textContent = "Filled in from the receipt. Check it before saving.";
  } catch (e) {
    $("fmsg").className = "msg err"; $("fmsg").textContent = e && e.status === 429 ? "Google AI's free daily limit is used up. Try again later or type it in." : e && (e.status === 400 || e.status === 403) ? "The Google AI key isn't working. Check it in Settings." : "Couldn't read the receipt" + (navigator.onLine ? "." : ": you're offline.");
  } finally { b.disabled = false; b.textContent = "✨ Read receipt"; }
};

// ---------- petty cash ----------
let cEdit = null, cType = "Top-up";
function cashForm(c, type) {
  cEdit = c || null; cType = c ? c.type : type || "Top-up";
  $("cashFrm").reset(); $("cMsgD").textContent = "";
  $("cTitle").textContent = c ? "Edit petty cash" : cType === "Opening" ? "Opening petty cash" : "Add petty cash";
  $("cAmt").value = c ? c.amt : ""; $("cCur").value = c ? c.cur : "LAK"; $("cRate").value = c && c.rate ? c.rate : "";
  $("cDate").value = c ? c.date : cType === "Opening" ? month + "-01" : today(); $("cNote").value = c ? c.note : "";
  $("cDel").hidden = !c; $("cDel").textContent = "Delete"; $("cDel").classList.remove("armed"); cashUi(); $("cashDlg").showModal();
}
function cashUi() {
  document.querySelectorAll("#cType .chip").forEach(b => b.classList.toggle("on", b.dataset.t === cType));
  $("cHint").textContent = cType === "Opening" ? "The cash in the box on this date. The balance starts again from here; expenses and top-ups before it no longer count." : "Money put into the petty cash box.";
  const cur = $("cCur").value; $("cRateL").hidden = cur === "LAK";
  const def = cur === "THB" ? rates.lak : rates.usd * rates.lak; $("cRate").placeholder = "Settings rate: " + def;
  const a = num($("cAmt").value); $("cLak").textContent = a && cur !== "LAK" ? "= ₭" + fmt(a * (num($("cRate").value) || def), "LAK") : "";
}
$("cType").onclick = ev => { const b = ev.target.closest("[data-t]"); if (!b) return; cType = b.dataset.t; cashUi(); };
["cCur", "cAmt", "cRate"].forEach(id => $(id).addEventListener("input", cashUi));
$("cClose").onclick = () => $("cashDlg").close();
$("addCash").onclick = () => cashForm(null, cash.some(c => c.type === "Opening") ? "Top-up" : "Opening");
$("cashCard").addEventListener("click", ev => {
  if (ev.target.closest("#setOpen")) return cashForm(null, "Opening");
  const b = ev.target.closest("[data-ce]"); if (!b) return; const c = cash.find(x => x.id === b.closest(".ci").dataset.cid); if (c) cashForm(c);
});
$("cashFrm").onsubmit = ev => {
  ev.preventDefault(); const amt = num($("cAmt").value), date = $("cDate").value;
  if (!amt && cType !== "Opening" || !date) { $("cMsgD").className = "msg err"; $("cMsgD").textContent = "Add the amount and the date."; return; }
  const c = cEdit || {id: uid(), added: new Date().toLocaleString("en-GB")};
  Object.assign(c, {type: cType, amt, cur: $("cCur").value, rate: $("cCur").value === "LAK" ? 0 : num($("cRate").value), date, note: $("cNote").value.trim()});
  if (!c.rate && c.cur !== "LAK") c.rate = c.cur === "THB" ? rates.lak : rates.usd * rates.lak;
  if (!cEdit) cash.push(c);
  queue({t: cEdit ? "edit" : "add", id: c.id, k: "cash"}); $("cashDlg").close(); render();
  toast((cType === "Opening" ? "Opening balance" : "Top-up") + " saved" + (hasToken() ? "" : " on this device")); sync();
};
$("cDel").onclick = () => {
  const b = $("cDel"); if (!cEdit) return;
  if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Tap again to delete"; return; }
  const pend = outbox.some(o => o.id === cEdit.id && o.t === "add"); outbox = outbox.filter(o => o.id !== cEdit.id);
  if (!pend) outbox.push({t: "del", id: cEdit.id, k: "cash"});
  cash = cash.filter(x => x !== cEdit); saveState(); $("cashDlg").close(); render(); toast("Deleted"); sync();
};

// ---------- settings ----------
$("signIn").onclick = signIn; $("signOut").onclick = signOut;
$("syncNow").onclick = () => { if (!hasToken()) signIn(); else sync(true); };
$("saveClient").onclick = () => { const v = $("sClient").value.trim(); if (v && !/\.apps\.googleusercontent\.com$/.test(v)) { toast("That doesn't look like a Client ID."); return; } LS.set("client", v); tokenClient = null; initAuth(); renderSettings(); syncLabel(); toast("Client ID saved. Now tap Sign in with Google."); };
const needSignIn = el => { el.className = "msg err"; el.textContent = "Sign in with Google first (tap Sync now if you were signed in)."; };
$("saveBudget").onclick = async () => { const v = num($("sBudget").value), m = $("bMsg"); if (!hasToken()) return needSignIn(m); try { await putV(DEF.log, "Setup!A7:C7", [["Monthly petty cash budget (LAK)", "", v || ""]]); budget = v; LS.set("budget", v); m.className = "msg"; m.textContent = "Budget saved to the Setup tab."; render(); } catch (e) { m.className = "msg err"; m.textContent = "Couldn't save: " + (e.message || "error"); } };
$("saveRates").onclick = async () => { const u = num($("sUsd").value), k = num($("sLak").value), m = $("rMsg"); if (!u || !k) { m.className = "msg err"; m.textContent = "Enter both rates."; return; } if (!hasToken()) return needSignIn(m); try { await putV(DEF.log, "Setup!C4:C5", [[u], [k]]); rates = {usd: u, lak: k}; LS.set("rates", rates); m.className = "msg"; m.textContent = "Rates saved."; render(); } catch (e) { m.className = "msg err"; m.textContent = "Couldn't save: " + (e.message || "error"); } };
function readCatEdits() { document.querySelectorAll("#catEdit .ce").forEach(r => { const c = cats[+r.dataset.i]; if (!c) return; r.querySelectorAll("input").forEach(i => { c[i.dataset.k] = i.value.trim(); }); }); }
$("catEdit").onclick = ev => { const b = ev.target.closest("[data-rm]"); if (!b) return; readCatEdits(); cats.splice(+b.dataset.rm, 1); renderSettings(); $("cMsg").textContent = "Tap Save categories to keep this change."; };
$("addCat").onclick = () => { const n = $("newCat").value.trim(); if (!n) return; readCatEdits(); if (cats.some(c => c.name.toLowerCase() === n.toLowerCase())) { toast("That category already exists."); return; } cats.push({name: n, keys: $("newKeys").value.trim()}); $("newCat").value = $("newKeys").value = ""; renderSettings(); $("cMsg").textContent = "Tap Save categories to keep this change."; };
$("saveCats").onclick = async () => {
  readCatEdits(); const m = $("cMsg"); const old = LS.get("cats", DEFAULT_CATS);
  cats = cats.filter(c => c.name); if (!hasToken()) return needSignIn(m);
  try {
    const rows = cats.map(c => [c.name, c.keys || ""]); while (rows.length < 199) rows.push(["", ""]);
    await putV(DEF.log, CATR + "!A2:B200", rows);
    // Renamed categories also update saved expenses (same position, new name).
    const ren = {}; old.forEach((c, i) => { const n = cats[i]; if (n && c.name !== n.name && !cats.some(x => x.name === c.name)) ren[c.name] = n.name; });
    let changed = 0; exps.forEach(e => { if (ren[e.cat]) { e.cat = ren[e.cat]; queue({t: "edit", id: e.id}); changed++; } });
    LS.set("cats", cats); m.className = "msg"; m.textContent = "Categories saved" + (changed ? ", " + changed + " expenses updated." : "."); render(); if (changed) sync();
  } catch (e) { m.className = "msg err"; m.textContent = "Couldn't save: " + (e.message || "error"); }
};
$("saveKey").onclick = async () => {
  LS.set("gkey", $("sKey").value.trim()); LS.set("gmodel", $("sModel").value.trim()); const m = $("kMsg");
  if (!LS.get("gkey", "")) { m.className = "msg"; m.textContent = "Key removed."; return; }
  m.className = "msg"; m.textContent = "Testing…";
  try { await gemini([{text: 'Reply with the JSON {"ok": true}'}]); m.textContent = "✓ Key works"; } catch (e) { m.className = "msg err"; m.textContent = e && e.status === 429 ? "Key works, but today's free limit is used up." : "The key didn't work" + (e && e.message ? ": " + e.message : "."); }
};
$("sHist").onchange = () => { LS.set("showHist", $("sHist").checked); render(); if ($("sHist").checked && !hist.at) sync(true); };
$("backup").onclick = () => download(new Blob([JSON.stringify({app: "sg-expenses", version: VERSION, at: new Date().toISOString(), exps, cash, cats, rates, budget}, null, 1)], {type: "application/json"}), "SG Expenses backup " + today() + ".json");
$("restore").onchange = async ev => {
  const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
  try {
    const j = JSON.parse(await f.text()); if (!Array.isArray(j.exps)) throw 0;
    let n = 0; for (const e of j.exps) { if (!e.id || exps.some(x => x.id === e.id)) continue; e.files = []; e.src = "me"; e.rcpts = e.rcpts || []; exps.push(e); queue({t: "add", id: e.id}); n++; }
    saveState(); render(); toast(n ? n + " expenses restored. They sync to Drive next." : "Nothing new in that backup."); sync();
  } catch { toast("That file isn't an expense backup."); }
};

// ---------- reports ----------
$("expBtn").onclick = () => { $("exportBox").hidden = !$("exportBox").hidden; renderSaved(); if (!$("rFrom").value) setRange("this"); };
function setRange(r) {
  const t = today(), y = t.slice(0, 4);
  const [a, b] = r === "this" ? [month + "-01", month + "-31"] : r === "last" ? [addM(month, -1) + "-01", addM(month, -1) + "-31"] : [y + "-01-01", y + "-12-31"];
  $("rFrom").value = a;
  const last = new Date(+b.slice(0, 4), +b.slice(5, 7), 0).getDate(); $("rTo").value = b.slice(0, 8) + pad(last);
  document.querySelectorAll("#rangeChips .chip").forEach(c => c.classList.toggle("on", c.dataset.r === r));
}
$("rangeChips").onclick = ev => { const b = ev.target.closest("[data-r]"); if (b) setRange(b.dataset.r); };
function reportData() {
  const from = $("rFrom").value || "0000", to = $("rTo").value || "9999", rc = $("rCur").value;
  const ls = allLines().filter(e => e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date));
  const sp = ls.filter(spend);
  const perCur = CURS.map(c => [c, sp.filter(e => e.cur === c).reduce((a, e) => a + e.amt, 0)]).filter(x => x[1]);
  const total = sp.reduce((a, e) => a + toCur(e, rc), 0);
  const by = {}; sp.forEach(e => { by[e.cat] = (by[e.cat] || 0) + toCur(e, rc); });
  const catRows = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, v]) => [c, sp.filter(e => e.cat === c).length, Math.round(v), total ? Math.round(v / total * 1000) / 10 : 0]);
  const months = [...new Set(sp.map(monthOf))].sort();
  const monRows = months.map(k => [mLabel(k), Math.round(((showHist() && hist.topups[k] || 0) + cash.filter(c => c.type === "Top-up" && c.date.slice(0, 7) === k).reduce((a, c) => a + cashLAK(c), 0)) * (rc === "THB" ? 1 / rates.lak : 1)), Math.round(sp.filter(e => monthOf(e) === k).reduce((a, e) => a + toCur(e, rc), 0)), sp.filter(e => monthOf(e) === k).length]);
  const lines = ls.map(e => [e.date, e.desc, e.ref, e.cat, e.ent, e.amt, e.cur, Math.round(toCur(e, rc)), (e.rcpts || []).join(" "), e.remark, e.src === "mai" ? "Maiphaeng's sheet" : "Expense Log", e.src === "mai" ? "Petty cash" : e.paid || "Petty cash"]);
  const title = "Expenses report " + (from.slice(0, 7) === to.slice(0, 7) ? mLabel(from.slice(0, 7)) : from + " to " + to);
  return {rc, from, to, title, perCur, total, catRows, monRows, lines, n: sp.length, petty: pettyPeriod(from, to)};
}
const loadJs = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`) && (src.includes("xlsx") ? window.XLSX : window.jspdf)) return ok(); const t = document.createElement("script"); t.src = src; t.onload = ok; t.onerror = () => no(new Error("load")); document.head.appendChild(t); });
async function download(blob, name) {
  const file = new File([blob], name, {type: blob.type});
  if (navigator.canShare && /iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file], title: name}); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
$("dlXlsx").onclick = async () => {
  const m = $("dlMsg"); m.textContent = "Preparing Excel…";
  try { await loadJs("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"); } catch { m.textContent = "Couldn't load the Excel tool. Connect to the internet once and try again."; return; }
  const d = reportData(), wb = XLSX.utils.book_new();
  const add = (n, rows, w) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = w.map(x => ({wch: x})); XLSX.utils.book_append_sheet(wb, ws, n); };
  add("Summary", [[d.title], [`${d.from} to ${d.to} · ${d.n} expenses`], [], ["Currency", "Spent (own currency)"], ...d.perCur.map(([c, v]) => [c, v]), [], ["All currencies in " + d.rc, Math.round(d.total)], [`Rates: 1 THB = ${rates.lak} LAK, 1 USD = ${rates.usd} THB`], [], ["Category", "Lines", "Amount " + d.rc, "% of total"], ...d.catRows], [32, 18, 16, 10]);
  const pt = d.petty, pv = v => v == null ? "" : Math.round(v);
  add("Petty cash", [["Petty cash (LAK)", ""], [pt.startLabel, pv(pt.start)], ["+ Top-ups", pv(pt.topTotal)], ["− Paid from petty cash", pv(pt.spentTotal)], ["= Balance at " + d.to, pv(pt.end)], [], ["Date", "Type", "Amount", "Currency", "LAK per unit", "Amount LAK", "Note"], ...pt.tops.map(c => [c.date, c.type, c.amt, c.cur, c.rate || "", Math.round(cashLAK(c)), c.note])], [26, 14, 12, 9, 12, 14, 30]);
  add("By month", [["Month", "Top-ups " + d.rc, "Spent " + d.rc, "Lines"], ...d.monRows], [14, 16, 16, 8]);
  add("Expenses", [["Date", "Description", "Ref No", "Category", "Entity", "Amount", "Currency", "Amount " + d.rc, "Receipts", "Remark", "Source", "Paid with"], ...d.lines], [11, 40, 10, 24, 9, 13, 8, 14, 45, 36, 18, 14]);
  await deliver(new Blob([XLSX.write(wb, {bookType: "xlsx", type: "array"})], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}), d.title + ".xlsx", d);
};
$("dlPdf").onclick = async () => {
  const m = $("dlMsg"); m.textContent = "Preparing PDF…";
  try { await loadJs("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"); await loadJs("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"); } catch { m.textContent = "Couldn't load the PDF tool. Connect to the internet once and try again."; return; }
  const d = reportData(), doc = new window.jspdf.jsPDF({orientation: "landscape", unit: "pt", format: "a4"});
  const n = v => typeof v === "number" ? v.toLocaleString("en-US") : v;
  const st = {headStyles: {fillColor: [0, 70, 60]}, styles: {fontSize: 8, cellPadding: 3}, margin: {left: 36, right: 36}};
  doc.setFontSize(18); doc.text(d.title, 36, 44); doc.setFontSize(9); doc.setTextColor(90);
  doc.text(`${d.from} to ${d.to} · ${d.n} expenses · Prepared ${new Date().toLocaleDateString("en-GB")} · Rates 1 THB = ${rates.lak} LAK, 1 USD = ${rates.usd} THB`, 36, 60); doc.setTextColor(0);
  doc.autoTable({...st, startY: 74, head: [["Currency", "Spent"]], body: d.perCur.map(([c, v]) => [c, n(Math.round(v * 100) / 100)]).concat([["All in " + d.rc, n(Math.round(d.total))]]), tableWidth: 220, columnStyles: {1: {halign: "right"}}});
  const pt = d.petty; if (pt.end != null) doc.autoTable({...st, startY: 74, margin: {left: 300, right: 36}, head: [["Petty cash (LAK)", ""]], body: [[pt.startLabel, pt.start == null ? "–" : n(Math.round(pt.start))], ["+ Top-ups", n(Math.round(pt.topTotal))], ["- Paid from petty cash", n(Math.round(pt.spentTotal))], ["= Balance at " + d.to, n(Math.round(pt.end))]], tableWidth: 260, columnStyles: {1: {halign: "right"}}});
  const y = doc.lastAutoTable.finalY + 16;
  doc.autoTable({...st, startY: y, head: [["Category", "Lines", "Amount " + d.rc, "%"]], body: d.catRows.map(r => r.map(n)), tableWidth: 380, columnStyles: {1: {halign: "right"}, 2: {halign: "right"}, 3: {halign: "right"}}});
  doc.autoTable({...st, startY: y, margin: {left: 440, right: 36}, head: [["Month", "Top-ups " + d.rc, "Spent " + d.rc, "Lines"]], body: d.monRows.map(r => r.map(n)), columnStyles: {1: {halign: "right"}, 2: {halign: "right"}, 3: {halign: "right"}}});
  doc.addPage(); doc.setFontSize(13); doc.text("Expenses (" + d.lines.length + ")", 36, 40);
  doc.autoTable({...st, startY: 50, head: [["Date", "Description", "Ref No", "Category", "Entity", "Amount", "Cur", d.rc, "Receipt", "Remark"]], body: d.lines.map(r => [r[0], r[1], r[2], r[3], r[4], n(r[5]), r[6], n(r[7]), r[8] ? "Yes" : "", r[9]]), styles: {fontSize: 7, cellPadding: 2}, columnStyles: {1: {cellWidth: 170}, 5: {halign: "right"}, 7: {halign: "right"}, 9: {cellWidth: 150}}});
  await deliver(doc.output("blob"), d.title + ".pdf", d);
};

// ---------- boot ----------
["q", "fCat", "fEnt"].forEach(id => $(id).addEventListener(id === "q" ? "input" : "change", renderList));
addEventListener("online", () => sync()); addEventListener("offline", syncLabel);
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
addEventListener("hashchange", () => { if (location.hash === "#settings") renderSettings(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
resetForm(); render(); route(); renderSettings();
const waitGis = setInterval(() => { if (window.google && google.accounts && google.accounts.oauth2) { clearInterval(waitGis); initAuth(); } }, 300);
setTimeout(() => clearInterval(waitGis), 20000);
})();
