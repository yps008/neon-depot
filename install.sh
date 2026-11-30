#!/usr/bin/env bash
# NEON//DEPOT - Installer fuer Proxmox VE / installer for Proxmox VE
# Legt einen unprivilegierten Debian-LXC mit Docker an und startet das Dashboard darin.
# Creates an unprivileged Debian LXC with Docker and starts the dashboard inside.
#
#   Install:  bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)"
#   Update:   bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)" -- update <CTID>
#
# Alle Werte lassen sich per Umgebungsvariable vorgeben / all values can be preset via env vars.
# AUTO=1: keine Rueckfragen, nicht gesetzte Werte = Standard / no prompts, unset values = defaults:
#   AUTO=1 CTID=120 CT_IP=192.168.1.50/24 CT_GW=192.168.1.1 DEPOT_PASSWORD=secret bash install.sh
# Sprache / language: UI_LANG=de|en (Standard: aus der Shell-Locale / default: from shell locale)
set -euo pipefail

# Sprache bestimmen, bevor die Locale unten neutral gesetzt wird / detect language before resetting locale
if [[ -z "${UI_LANG:-}" ]]; then
  case "${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}" in de*) UI_LANG=de ;; *) UI_LANG=en ;; esac
fi
L() { if [[ "$UI_LANG" == de ]]; then printf '%s' "$1"; else printf '%s' "$2"; fi; }

# Host-Locale (z. B. de_DE) gibt es im frischen Debian-LXC nicht -> neutrale UTF-8-Locale fuer alle pct-exec-Aufrufe
export LC_ALL=C.UTF-8 LANG=C.UTF-8
unset LANGUAGE

REPO_URL="${REPO_URL:-https://github.com/yps008/neon-depot.git}"
RAW_URL="https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh"
APP_DIR="/opt/neon-depot"

C='\033[1;36m'; P='\033[1;35m'; G='\033[1;32m'; R='\033[1;31m'; N='\033[0m'
msg()  { echo -e "${C}==>${N} $*"; }
ok()   { echo -e "${G}✔${N} $*"; }
die()  { echo -e "${R}✘ $*${N}" >&2; exit 1; }
read_secret() { # Eingabe mit Sternchen / input shown as asterisks; Ergebnis in SECRET
  local ch
  SECRET=""
  printf '%b' "$1"
  while IFS= read -rsn1 ch; do
    [[ -z "$ch" ]] && break                                  # Enter
    if [[ "$ch" == $'\177' || "$ch" == $'\b' ]]; then         # Backspace
      if [[ -n "$SECRET" ]]; then SECRET=${SECRET%?}; printf '\b \b'; fi
    else
      SECRET+=$ch; printf '*'
    fi
  done
  echo
}
ask()  { # ask VAR "Frage" "Standard" [secret]
  local var=$1 q=$2 def=$3 secret=${4:-} val="" first
  if [[ -n "${!var+x}" && ( -n "${!var}" || "$var" == DEPOT_PASSWORD ) ]]; then return; fi
  if [[ "${AUTO:-0}" != 1 && -t 0 ]]; then
    if [[ -n "$secret" ]]; then
      while true; do
        read_secret "${P}?${N} $q: "; first=$SECRET
        [[ -z "$first" ]] && break
        read_secret "${P}?${N} $(L 'Passwort wiederholen' 'Repeat password'): "
        [[ "$SECRET" == "$first" ]] && { val=$first; break; }
        echo -e "${R}✘${N} $(L 'Passwoerter stimmen nicht ueberein, bitte nochmal.' 'Passwords do not match, please try again.')"
      done
    else
      read -rp "$(echo -e "${P}?${N} $q [${def}]: ")" val || true
    fi
  fi
  printf -v "$var" '%s' "${val:-$def}"
}

[[ $EUID -eq 0 ]] || die "$(L 'Bitte als root auf dem Proxmox-Host ausfuehren.' 'Please run as root on the Proxmox host.')"
command -v pct >/dev/null || die "$(L 'pct nicht gefunden - das Script laeuft nur auf einem Proxmox-VE-Host.' 'pct not found - this script only runs on a Proxmox VE host.')"

