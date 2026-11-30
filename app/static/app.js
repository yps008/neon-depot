"use strict";
const $ = (s) => document.querySelector(s);

/* ---------- Sprachen / Languages ---------- */
const I18N = {
  de: {
    loc: "de-DE", loading: "lädt …", live: "Live", connErr: "Verbindungsfehler", ticker: "Marktübersicht",
    uiLang: "Sprache der Oberfläche", edit: " Bearbeiten", editTitle: "Positionen und Laufband bearbeiten",
    kValue: "Depotwert", kDay: "Heute", kPnl: "Gesamt G/V", positions: "Positionen", cost: "Einstand", topToday: "Top heute",
    thName: "Wert", thPrice: "Kurs", thIntraday: "Intraday", thShares: "Stück", thValue: "Wert €", thPnl: "G/V", thWeight: "Anteil",
    emptyText: "Noch keine Positionen.", emptyBtn: "+ Erste Position anlegen",
    totalDepot: "Gesamtdepot", nPositions: "{n} Positionen", depotNote: "alle Positionen, heutiger Bestand", depot: "DEPOT",
    r1d: "1T", r5d: "5T", r1mo: "1M", r6mo: "6M", r1y: "1J", r5y: "5J",
    rn1d: "heute", rn5d: "5 Tage", rn1mo: "1 Monat", rn6mo: "6 Monate", rn1y: "1 Jahr", rn5y: "5 Jahre",
    noData: "Keine Kursdaten für {s}.", noDataRange: "Noch keine Daten in diesem Zeitraum.", costLine: "EINSTAND",
    alloc: "Aufteilung", byCurrency: "Nach Währung",
    cur: { EUR: "Euro", USD: "US-Dollar", CHF: "Schweizer Franken", GBP: "Britisches Pfund", JPY: "Yen", DKK: "Dänische Krone", SEK: "Schwedische Krone", NOK: "Norwegische Krone", CAD: "Kanadischer Dollar" },
    all: "Alle", allValues: "Alle Werte", newsEmpty: "News erscheinen, sobald Positionen angelegt sind.", newsNone: "Keine News gefunden.", newsErr: "News gerade nicht erreichbar.",
    ago: "vor {x}", min: "Min.", hr: "Std.", day: "T.",
    footer: "Nur Darstellung von Kursdaten, keine Anlageberatung · Kurse: Yahoo Finance (teils verzögert) · News: Google News, Yahoo",
    edTitle: "Positionen bearbeiten", close: "Schließen", searchPh: "Wert suchen: Name, Kürzel oder ISIN (z. B. Siemens, AAPL, US0378331005) …",
    edSym: "Kürzel", edBuy: "Einstand/Stk (€)", edNq: "News-Suchbegriff", phBuy: "0,00", phNq: "optional", remove: "Entfernen",
    edWatch: "Laufband (Yahoo-Kürzel, durch Komma getrennt)", notFound: "Nichts gefunden",
    edHint: "Einstand bitte in Euro je Stück, so wie er im Depotauszug steht. News-Suchbegriff ist optional, sonst wird der Name verwendet.",
    cancel: "Abbrechen", save: "Speichern", saveErr: "Speichern fehlgeschlagen: ",
    nice: { "SI=F": "SILBER" },
  },
  en: {
    loc: "en-US", loading: "loading …", live: "Live", connErr: "Connection error", ticker: "Market overview",
    uiLang: "Interface language", edit: " Edit", editTitle: "Edit holdings and ticker",
    kValue: "Portfolio value", kDay: "Today", kPnl: "Total P/L", positions: "Holdings", cost: "Cost basis", topToday: "Top today",
    thName: "Holding", thPrice: "Price", thIntraday: "Intraday", thShares: "Shares", thValue: "Value €", thPnl: "P/L", thWeight: "Weight",
    emptyText: "No holdings yet.", emptyBtn: "+ Add first holding",
    totalDepot: "Total portfolio", nPositions: "{n} holdings", depotNote: "all holdings, current shares", depot: "PORTFOLIO",
    r1d: "1D", r5d: "5D", r1mo: "1M", r6mo: "6M", r1y: "1Y", r5y: "5Y",
    rn1d: "today", rn5d: "5 days", rn1mo: "1 month", rn6mo: "6 months", rn1y: "1 year", rn5y: "5 years",
    noData: "No price data for {s}.", noDataRange: "No data for this period yet.", costLine: "COST BASIS",
    alloc: "Allocation", byCurrency: "By currency",
    cur: { EUR: "Euro", USD: "US dollar", CHF: "Swiss franc", GBP: "British pound", JPY: "Japanese yen", DKK: "Danish krone", SEK: "Swedish krona", NOK: "Norwegian krone", CAD: "Canadian dollar" },
    all: "All", allValues: "All holdings", newsEmpty: "News will appear once holdings are added.", newsNone: "No news found.", newsErr: "News currently unavailable.",
    ago: "{x} ago", min: "min", hr: "h", day: "d",
    footer: "Price data display only, not investment advice · Quotes: Yahoo Finance (partly delayed) · News: Google News, Yahoo",
    edTitle: "Edit holdings", close: "Close", searchPh: "Search: name, ticker or ISIN (e.g. Siemens, AAPL, US0378331005) …",
    edSym: "Ticker", edBuy: "Cost/share (€)", edNq: "News search term", phBuy: "0.00", phNq: "optional", remove: "Remove",
    edWatch: "Ticker tape (Yahoo symbols, comma separated)", notFound: "Nothing found",
    edHint: "Enter the cost basis in euros per share, as shown on your broker statement. The news search term is optional; the name is used otherwise.",
    cancel: "Cancel", save: "Save", saveErr: "Saving failed: ",
    nice: { "SI=F": "SILVER" },
  },
};
const pickLang = () => {
  const u = new URLSearchParams(location.search).get("lang");
  if (u && I18N[u]) { localStorage.setItem("uiLang", u); return u; }
  const s = localStorage.getItem("uiLang");
  if (s && I18N[s]) return s;
  return (navigator.language || "en").toLowerCase().startsWith("de") ? "de" : "en";
};
let UI = pickLang();
const T = () => I18N[UI];
const t = (k, vars) => String(T()[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars?.[v] ?? "");

/* ---------- Formate ---------- */
const NF = (d) => new Intl.NumberFormat(T().loc, { minimumFractionDigits: d, maximumFractionDigits: d });
const CF = (cur, d) => new Intl.NumberFormat(T().loc, { style: "currency", currency: cur, minimumFractionDigits: d, maximumFractionDigits: d });
const COLORS = ["#00f0ff", "#ff2bd6", "#39ff88", "#ffd23f", "#8a5cff", "#ff7a1a", "#00a2ff", "#ff3b6b", "#b6ff00", "#ff9ff3", "#5effe0", "#c58cff"];
const CUR_COL = { EUR: "#00f0ff", USD: "#39ff88", CHF: "#ff2bd6", GBP: "#ffd23f" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const cls = (v) => (v == null ? "muted" : v >= 0 ? "up" : "down");
const sign = (v) => (v > 0 ? "+" : "");
const eur = (v, d = 2) => (v == null ? "–" : CF("EUR", d).format(v));
const pctSuffix = () => (UI === "de" ? " %" : "%");
const pct = (v) => (v == null ? "–" : sign(v) + NF(2).format(v) + pctSuffix());
const price = (v, cur) => {
  if (v == null) return "–";
  const d = v < 10 ? 4 : 2;
  if (cur && /^[A-Z]{3}$/.test(cur)) { try { return CF(cur, d).format(v); } catch (e) { /* unbekannte Waehrung */ } }
  return NF(d).format(v) + (cur ? " " + cur : "");
};
const ago = (ts) => {
  const s = Date.now() / 1000 - ts;
  const x = s < 3600 ? Math.max(1, Math.round(s / 60)) + " " + t("min") : s < 86400 ? Math.round(s / 3600) + " " + t("hr") : Math.round(s / 86400) + " " + t("day");
  return t("ago", { x });
};
async function api(path, opt) {
  const r = await fetch(path, opt);
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}

const state = { sel: null, range: "1d", lang: "all", newsSym: null, last: {}, data: null };

function applyStatic() {
  document.documentElement.lang = UI;
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  document.querySelectorAll("[data-i18n-title]").forEach((el) => (el.title = t(el.dataset.i18nTitle)));
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  document.querySelectorAll("#uiLang button").forEach((b) => b.classList.toggle("on", b.dataset.u === UI));
}
function setLang(l) {
  if (!I18N[l] || l === UI) return;
  UI = l;
  localStorage.setItem("uiLang", l);
  applyStatic();
  if (state.data) renderAll(state.data);
  document.querySelectorAll(".edrow").forEach((r) => {
    r.querySelector(".f-buy").placeholder = t("phBuy");
    r.querySelector(".f-nq").placeholder = t("phNq");
    r.querySelector(".del").title = t("remove");
  });
  loadWatch();
  loadChart();
  loadNews();
}
$("#uiLang").onclick = (e) => { const b = e.target.closest("button"); if (b) setLang(b.dataset.u); };

/* ---------- Sparkline ---------- */
function spark(vals, w = 90, h = 26, ref) {
  if (!vals || vals.length < 2) return "";
  const lo = Math.min(...vals, ref ?? Infinity), hi = Math.max(...vals, ref ?? -Infinity), span = hi - lo || 1;
  const x = (i) => (i / (vals.length - 1)) * w, y = (v) => h - 2 - ((v - lo) / span) * (h - 4);
  const col = vals[vals.length - 1] >= (ref ?? vals[0]) ? "var(--up)" : "var(--down)";
  const pts = vals.map((v, i) => x(i).toFixed(1) + "," + y(v).toFixed(1)).join(" ");
  const base = ref != null ? `<line x1="0" x2="${w}" y1="${y(ref)}" y2="${y(ref)}" stroke="rgba(255,255,255,.15)" stroke-dasharray="2 3"/>` : "";
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${base}<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" style="filter:drop-shadow(0 0 3px ${col})"/></svg>`;
}

/* ---------- Laufband ---------- */
const NICE = { "^GDAXI": "DAX", "^MDAXI": "MDAX", "^TECDAX": "TecDAX", "^STOXX50E": "EURO STOXX 50", "^GSPC": "S&P 500", "^IXIC": "NASDAQ", "^DJI": "DOW JONES", "^N225": "NIKKEI", "^FTSE": "FTSE 100", "EURUSD=X": "EUR/USD", "BTC-EUR": "BITCOIN", "BTC-USD": "BITCOIN", "ETH-EUR": "ETHEREUM", "GC=F": "GOLD", "BZ=F": "BRENT" };
const nice = (q) => T().nice[q.symbol] || NICE[q.symbol] || q.name;
async function loadWatch() {
  try {
    const list = await api("/api/watch");
    const item = (q) => `<span class="tk"><b>${esc(nice(q))}</b>${price(q.price)}<span class="${cls(q.changePct)}">${pct(q.changePct)}</span>${spark(q.spark, 56, 18, q.prev)}</span>`;
    const html = list.map(item).join("");
    const tr = $("#ticker");
    tr.innerHTML = html + html;
    tr.style.setProperty("--dur", Math.max(30, list.length * 7) + "s");
  } catch (e) { console.warn(e); }
}

/* ---------- Portfolio ---------- */
function renderAll(d) {
  renderKpis(d);
  renderTable(d);
  renderDonut(d);
  renderChips(d);
  $("#stand").textContent = t("live") + " · " + new Date(d.updated * 1000).toLocaleTimeString(T().loc);
}
async function loadPortfolio() {
  try {
    const d = await api("/api/portfolio");
    state.data = d;
    renderAll(d);
    $("#dot").className = "dot live";
    if (!state.sel && d.positions.length) select("DEPOT");
  } catch (e) {
    $("#dot").className = "dot err";
    $("#stand").textContent = t("connErr");
    console.warn(e);
  }
}

function renderKpis(d) {
  const s = d.total;
  $("#kValue").textContent = eur(s.value);
  $("#kCost").textContent = t("cost") + " " + eur(s.cost);
  $("#kDay").innerHTML = `<span class="${cls(s.day)}">${sign(s.day)}${eur(s.day)}</span>`;
  $("#kDayPct").innerHTML = `<span class="${cls(s.dayPct)}">${pct(s.dayPct)}</span>`;
  $("#kPnl").innerHTML = `<span class="${cls(s.pnl)}">${sign(s.pnl)}${eur(s.pnl)}</span>`;
  $("#kPnlPct").innerHTML = `<span class="${cls(s.pnlPct)}">${pct(s.pnlPct)}</span>`;
  $("#kCount").textContent = d.positions.length;
  const withQ = d.positions.filter((p) => p.quote && p.quote.changePct != null);
  if (withQ.length) {
    const best = withQ.reduce((a, b) => (b.quote.changePct > a.quote.changePct ? b : a));
    $("#kBest").innerHTML = `${t("topToday")}: <span class="up">${esc(best.name || best.symbol)} ${pct(best.quote.changePct)}</span>`;
  } else $("#kBest").innerHTML = "&nbsp;";
}

function renderTable(d) {
  const tb = $("#posTable tbody");
  $("#empty").hidden = d.positions.length > 0;
  $("#posTable").hidden = d.positions.length === 0;
  const rows = [...d.positions].sort((a, b) => (b.value || 0) - (a.value || 0));
  const s = d.total;
  const depotRow = `<tr data-s="DEPOT" class="depot ${state.sel === "DEPOT" ? "sel" : ""}">
      <td class="nm"><b>${t("totalDepot")}</b><small>${t("nPositions", { n: d.positions.length })}</small></td>
      <td class="r k-kurs">${eur(s.value)}</td>
      <td class="r k-heute"><span class="pill ${cls(s.dayPct)}">${pct(s.dayPct)}</span></td>
      <td class="c hide-s"></td><td class="r hide-s"></td>
      <td class="r k-wert">${eur(s.value)}</td>
      <td class="r k-gv"><span class="${cls(s.pnl)}">${sign(s.pnl)}${eur(s.pnl, 0)}</span><br><small class="${cls(s.pnlPct)}">${pct(s.pnlPct)}</small></td>
      <td class="r hide-s">100${pctSuffix()}</td></tr>`;
  tb.innerHTML = depotRow + rows.map((p) => {
    const q = p.quote || {};
    const old = state.last[p.symbol];
    const fl = old != null && q.price != null && q.price !== old ? (q.price > old ? "flash-up" : "flash-down") : "";
    state.last[p.symbol] = q.price;
    return `<tr data-s="${esc(p.symbol)}" class="${p.symbol === state.sel ? "sel" : ""}">
      <td class="nm"><b>${esc(p.name || q.name || p.symbol)}</b><small>${esc(p.symbol)} · ${esc(q.exchange || "")}</small></td>
      <td class="r k-kurs ${fl}">${price(q.price, q.currency)}</td>
      <td class="r k-heute"><span class="pill ${cls(q.changePct)}">${pct(q.changePct)}</span></td>
      <td class="c hide-s">${spark(p.spark, 90, 26, q.prev)}</td>
      <td class="r hide-s">${NF(p.shares % 1 ? 3 : 0).format(p.shares)}</td>
      <td class="r k-wert">${eur(p.value)}</td>
      <td class="r k-gv"><span class="${cls(p.pnl)}">${p.pnl == null ? "–" : sign(p.pnl) + eur(p.pnl, 0)}</span><br><small class="${cls(p.pnlPct)}">${pct(p.pnlPct)}</small></td>
      <td class="r hide-s">${NF(0).format(p.weight)}${pctSuffix()}<span class="bar"><i style="width:${Math.min(100, p.weight)}%"></i></span></td>
    </tr>`;
  }).join("");
  tb.querySelectorAll("tr").forEach((tr) => (tr.onclick = () => select(tr.dataset.s)));
}

function renderDonut(d) {
  const items = d.positions.filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const total = items.reduce((s, p) => s + p.value, 0);
  const R = 80, C = 2 * Math.PI * R;
  let off = 0, svg = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="rgba(255,255,255,.05)" stroke-width="22"/>`;
  items.forEach((p, i) => {
    const len = (p.value / total) * C;
    svg += `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${COLORS[i % COLORS.length]}" stroke-width="22"
      stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${esc(p.name || p.symbol)}</title></circle>`;
    off += len;
  });
  svg += `<text x="100" y="96" text-anchor="middle" fill="var(--muted)" font-size="11" font-family="var(--sans)">${t("depot")}</text>
          <text x="100" y="116" text-anchor="middle" fill="var(--text)" font-size="15" font-weight="700" font-family="var(--mono)">${total ? eur(total, 0) : "–"}</text>`;
  $("#donut").innerHTML = svg;
  const maxW = Math.max(...items.map((p) => p.weight), 1);
  $("#legend").innerHTML = items.map((p, i) => {
    const c = COLORS[i % COLORS.length];
    return `<li><i style="background:${c};box-shadow:0 0 6px ${c}"></i><span>${esc(p.name || p.symbol)}</span><em class="v">${eur(p.value, 0)}</em><em>${NF(2).format(p.weight)}${pctSuffix()}</em>
      <b class="lb"><s style="width:${(p.weight / maxW) * 100}%;background:${c};box-shadow:0 0 6px ${c}"></s></b></li>`;
  }).join("");
  // Aufteilung nach Handelswaehrung
  const byCur = {};
  items.forEach((p) => { const k = p.quote?.currency || "?"; byCur[k] = (byCur[k] || 0) + p.value; });
  $("#curr").innerHTML = Object.entries(byCur).sort((a, b) => b[1] - a[1]).map(([k, v]) => {
    const c = CUR_COL[k] || "#8a5cff", name = T().cur[k] || k, w = total ? (v / total) * 100 : 0;
    return `<li><span><b style="color:${c}">${esc(k)}</b> ${esc(name)}</span><em class="v">${eur(v, 0)}</em><em>${NF(2).format(w)}${pctSuffix()}</em>
      <b class="lb"><s style="width:${w}%;background:${c};box-shadow:0 0 6px ${c}"></s></b></li>`;
  }).join("");
}

/* ---------- Chart ---------- */
function select(sym) {
  state.sel = sym;
  document.querySelectorAll("#posTable tbody tr").forEach((tr) => tr.classList.toggle("sel", tr.dataset.s === sym));
  loadChart();
}

async function loadChart() {
  if (!state.sel) return;
  const sym = state.sel, rng = state.range;
  try {
    const q = await api(sym === "DEPOT" ? `/api/depot-history?range=${rng}` : `/api/history/${encodeURIComponent(sym)}?range=${rng}`);
    if (sym !== state.sel || rng !== state.range) return;
    const pos = state.data?.positions.find((p) => p.symbol === sym);
    const isDepot = sym === "DEPOT";
    $("#chTitle").textContent = isDepot ? t("totalDepot") : pos?.name || q.name || sym;
    const chg = q.change == null ? "" : sign(q.change) + (isDepot ? eur(q.change) : NF(2).format(q.change));
    $("#chMeta").innerHTML = `<b>${price(q.price, q.currency)}</b><span class="${cls(q.change)}">${chg} (${pct(q.changePct)})</span> <span class="muted">· ${esc(isDepot ? t("depotNote") : q.exchange)} · ${t("rn" + rng)}</span>`;
    drawChart(q, pos);
  } catch (e) {
    $("#chart").innerHTML = `<p class="muted">${esc(t("noData", { s: sym }))}</p>`;
  }
}

function drawChart(q, pos) {
  const el = $("#chart"), W = el.clientWidth || 600, H = el.clientHeight || 300, P = { l: 8, r: 64, t: 10, b: 24 };
  const pts = q.points;
  if (!pts || pts.length < 2) { el.innerHTML = `<p class="muted">${t("noDataRange")}</p>`; return; }
  const loc = T().loc;
  const vals = pts.map((p) => p[1]);
  const ref = q.prev;
  let lo = Math.min(...vals, ref ?? Infinity), hi = Math.max(...vals, ref ?? -Infinity);
  const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const X = (i) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
  const Y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const up = vals[vals.length - 1] >= (ref ?? vals[0]);
  const col = up ? "#39ff88" : "#ff3b6b";
  const line = vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const area = `M${X(0)},${H - P.b} L${line.replace(/ /g, " L")} L${X(vals.length - 1)},${H - P.b} Z`;
  let grid = "";
  for (let k = 0; k <= 4; k++) {
    const v = lo + ((hi - lo) * k) / 4, y = Y(v);
    grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" stroke="rgba(0,240,255,.07)"/><text x="${W - P.r + 8}" y="${y + 4}" fill="#8a8db3" font-size="11" font-family="var(--mono)">${NF(v < 10 ? 3 : 2).format(v)}</text>`;
  }
  const fmtT = (ts) => {
    const d = new Date(ts * 1000);
    if (state.range === "1d") return d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    if (state.range === "5d") return d.toLocaleDateString(loc, { weekday: "short", day: "2-digit" });
    return d.toLocaleDateString(loc, { month: "short", year: "2-digit" });
  };
  const nX = W < 520 ? 2 : 4; // schmale Bildschirme: weniger Zeitachsen-Beschriftungen, damit nichts ueberlappt
  for (let k = 0; k <= nX; k++) {
    const i = Math.round(((pts.length - 1) * k) / nX);
    grid += `<text x="${X(i)}" y="${H - 6}" fill="#8a8db3" font-size="11" text-anchor="${k === 0 ? "start" : k === nX ? "end" : "middle"}" font-family="var(--mono)">${fmtT(pts[i][0])}</text>`;
  }
  const refLine = ref != null ? `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(ref)}" y2="${Y(ref)}" stroke="rgba(255,255,255,.25)" stroke-dasharray="4 4"/>` : "";
  let buy = "";
  if (q.cost || (pos?.buy_price && pos.fx && q.currency)) {
    const b = q.cost || pos.buy_price / pos.fx;
    if (b > lo && b < hi) buy = `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(b)}" y2="${Y(b)}" stroke="#ff2bd6" stroke-dasharray="6 4" opacity=".7"/><text x="${P.l + 4}" y="${Y(b) - 5}" fill="#ff2bd6" font-size="10" font-family="var(--mono)">${t("costLine")}</text>`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
    <filter id="gl"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    ${grid}${refLine}${buy}
    <path d="${area}" fill="url(#ga)"/>
    <polyline points="${line}" fill="none" stroke="${col}" stroke-width="2" filter="url(#gl)"/>
    <circle cx="${X(vals.length - 1)}" cy="${Y(vals[vals.length - 1])}" r="4" fill="${col}" filter="url(#gl)"/>
    <g id="hover" visibility="hidden"><line id="hx" y1="${P.t}" y2="${H - P.b}" stroke="rgba(0,240,255,.5)"/><circle id="hc" r="4.5" fill="#06060c" stroke="#00f0ff" stroke-width="2"/></g>
    <rect x="${P.l}" y="0" width="${W - P.l - P.r}" height="${H}" fill="transparent" id="hit"/>
  </svg>`;
  const tip = $("#tip"), hit = el.querySelector("#hit"), g = el.querySelector("#hover");
  hit.onpointermove = hit.onpointerdown = (e) => {
    const r = hit.getBoundingClientRect();
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1))));
    const x = X(i), y = Y(vals[i]);
    g.setAttribute("visibility", "visible");
    el.querySelector("#hx").setAttribute("x1", x); el.querySelector("#hx").setAttribute("x2", x);
    el.querySelector("#hc").setAttribute("cx", x); el.querySelector("#hc").setAttribute("cy", y);
    const d = new Date(pts[i][0] * 1000);
    tip.hidden = false;
    tip.innerHTML = `${price(vals[i], q.currency)}<br><span class="muted">${d.toLocaleString(loc, { dateStyle: "short", timeStyle: state.range === "1d" || state.range === "5d" ? "short" : undefined })}</span>`;
    tip.style.left = e.clientX + 14 + "px"; tip.style.top = e.clientY - 10 + "px";
  };
  hit.onpointerleave = hit.onpointerup = hit.onpointercancel = () => { g.setAttribute("visibility", "hidden"); tip.hidden = true; };
}

$("#ranges").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return;
  state.range = b.dataset.r;
  document.querySelectorAll("#ranges button").forEach((x) => x.classList.toggle("on", x === b));
  loadChart();
};
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(loadChart, 200); });

/* ---------- News ---------- */
function renderChips(d) {
  const chips = [{ symbol: null, name: t("allValues") }, ...d.positions];
  $("#chips").innerHTML = chips.map((p) => `<button class="chip ${p.symbol === state.newsSym ? "on" : ""}" data-s="${esc(p.symbol || "")}">${esc(p.symbol ? (p.name || p.symbol).split(" ")[0] : p.name)}</button>`).join("");
  $("#chips").querySelectorAll(".chip").forEach((c) => (c.onclick = () => { state.newsSym = c.dataset.s || null; renderChips(state.data); loadNews(); }));
}

async function loadNews() {
  const ul = $("#news");
  if (!state.data?.positions.length) { ul.innerHTML = `<li class="muted">${t("newsEmpty")}</li>`; return; }
  const qs = new URLSearchParams({ lang: state.lang });
  if (state.newsSym) qs.set("symbol", state.newsSym);
  try {
    const list = await api("/api/news?" + qs);
    ul.innerHTML = list.length ? list.map((n) => `<li><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a>
      <div class="meta"><span class="lg ${n.lang}">${n.lang.toUpperCase()}</span><span class="sym">${esc((n.name || n.symbol).split(" ")[0])}</span><span>${esc(n.source)}</span><span>· ${ago(n.time)}</span></div></li>`).join("")
      : `<li class="muted">${t("newsNone")}</li>`;
  } catch (e) { ul.innerHTML = `<li class="muted">${t("newsErr")}</li>`; }
}
$("#langs").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return;
  state.lang = b.dataset.l;
  document.querySelectorAll("#langs button").forEach((x) => x.classList.toggle("on", x === b));
  loadNews();
};

/* ---------- Editor ---------- */
const dlg = $("#editor");
function edRow(p = {}) {
  const div = document.createElement("div");
  div.className = "edrow";
  div.innerHTML = `<input class="f-sym" placeholder="SAP.DE" value="${esc(p.symbol || "")}">
    <input class="f-name" placeholder="Name" value="${esc(p.name || "")}">
    <input class="f-sh" type="number" step="any" min="0" placeholder="0" value="${p.shares ?? ""}">
    <input class="f-buy" type="number" step="any" min="0" placeholder="${t("phBuy")}" value="${p.buy_price ?? ""}">
    <input class="f-nq" placeholder="${esc(t("phNq"))}" value="${esc(p.news_query || "")}">
    <button type="button" class="del" title="${esc(t("remove"))}">✕</button>`;
  div.querySelector(".del").onclick = () => div.remove();
  return div;
}
async function openEditor() {
  const cfg = await api("/api/config");
  const box = $("#edRows"); box.innerHTML = "";
  cfg.positions.forEach((p) => box.appendChild(edRow(p)));
  $("#watch").value = cfg.watch.join(", ");
  $("#q").value = ""; $("#sugg").hidden = true;
  dlg.showModal();
  if (!cfg.positions.length) $("#q").focus();
}
$("#editBtn").onclick = openEditor;
$("#emptyBtn").onclick = openEditor;

let st;
$("#q").oninput = () => {
  clearTimeout(st);
  const v = $("#q").value.trim();
  if (v.length < 2) { $("#sugg").hidden = true; return; }
  st = setTimeout(async () => {
    try {
      const res = await api("/api/search?q=" + encodeURIComponent(v) + "&lang=" + UI);
      const ul = $("#sugg");
      ul.innerHTML = res.map((r, i) => `<li data-i="${i}"><b>${esc(r.symbol)}</b><span>${esc(r.name)}</span><small>${esc(r.type)} · ${esc(r.exchange)}</small></li>`).join("") || `<li class="muted">${t("notFound")}</li>`;
      ul.hidden = false;
      ul.querySelectorAll("li[data-i]").forEach((li) => (li.onclick = () => {
        const r = res[+li.dataset.i];
        const row = edRow({ symbol: r.symbol, name: r.name });
        $("#edRows").appendChild(row);
        ul.hidden = true; $("#q").value = "";
        row.querySelector(".f-sh").focus();
      }));
    } catch (e) { /* Suche nicht erreichbar */ }
  }, 300);
};
dlg.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault(); });

$("#saveBtn").onclick = async (e) => {
  e.preventDefault();
  const num = (s) => parseFloat(String(s).replace(",", ".")) || 0;
  const positions = [...document.querySelectorAll(".edrow")].map((r) => ({
    symbol: r.querySelector(".f-sym").value.trim(),
    name: r.querySelector(".f-name").value.trim(),
    shares: num(r.querySelector(".f-sh").value),
    buy_price: num(r.querySelector(".f-buy").value),
    news_query: r.querySelector(".f-nq").value.trim(),
  })).filter((p) => p.symbol);
  const watch = $("#watch").value.split(",").map((s) => s.trim()).filter(Boolean);
  try {
    await api("/api/config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ positions, watch }) });
    dlg.close();
    state.sel = null;
    await Promise.all([loadPortfolio(), loadWatch()]);
    loadNews();
  } catch (err) { alert(t("saveErr") + err.message); }
};

/* ---------- Start ---------- */
applyStatic();
(async () => {
  await Promise.all([loadPortfolio(), loadWatch()]);
  loadNews();
  setInterval(() => { loadPortfolio(); loadWatch(); if (state.range === "1d") loadChart(); }, 60_000);
  setInterval(loadNews, 10 * 60_000);
})();
