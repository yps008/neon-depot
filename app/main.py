"""Boerse-Dashboard: Portfolio-Darstellung + News. Nur Anzeige von Kursdaten, keine Anlageberatung."""
import asyncio
import json
import os
import re
import time
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import quote as urlquote

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

DATA = Path(os.getenv("DATA_DIR", "/data"))
DATA.mkdir(parents=True, exist_ok=True)
PF = DATA / "portfolio.json"
STATIC = Path(__file__).parent / "static"

DEFAULT = {
    "positions": [],
    "watch": ["^GDAXI", "^STOXX50E", "^GSPC", "^IXIC", "EURUSD=X", "BTC-EUR", "GC=F"],
}
# Yahoo antwortet auf einen vollstaendigen Browser-UA ohne Cookies mit 429, auf den kurzen nicht.
UA = {"User-Agent": "Mozilla/5.0", "Accept-Language": "de-DE,de;q=0.9,en;q=0.8"}
QUOTE_TTL = 60
NEWS_TTL = 900
RANGES = {"1d": "5m", "5d": "30m", "1mo": "1d", "6mo": "1d", "1y": "1d", "5y": "1wk", "max": "1mo"}

_cache: dict = {}
_sem = asyncio.Semaphore(6)
_lock = asyncio.Lock()
client: httpx.AsyncClient | None = None

app = FastAPI(title="NEON//DEPOT")

# Optionales Login (HTTP Basic Auth): aktiv, sobald DEPOT_PASSWORD gesetzt ist.
AUTH_USER = os.getenv("DEPOT_USER", "depot")
AUTH_PASS = os.getenv("DEPOT_PASSWORD", "")


@app.middleware("http")
async def basic_auth(request, call_next):
    if AUTH_PASS and request.url.path != "/api/health":
        import base64
        import secrets
        ok = False
        h = request.headers.get("authorization", "")
        if h.lower().startswith("basic "):
            try:
                u, _, p = base64.b64decode(h[6:]).decode("utf-8").partition(":")
                ok = secrets.compare_digest(u, AUTH_USER) and secrets.compare_digest(p, AUTH_PASS)
            except Exception:
                ok = False
        if not ok:
            from fastapi.responses import Response
            return Response("Login erforderlich / Login required", 401, {"WWW-Authenticate": 'Basic realm="NEON//DEPOT", charset="UTF-8"'})
    return await call_next(request)


@app.on_event("startup")
async def _start():
    global client
    client = httpx.AsyncClient(headers=UA, timeout=12, follow_redirects=True)


@app.on_event("shutdown")
async def _stop():
    await client.aclose()


def cget(key, ttl):
    v = _cache.get(key)
    return v[1] if v and time.time() - v[0] < ttl else None


def cset(key, val):
    _cache[key] = (time.time(), val)
    return val


def stale(key):
    v = _cache.get(key)
    return v[1] if v else None


# ---------- Datenhaltung ----------
class Position(BaseModel):
    symbol: str
    name: str = ""
    shares: float = Field(ge=0)
    buy_price: float = Field(ge=0, description="Einstand je Stueck in EUR")
    news_query: str = ""


class Portfolio(BaseModel):
    positions: list[Position]
    watch: list[str]


def load() -> dict:
    if PF.exists():
        return json.loads(PF.read_text("utf-8"))
    return json.loads(json.dumps(DEFAULT))


def save(d: dict):
    tmp = PF.with_suffix(".tmp")
    tmp.write_text(json.dumps(d, indent=2, ensure_ascii=False), "utf-8")
    tmp.replace(PF)


