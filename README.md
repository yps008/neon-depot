# NEON//DEPOT

🇬🇧 **English** · 🇩🇪 [Deutsch](README.de.md)

A lean, self-hosted **portfolio dashboard with a neon look** for Proxmox, Docker and your home network.
You enter your holdings yourself: there is no connection to a bank or broker, and nobody gets access to your money.

> **Price data display only, not investment advice.**

![NEON//DEPOT demo](docs/demo.gif)
<sub>Demo with a made-up portfolio · [full-size screenshot](docs/screenshot-en.png)</sub>

## Features

- **Live quotes** for stocks, ETFs, funds, indices, FX and crypto, refreshed every minute
- **Total portfolio**: value, daily change, profit/loss and a 1-day to 5-year chart (back-calculated with your current shares)
- **Foreign currencies** (USD, CHF, GBP …) are converted to euros automatically
- **Chart per holding** with a cost-basis line
- **Allocation** by holding and by trading currency
- **News per holding** in German and English (Google News and Yahoo), filterable
- **Ticker tape** with any indices and quotes you like (DAX, S&P 500, EUR/USD, Bitcoin, gold …)
- **Search** by name, ticker or **ISIN**
- **English / German interface**, switchable top right (starts in your browser language)
- **Mobile friendly**: on the iPhone, “Add to Home Screen” turns it into a full-screen app
- Records the real portfolio value once per day (`data/history.json`)
- Optional password **login**
- No API key, no database: one JSON file, one container, about 60 MB RAM

## Install on Proxmox VE (one-liner)

Run this in the **Proxmox host shell**:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)"
```

The script asks for the container ID, storage, IP (DHCP or static) and an optional password (shown as `*`, entered twice), in English or German depending on your shell locale (force it with `UI_LANG=en`). It then creates an **unprivileged Debian LXC** (default: 1 core, 512 MB RAM, 4 GB disk), installs Docker and starts the dashboard on port 80.

Fully non-interactive with `AUTO=1` (anything not set uses the default):

```bash
AUTO=1 CTID=120 CT_IP=192.168.1.50/24 CT_GW=192.168.1.1 DEPOT_PASSWORD=secret \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)"
```

| Variable | Default | Meaning |
|---|---|---|
| `AUTO` | `0` | `1` = no prompts, use defaults for everything not set |
| `CTID` | next free ID | Container ID |
| `CT_NAME` | `neon-depot` | Hostname |
| `STORAGE` | `local-lvm` | Storage for the container disk |
| `DISK_GB` / `CORES` / `RAM_MB` | `4` / `1` / `512` | Resources |
| `BRIDGE` | `vmbr0` | Network bridge |
| `CT_IP` / `CT_GW` | `dhcp` / default route | e.g. `192.168.1.50/24` and gateway (adjust to your network) |
| `DEPOT_PASSWORD` | empty | Dashboard password (user `depot`), empty = no login |
| `UI_LANG` | from locale | Installer language: `en` or `de` |

**Update** (your data is kept):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)" -- update <CTID>
```

## Install with Docker (without Proxmox)

```bash
git clone https://github.com/yps008/neon-depot.git
cd neon-depot
echo "DEPOT_PASSWORD=secret" > .env    # optional
docker compose up -d --build
```

Then open `http://<host>`. Change the port with `DEPOT_PORT` in `.env`.

## Usage

1. Open **✎ Edit** and search for a holding: name, ticker or ISIN, for example `US0378331005`.
2. Enter the **number of shares** and the **cost per share in euros**. The easiest way is to take the cost value from your broker statement and divide it by the number of shares.
3. Optionally set a **news search term** if the name is too generic (for example “MSCI Inc” instead of “MSCI”).
4. Enter the ticker-tape symbols (Yahoo symbols), comma separated, for example `^GDAXI, ^GSPC, EURUSD=X, BTC-EUR, GC=F`.
5. Switch the interface language top right (**DE / EN**). `?lang=en` in the URL works too.

> Values are shown in euros. The base currency is not configurable yet.

## Data and backup

Everything lives in `data/` (inside the LXC: `/opt/neon-depot/data`):

- `portfolio.json`: holdings and ticker tape
- `history.json`: real portfolio value per day

Backing up this folder is enough. On Proxmox, simply add the container to your `vzdump` job.

## Security

- Without `DEPOT_PASSWORD`, anyone on your network can view and edit the dashboard. It is meant for your **home network or a VPN** (for example WireGuard).
- The login uses HTTP Basic Auth. If you expose it to the internet, put **HTTPS** in front via a reverse proxy (Caddy, Nginx Proxy Manager, Traefik).

## Data sources and notes

- **Quotes:** Yahoo Finance via the **unofficial** public endpoint, no key needed. German exchanges are partly delayed by about 15 minutes, and funds have one price per day. The endpoint may change without notice.
- **News:** Google News RSS and Yahoo. According to Google, the feed is provided for **personal, non-commercial use** in a feed reader only.
- This project is not affiliated with Yahoo, Google or any company shown. No warranty for any data.
- **Not investment advice.** Only price data is displayed.

## Tech

Python 3.13 · FastAPI · httpx · vanilla JS/SVG, with no external libraries or CDNs in the browser.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
