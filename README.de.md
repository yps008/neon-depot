# NEON//DEPOT

🇬🇧 [English](README.md) · 🇩🇪 **Deutsch**

Ein schlankes, selbst gehostetes **Portfolio-Dashboard im Neon-Look** für Proxmox, Docker und das Heimnetz.
Du trägst deine Positionen selbst ein: Es gibt keine Verbindung zu Bank oder Broker, und niemand bekommt Zugriff auf dein Geld.

> **Nur Anzeige von Kursdaten, keine Anlageberatung.**

![NEON//DEPOT Demo](docs/demo.gif)
<sub>Demo mit einem erfundenen Beispieldepot (englische Oberfläche, umschaltbar) · [Screenshot auf Deutsch](docs/screenshot-de.png)</sub>

## Funktionen

- **Live-Kurse** für Aktien, ETFs, Fonds, Indizes, Devisen und Krypto, Aktualisierung jede Minute
- **Gesamtdepot**: Wert, Tagesveränderung, Gewinn/Verlust und Verlauf über 1 Tag bis 5 Jahre (rückgerechnet mit dem heutigen Bestand)
- **Fremdwährungen** (USD, CHF, GBP …) werden automatisch in Euro umgerechnet
- **Chart je Position** mit Linie für den Einstand
- **Aufteilung** nach Position und nach Handelswährung
- **News je Position** auf Deutsch und Englisch (Google News und Yahoo), filterbar
- **Laufband** mit frei wählbaren Indizes und Kursen (DAX, S&P 500, EUR/USD, Bitcoin, Gold …)
- **Suche** nach Name, Kürzel oder **ISIN**
- **Oberfläche Deutsch / Englisch**, umschaltbar oben rechts (Startsprache nach Browser)
- **Handy-tauglich**, lässt sich auf dem iPhone über „Zum Home-Bildschirm“ als Vollbild-App ablegen
- Speichert jeden Tag den echten Depotwert (`data/history.json`)
- Optionales **Login** per Passwort
- Kein API-Schlüssel, keine Datenbank: eine JSON-Datei, ein Container, etwa 60 MB RAM

## Installation auf Proxmox VE (Einzeiler)

In der **Shell des Proxmox-Hosts** ausführen:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)"
```

Das Script fragt (auf Deutsch oder Englisch, je nach Shell-Sprache, erzwingbar mit `UI_LANG=de`) nach Container-ID, Speicher, IP (DHCP oder fest) und einem optionalen Passwort (Eingabe als `*`, wird zweimal abgefragt). Danach legt es einen **unprivilegierten Debian-LXC** an (Standard: 1 Kern, 512 MB RAM, 4 GB), installiert Docker und startet das Dashboard auf Port 80.

Komplett ohne Rückfragen mit `AUTO=1` (alles nicht Gesetzte bekommt den Standardwert):

```bash
AUTO=1 CTID=120 CT_IP=192.168.1.50/24 CT_GW=192.168.1.1 DEPOT_PASSWORD=geheim \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)"
```

| Variable | Standard | Bedeutung |
|---|---|---|
| `AUTO` | `0` | `1` = keine Rückfragen, Standardwerte für alles nicht Gesetzte |
| `CTID` | nächste freie ID | Container-ID |
| `CT_NAME` | `neon-depot` | Hostname |
| `STORAGE` | `local-lvm` | Speicher für die Container-Platte |
| `DISK_GB` / `CORES` / `RAM_MB` | `4` / `1` / `512` | Ressourcen |
| `BRIDGE` | `vmbr0` | Netzwerk-Bridge |
| `CT_IP` / `CT_GW` | `dhcp` / Standard-Route | z. B. `192.168.1.50/24` und Gateway (an dein Netz anpassen) |
| `DEPOT_PASSWORD` | leer | Passwort fürs Dashboard (Benutzer `depot`), leer = kein Login |

**Update** (deine Daten bleiben erhalten):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)" -- update <CTID>
```

## Installation mit Docker (ohne Proxmox)

```bash
git clone https://github.com/yps008/neon-depot.git neon-depot
cd neon-depot
echo "DEPOT_PASSWORD=geheim" > .env    # optional
docker compose up -d --build
```

Danach erreichbar unter `http://<host>` (Port per `DEPOT_PORT` in `.env` änderbar).

## Bedienung

1. **✎ Bearbeiten** öffnen und einen Wert suchen: Name, Kürzel oder ISIN, zum Beispiel `US0378331005`.
2. **Stückzahl** und **Einstand je Stück in Euro** eintragen. Am einfachsten nimmst du den Einstandswert aus dem Depotauszug und teilst ihn durch die Stückzahl.
3. Optional einen **News-Suchbegriff** setzen, wenn der Name zu allgemein ist (zum Beispiel „MSCI Inc“ statt „MSCI“).
4. Laufband-Kürzel (Yahoo-Symbole) kommagetrennt eintragen, zum Beispiel `^GDAXI, ^GSPC, EURUSD=X, BTC-EUR, GC=F`.

## Daten und Backup

Alles liegt in `data/` (im LXC unter `/opt/neon-depot/data`):

- `portfolio.json`: Positionen und Laufband
- `history.json`: echter Depotwert je Tag

Für ein Backup reicht diese Mappe. Bei Proxmox den Container einfach in den `vzdump`-Job aufnehmen.

## Sicherheit

- Ohne `DEPOT_PASSWORD` ist das Dashboard für jeden im Netz lesbar und bearbeitbar. Gedacht ist es fürs **Heimnetz oder VPN** (zum Beispiel WireGuard).
- Das Login nutzt HTTP Basic Auth. Wer es ins Internet stellt, sollte unbedingt **HTTPS** per Reverse Proxy davorschalten (Caddy, Nginx Proxy Manager, Traefik).

## Datenquellen und Hinweise

- **Kurse:** Yahoo Finance über die **inoffizielle** öffentliche Schnittstelle, ohne Schlüssel. Deutsche Börsen sind teils ca. 15 Minuten verzögert, Fonds haben einen Kurs pro Tag. Die Schnittstelle kann sich ohne Vorwarnung ändern.
- **News:** Google-News-RSS und Yahoo. Laut Google ist der Feed nur für die **private, nicht-kommerzielle Nutzung** in einem Feedreader freigegeben.
- Das Projekt steht in keiner Verbindung zu Yahoo, Google oder den gezeigten Unternehmen. Alle Angaben ohne Gewähr.
- **Keine Anlageberatung.** Es werden nur Kursdaten angezeigt.

## Technik

Python 3.13 · FastAPI · httpx · Vanilla JS/SVG, ohne externe Bibliotheken oder CDNs im Browser.

## Änderungen

Siehe [CHANGELOG.md](CHANGELOG.md) (Englisch).

## Lizenz

[MIT](LICENSE)