# ---------- Kurse (Yahoo Finance, inoffiziell) ----------
async def chart(sym: str, rng: str = "1d"):
    interval = RANGES.get(rng, "1d")
    key = f"c:{sym}:{rng}"
    hit = cget(key, QUOTE_TTL if rng in ("1d", "5d") else 3600)
    if hit:
        return hit
    try:
        async with _sem:
            r = await client.get(
                f"https://query1.finance.yahoo.com/v8/finance/chart/{urlquote(sym, safe='')}",
                params={"range": rng, "interval": interval, "includePrePost": "false"},
            )
        r.raise_for_status()
        res = r.json()["chart"]["result"][0]
    except Exception:
        return stale(key)
    m = res.get("meta", {})
    factor, cur = 1.0, m.get("currency") or ""
    if cur == "GBp":
        factor, cur = 0.01, "GBP"
    closes = ((res.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
    pts = [[t, round(c * factor, 6)] for t, c in zip(res.get("timestamp") or [], closes) if c is not None]
    price = m.get("regularMarketPrice")
    price = price * factor if price is not None else (pts[-1][1] if pts else None)
    if rng == "1d":
        raw = m.get("chartPreviousClose") or m.get("previousClose")
        prev = raw * factor if raw is not None else None
    else:
        prev = pts[0][1] if pts else None
    chg = (price - prev) if price is not None and prev else None
    out = {
        "symbol": m.get("symbol", sym),
        "name": m.get("shortName") or m.get("longName") or sym,
        "currency": cur,
        "exchange": m.get("fullExchangeName") or m.get("exchangeName") or "",
        "type": m.get("instrumentType", ""),
        "price": price,
        "prev": prev,
        "change": chg,
        "changePct": (chg / prev * 100) if chg is not None and prev else None,
        "time": m.get("regularMarketTime"),
        "points": pts,
    }
    return cset(key, out)


async def fx_to_eur(cur: str) -> float | None:
    if not cur or cur == "EUR":
        return 1.0
    q = await chart(f"{cur}EUR=X")
    return q["price"] if q and q.get("price") else None


def spark(points, n=60):
    if len(points) <= n:
        return [p[1] for p in points]
    step = len(points) / n
    return [points[int(i * step)][1] for i in range(n)] + [points[-1][1]]


@app.get("/api/portfolio")
async def portfolio():
    d = load()
    pos = d.get("positions", [])
    quotes = await asyncio.gather(*(chart(p["symbol"]) for p in pos))
    curs = {q["currency"] for q in quotes if q}
    fx = dict(zip(curs, await asyncio.gather(*(fx_to_eur(c) for c in curs))))
    rows, tot = [], {"value": 0.0, "cost": 0.0, "day": 0.0, "prevValue": 0.0}
    for p, q in zip(pos, quotes):
        row = {**p, "quote": None, "value": None, "cost": p["shares"] * p["buy_price"]}
        if q and q.get("price") is not None and fx.get(q["currency"]):
            f = fx[q["currency"]]
            value = p["shares"] * q["price"] * f
            prev_v = p["shares"] * (q["prev"] or q["price"]) * f
            row.update(
                quote={k: v for k, v in q.items() if k != "points"},
                spark=spark(q["points"]),
                fx=f,
                value=value,
                day=value - prev_v,
                pnl=value - row["cost"],
                pnlPct=((value - row["cost"]) / row["cost"] * 100) if row["cost"] else None,
            )
            tot["value"] += value
            tot["prevValue"] += prev_v
            tot["day"] += value - prev_v
            tot["cost"] += row["cost"]
        rows.append(row)
    for r in rows:
        r["weight"] = (r["value"] / tot["value"] * 100) if r["value"] and tot["value"] else 0
    tot["pnl"] = tot["value"] - tot["cost"]
    tot["pnlPct"] = tot["pnl"] / tot["cost"] * 100 if tot["cost"] else None
    tot["dayPct"] = tot["day"] / tot["prevValue"] * 100 if tot["prevValue"] else None
    return {"positions": rows, "total": tot, "updated": int(time.time())}


@app.get("/api/watch")
async def watch():
    syms = load().get("watch", [])
    qs = await asyncio.gather(*(chart(s) for s in syms))
    return [
        {**{k: v for k, v in q.items() if k != "points"}, "spark": spark(q["points"], 40)}
        for q in qs
        if q
    ]


HIST = DATA / "history.json"
BUCKET = {"1d": 300, "5d": 1800}


def _bucket(ts: int, rng: str) -> int:
    b = BUCKET.get(rng)
    if b:
        return ts - ts % b
    # Tageswerte: auf den Kalendertag (UTC+1) normalisieren, damit Boersen verschiedener Zeitzonen zusammenpassen
    day = (ts + 3600) // 86400
    if rng in ("5y", "max"):
        day = (day + 3) // 7 * 7 - 3  # Wochenwerte auf Montag (1.1.1970 war ein Donnerstag)
    return day * 86400


def _ffill(series: dict, keys: list, start):
    out, last = [], start
    for k in keys:
        if k in series:
            last = series[k]
        out.append(last)
    return out


@app.get("/api/depot-history")
async def depot_history(range: str = Query("1y")):
    """Verlauf des Gesamtdepots mit HEUTIGEM Bestand (Stueckzahlen) rueckgerechnet, in EUR."""
    if range not in RANGES:
        raise HTTPException(400, "range")
    pos = [p for p in load().get("positions", []) if p["shares"] > 0]
    if not pos:
        raise HTTPException(404, "Keine Positionen")
    quotes = await asyncio.gather(*(chart(p["symbol"], range) for p in pos))
    curs = sorted({q["currency"] for q in quotes if q and q["currency"] != "EUR"})
    fxq = dict(zip(curs, await asyncio.gather(*(chart(f"{c}EUR=X", range) for c in curs))))
    fx_now = dict(zip(curs, await asyncio.gather(*(fx_to_eur(c) for c in curs))))

    # Fonds haben nur einen Kurs je Tag (im 1T-Chart keine Punkte) -> laufen dann als konstante Linie mit
    per = [(p, q, {_bucket(t, range): v for t, v in q["points"]}) for p, q in zip(pos, quotes) if q and (q["points"] or q["price"])]
    keys = set().union(*(s.keys() for _, _, s in per)) if per else set()
    cutoff = 0
    if range == "1d" and keys:
        # nur der aktuelle Handelstag; US-Werte vor Boersenoeffnung laufen mit dem letzten Schlusskurs mit
        mx = max(keys)
        cutoff = (mx + 3600) // 86400 * 86400 - 3600
    keys = sorted(k for k in keys if k >= cutoff)
    if len(keys) < 2:
        raise HTTPException(502, "Keine Kursdaten")

    def series(s: dict, fallback):
        before = [v for k, v in sorted(s.items()) if k < cutoff]
        inside = {k: v for k, v in s.items() if k >= cutoff}
        start = before[-1] if before else (next(iter(sorted(inside.items())))[1] if inside else fallback)
        return _ffill(inside, keys, start)

    fxs = {}
    for c in curs:
        fq = fxq.get(c)
        fxs[c] = series({_bucket(t, range): v for t, v in (fq["points"] if fq else [])}, fx_now.get(c) or 0)

    total = [0.0] * len(keys)
    cost = 0.0
    for p, q, s in per:
        vals = series(s, q["price"])
        f = fxs.get(q["currency"]) or [1.0] * len(keys)
        for i, v in enumerate(vals):
            total[i] += p["shares"] * v * f[i]
        cost += p["shares"] * p["buy_price"]
    # letzter Punkt = aktueller Live-Wert (wie in den Kennzahlen)
    now = await portfolio()
    total[-1] = now["total"]["value"]
    pts = [[k, round(v, 2)] for k, v in zip(keys, total)]
    prev = now["total"]["prevValue"] if range == "1d" else pts[0][1]
    chg = pts[-1][1] - prev
    return {
        "symbol": "DEPOT",
        "name": "Gesamtdepot",
        "currency": "EUR",
        "exchange": "alle Positionen, heutiger Bestand",
        "price": pts[-1][1],
        "prev": prev,
        "change": chg,
        "changePct": chg / prev * 100 if prev else None,
        "cost": cost,
        "points": pts,
    }


async def _snapshot_loop():
    """Speichert einmal je Viertelstunde den echten Depotwert (letzter Wert des Tages bleibt stehen)."""
    while True:
        try:
            d = await portfolio()
            t = d["total"]
            if t["value"]:
                h = json.loads(HIST.read_text("utf-8")) if HIST.exists() else {}
                h[time.strftime("%Y-%m-%d")] = {"value": round(t["value"], 2), "cost": round(t["cost"], 2)}
                tmp = HIST.with_suffix(".tmp")
                tmp.write_text(json.dumps(h, indent=1), "utf-8")
                tmp.replace(HIST)
        except Exception:
            pass
        await asyncio.sleep(900)


@app.on_event("startup")
async def _start_snapshots():
    asyncio.create_task(_snapshot_loop())


@app.get("/api/history/{symbol}")
async def history(symbol: str, range: str = Query("1d")):
    if range not in RANGES:
        raise HTTPException(400, "range")
    q = await chart(symbol, range)
    if not q:
        raise HTTPException(502, "Keine Kursdaten")
    return q


@app.get("/api/search")
async def search(q: str = Query(min_length=1), lang: str = Query("de", pattern="^(de|en)$")):
    try:
        r = await client.get(
            "https://query2.finance.yahoo.com/v1/finance/search",
            params={"q": q, "quotesCount": 10, "newsCount": 0, **({"lang": "de-DE", "region": "DE"} if lang == "de" else {"lang": "en-US", "region": "US"})},
        )
        r.raise_for_status()
        items = r.json().get("quotes", [])
    except Exception:
        raise HTTPException(502, "Suche nicht erreichbar")
    return [
        {
            "symbol": i.get("symbol"),
            "name": i.get("longname") or i.get("shortname") or i.get("symbol"),
            "exchange": i.get("exchDisp", ""),
            "type": i.get("typeDisp", ""),
        }
        for i in items
        if i.get("symbol")
    ]


# ---------- News (Google News RSS DE/EN + Yahoo) ----------
LEGAL = re.compile(
    r"\b(AG|SE|KGaA|GmbH|Inc|Corp|Corporation|Co|N\.?V|plc|S\.?A|Ltd|Holdings?|Class [A-C]|ADR|Reg|Namens-Aktien|Inhaber-Aktien|o\.N|ETF|UCITS)\b\.?",
    re.I,
)


def clean_name(name: str) -> str:
    n = LEGAL.sub(" ", name)
    n = re.sub(r"[^\w&\-\. ]", " ", n)
    return re.sub(r"\s+", " ", n).strip(" .-") or name


async def gnews(query: str, lang: str):
    hl, gl, ceid = ("de", "DE", "DE:de") if lang == "de" else ("en-US", "US", "US:en")
    key = f"g:{lang}:{query}"
    hit = cget(key, NEWS_TTL)
    if hit is not None:
        return hit
    try:
        async with _sem:
            r = await client.get(
                "https://news.google.com/rss/search", params={"q": query, "hl": hl, "gl": gl, "ceid": ceid}
            )
        r.raise_for_status()
        root = ET.fromstring(r.content)
    except Exception:
        return stale(key) or []
    out = []
    for it in root.iter("item"):
        title = it.findtext("title") or ""
        src = it.findtext("source") or ""
        if src and title.endswith(" - " + src):
            title = title[: -len(src) - 3]
        try:
            ts = int(parsedate_to_datetime(it.findtext("pubDate")).timestamp())
        except Exception:
            ts = 0
        out.append({"title": title, "link": it.findtext("link"), "source": src, "time": ts, "lang": lang})
        if len(out) >= 15:
            break
    return cset(key, out)


async def ynews(symbol: str):
    key = f"y:{symbol}"
    hit = cget(key, NEWS_TTL)
    if hit is not None:
        return hit
    try:
        async with _sem:
            r = await client.get(
                "https://query2.finance.yahoo.com/v1/finance/search",
                params={"q": symbol, "quotesCount": 0, "newsCount": 10},
            )
        r.raise_for_status()
        items = r.json().get("news", [])
    except Exception:
        return stale(key) or []
    return cset(
        key,
        [
            {
                "title": n.get("title", ""),
                "link": n.get("link"),
                "source": n.get("publisher", "Yahoo"),
                "time": n.get("providerPublishTime", 0),
                "lang": "en",
            }
            for n in items
        ],
    )


@app.get("/api/news")
async def news(symbol: str | None = None, lang: str = Query("all", pattern="^(all|de|en)$")):
    pos = [p for p in load().get("positions", []) if not symbol or p["symbol"] == symbol]
    jobs, tags = [], []
    for p in pos:
        base = p.get("news_query") or clean_name(p.get("name") or p["symbol"])
        if lang in ("all", "de"):
            jobs.append(gnews(f'"{base}" Aktie', "de"))
            tags.append(p)
        if lang in ("all", "en"):
            jobs.append(gnews(f'"{base}" stock', "en"))
            tags.append(p)
            jobs.append(ynews(p["symbol"]))
            tags.append(p)
    res = await asyncio.gather(*jobs)
    seen, out = set(), []
    for p, items in zip(tags, res):
        for n in items:
            k = re.sub(r"\W+", "", n["title"].lower())[:80]
            if not n.get("link") or k in seen:
                continue
            seen.add(k)
            out.append({**n, "symbol": p["symbol"], "name": p.get("name") or p["symbol"]})
    out.sort(key=lambda n: n["time"], reverse=True)
    return out[:80]


# ---------- Bearbeiten ----------
@app.get("/api/config")
async def get_config():
    return load()


@app.put("/api/config")
async def put_config(cfg: Portfolio):
    d = cfg.model_dump()
    d["positions"] = [p for p in d["positions"] if p["symbol"].strip()]
    for p in d["positions"]:
        p["symbol"] = p["symbol"].strip().upper()
    d["watch"] = [s.strip().upper() for s in d["watch"] if s.strip()]
    async with _lock:
        save(d)
    return d


@app.get("/api/health")
async def health():
    return {"ok": True}


app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/")
async def index():
    return FileResponse(STATIC / "index.html")