# ---------- Update ----------
if [[ "${1:-}" == "update" ]]; then
  CTID="${2:-${CTID:-}}"
  [[ -n "$CTID" ]] || die "$(L 'Aufruf' 'Usage'): bash -c \"\$(curl -fsSL $RAW_URL)\" -- update <CTID>"
  msg "$(L "Aktualisiere NEON//DEPOT in CT $CTID ..." "Updating NEON//DEPOT in CT $CTID ...")"
  pct exec "$CTID" -- bash -c "cd $APP_DIR && git pull --ff-only && docker compose up -d --build && docker image prune -f >/dev/null"
  ok "$(L "Aktualisiert. Deine Daten in $APP_DIR/data bleiben erhalten." "Updated. Your data in $APP_DIR/data is kept.")"
  exit 0
fi

echo -e "${C}
  _  _ ___ ___  _  _   __  __  ___  ___ ___  ___ _____
 | \\| | __/ _ \\| \\| | / / / / |   \\| __| _ \\/ _ \\_   _|
 | .\` | _| (_) | .\` |/ / / /  | |) | _||  _/ (_) || |
 |_|\\_|___\\___/|_|\\_/_/ /_/   |___/|___|_|  \\___/ |_|
${N}  $(L 'Portfolio-Dashboard fuer Proxmox · nur Anzeige, keine Anlageberatung' 'Portfolio dashboard for Proxmox · display only, not investment advice')
"

# ---------- Einstellungen / settings ----------
NEXTID=$(pvesh get /cluster/nextid)
DEF_STORAGE=$(pvesm status -content rootdir 2>/dev/null | awk 'NR>1 && $3=="active"{print $1}' | grep -x local-lvm || pvesm status -content rootdir | awk 'NR>1 && $3=="active"{print $1; exit}')
ask CTID      "$(L 'Container-ID' 'Container ID')"                                  "$NEXTID"
ask CT_NAME   "Hostname"                                                            "neon-depot"
ask STORAGE   "$(L 'Speicher fuer die Container-Platte' 'Storage for the container disk')" "$DEF_STORAGE"
ask DISK_GB   "$(L 'Plattengroesse in GB' 'Disk size in GB')"                        "4"
ask CORES     "$(L 'CPU-Kerne' 'CPU cores')"                                         "1"
ask RAM_MB    "$(L 'RAM in MB' 'RAM in MB')"                                         "512"
ask BRIDGE    "$(L 'Netzwerk-Bridge' 'Network bridge')"                              "vmbr0"
ask CT_IP     "$(L 'IP-Adresse (dhcp oder z. B. 192.168.1.50/24)' 'IP address (dhcp or e.g. 192.168.1.50/24)')" "dhcp"
if [[ "$CT_IP" != "dhcp" ]]; then ask CT_GW "Gateway" "$(ip route | awk '/default/{print $3; exit}')"; fi
ask DEPOT_PASSWORD "$(L 'Passwort fuer das Dashboard (leer = kein Login)' 'Dashboard password (empty = no login)')" "" silent

pct status "$CTID" &>/dev/null && die "$(L "CT $CTID existiert bereits." "CT $CTID already exists.")"
NET="name=eth0,bridge=${BRIDGE},ip=${CT_IP}"
[[ "$CT_IP" != "dhcp" ]] && NET+=",gw=${CT_GW}"
[[ -n "$STORAGE" ]] || die "$(L 'Kein Speicher fuer Container gefunden (STORAGE setzen).' 'No container storage found (set STORAGE).')"
LOGIN=$(if [[ -n "$DEPOT_PASSWORD" ]]; then L 'an' 'on'; else L 'aus' 'off'; fi)
msg "$(L 'Einstellungen' 'Settings'): CT ${CTID} · ${CT_NAME} · ${STORAGE} ${DISK_GB} GB · ${CORES} CPU · ${RAM_MB} MB · ${BRIDGE} · IP ${CT_IP}${CT_GW:+ (GW ${CT_GW})} · Login ${LOGIN}"

# ---------- Debian-Vorlage / template ----------
msg "$(L 'Suche aktuelle Debian-Vorlage ...' 'Looking for the latest Debian template ...')"
pveam update >/dev/null
TEMPLATE=$(pveam available --section system | awk '{print $2}' | grep -E '^debian-13-standard_.*_amd64' | sort -V | tail -1)
[[ -n "$TEMPLATE" ]] || TEMPLATE=$(pveam available --section system | awk '{print $2}' | grep -E '^debian-12-standard_.*_amd64' | sort -V | tail -1)
[[ -n "$TEMPLATE" ]] || die "$(L 'Keine Debian-Vorlage gefunden.' 'No Debian template found.')"
TSTORE="${TEMPLATE_STORAGE:-local}"
if ! pveam list "$TSTORE" | grep -q "$TEMPLATE"; then
  msg "$(L 'Lade' 'Downloading') $TEMPLATE ..."
  pveam download "$TSTORE" "$TEMPLATE" >/dev/null
fi
ok "$(L 'Vorlage' 'Template'): $TEMPLATE"

# ---------- Container ----------
msg "$(L "Lege CT $CTID ($CT_NAME) an ..." "Creating CT $CTID ($CT_NAME) ...")"
pct create "$CTID" "${TSTORE}:vztmpl/${TEMPLATE}" \
  --hostname "$CT_NAME" --cores "$CORES" --memory "$RAM_MB" --swap 512 \
  --rootfs "${STORAGE}:${DISK_GB}" --net0 "$NET" \
  --unprivileged 1 --features nesting=1,keyctl=1 \
  --onboot 1 --ostype debian --timezone host \
  --description "NEON//DEPOT - ${REPO_URL%.git}" >/dev/null
pct start "$CTID"
ok "$(L 'Container laeuft.' 'Container is running.')"

msg "$(L 'Warte auf Netzwerk ...' 'Waiting for network ...')"
for i in $(seq 1 30); do
  pct exec "$CTID" -- getent hosts deb.debian.org &>/dev/null && break
  sleep 2
  [[ $i -eq 30 ]] && die "$(L 'Container hat kein Netzwerk/DNS.' 'Container has no network/DNS.')"
done

# ---------- Docker + App ----------
msg "$(L 'Installiere Docker und NEON//DEPOT (dauert ein paar Minuten) ...' 'Installing Docker and NEON//DEPOT (takes a few minutes) ...')"
pct exec "$CTID" -- env REPO_URL="$REPO_URL" APP_DIR="$APP_DIR" DEPOT_PASSWORD="$DEPOT_PASSWORD" bash -euo pipefail -c '
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get full-upgrade -y -qq
apt-get install -y -qq ca-certificates curl git >/dev/null
. /etc/os-release
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian ${VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
apt-get update -qq
apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin >/dev/null
git clone -q "$REPO_URL" "$APP_DIR"
cd "$APP_DIR"
mkdir -p data
umask 077
printf "DEPOT_PASSWORD=%s\n" "$DEPOT_PASSWORD" > .env
docker compose up -d --build
'

IP=$(pct exec "$CTID" -- hostname -I | awk '{print $1}')
for i in $(seq 1 20); do
  pct exec "$CTID" -- curl -fs localhost/api/health &>/dev/null && break
  sleep 2
done
echo
ok "$(L 'NEON//DEPOT ist bereit' 'NEON//DEPOT is ready'):  ${C}http://${IP}${N}"
if [[ -n "$DEPOT_PASSWORD" ]]; then echo -e "   Login: $(L 'Benutzer' 'user') ${C}depot${N}, $(L 'Passwort wie eingegeben.' 'password as entered.')"; fi
echo -e "   $(L 'Positionen unter ✎ Bearbeiten eintragen (Suche per Name, Kuerzel oder ISIN).' 'Add holdings via ✎ Edit (search by name, ticker or ISIN).')"
echo -e "   $(L 'Sprache oben rechts umschalten: DE / EN.' 'Switch language top right: DE / EN.')"
echo -e "   $(L 'Update spaeter mit' 'Update later with'):"
echo -e "   ${C}bash -c \"\$(curl -fsSL ${RAW_URL})\" -- update ${CTID}${N}"
