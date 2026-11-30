#!/usr/bin/env bash
# NEON//DEPOT - Installer fuer Proxmox VE
# Legt einen unprivilegierten Debian-LXC mit Docker an und startet das Dashboard darin.
#
#   Installieren:  bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)"
#   Aktualisieren: bash -c "$(curl -fsSL https://raw.githubusercontent.com/yps008/neon-depot/main/install.sh)" -- update <CTID>
#
# Alle Werte lassen sich vorab per Umgebungsvariable setzen (dann ohne Rueckfrage), z. B.:
#   CTID=120 CT_IP=192.168.1.50/24 CT_GW=192.168.1.1 bash install.sh
set -euo pipefail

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
ask()  { # ask VAR "Frage" "Standard"
  local var=$1 q=$2 def=$3 val
  if [[ -n "${!var:-}" ]]; then return; fi
  if [[ -t 0 ]]; then read -rp "$(echo -e "${P}?${N} $q [${def}]: ")" val || true; fi
  printf -v "$var" '%s' "${val:-$def}"
}

[[ $EUID -eq 0 ]] || die "Bitte als root auf dem Proxmox-Host ausfuehren."
command -v pct >/dev/null || die "pct nicht gefunden - das Script laeuft nur auf einem Proxmox-VE-Host."

# ---------- Update-Modus ----------
if [[ "${1:-}" == "update" ]]; then
  CTID="${2:-${CTID:-}}"
  [[ -n "$CTID" ]] || die "Aufruf: bash -c \"\$(curl -fsSL $RAW_URL)\" -- update <CTID>"
  msg "Aktualisiere NEON//DEPOT in CT $CTID ..."
  pct exec "$CTID" -- bash -c "cd $APP_DIR && git pull --ff-only && docker compose up -d --build && docker image prune -f >/dev/null"
  ok "Aktualisiert. Deine Daten in $APP_DIR/data bleiben erhalten."
  exit 0
fi

echo -e "${C}
  _  _ ___ ___  _  _   __  __  ___  ___ ___  ___ _____
 | \\| | __/ _ \\| \\| | / / / / |   \\| __| _ \\/ _ \\_   _|
 | .\` | _| (_) | .\` |/ / / /  | |) | _||  _/ (_) || |
 |_|\\_|___\\___/|_|\\_/_/ /_/   |___/|___|_|  \\___/ |_|
${N}  Portfolio-Dashboard fuer Proxmox · nur Anzeige, keine Anlageberatung
"

# ---------- Einstellungen ----------
NEXTID=$(pvesh get /cluster/nextid)
DEF_STORAGE=$(pvesm status -content rootdir 2>/dev/null | awk 'NR>1 && $3=="active"{print $1}' | grep -x local-lvm || pvesm status -content rootdir | awk 'NR>1 && $3=="active"{print $1; exit}')
ask CTID      "Container-ID"                          "$NEXTID"
ask CT_NAME   "Hostname"                              "neon-depot"
ask STORAGE   "Speicher fuer die Container-Platte"    "$DEF_STORAGE"
ask DISK_GB   "Plattengroesse in GB"                  "4"
ask CORES     "CPU-Kerne"                             "1"
ask RAM_MB    "RAM in MB"                             "512"
ask BRIDGE    "Netzwerk-Bridge"                       "vmbr0"
ask CT_IP     "IP-Adresse (dhcp oder z. B. 192.168.1.50/24)" "dhcp"
if [[ "$CT_IP" != "dhcp" ]]; then ask CT_GW "Gateway" "$(ip route | awk '/default/{print $3; exit}')"; fi
ask DEPOT_PASSWORD "Passwort fuer das Dashboard (leer = kein Login)" ""

pct status "$CTID" &>/dev/null && die "CT $CTID existiert bereits."
NET="name=eth0,bridge=${BRIDGE},ip=${CT_IP}"
[[ "$CT_IP" != "dhcp" ]] && NET+=",gw=${CT_GW}"

# ---------- Debian-Vorlage ----------
msg "Suche aktuelle Debian-Vorlage ..."
pveam update >/dev/null
TEMPLATE=$(pveam available --section system | awk '{print $2}' | grep -E '^debian-13-standard_.*_amd64' | sort -V | tail -1)
[[ -n "$TEMPLATE" ]] || TEMPLATE=$(pveam available --section system | awk '{print $2}' | grep -E '^debian-12-standard_.*_amd64' | sort -V | tail -1)
[[ -n "$TEMPLATE" ]] || die "Keine Debian-Vorlage gefunden."
TSTORE="${TEMPLATE_STORAGE:-local}"
if ! pveam list "$TSTORE" | grep -q "$TEMPLATE"; then
  msg "Lade $TEMPLATE ..."
  pveam download "$TSTORE" "$TEMPLATE" >/dev/null
fi
ok "Vorlage: $TEMPLATE"

# ---------- Container ----------
msg "Lege CT $CTID ($CT_NAME) an ..."
pct create "$CTID" "${TSTORE}:vztmpl/${TEMPLATE}" \
  --hostname "$CT_NAME" --cores "$CORES" --memory "$RAM_MB" --swap 512 \
  --rootfs "${STORAGE}:${DISK_GB}" --net0 "$NET" \
  --unprivileged 1 --features nesting=1,keyctl=1 \
  --onboot 1 --ostype debian --timezone host \
  --description "NEON//DEPOT - ${REPO_URL%.git}" >/dev/null
pct start "$CTID"
ok "Container laeuft."

msg "Warte auf Netzwerk ..."
for i in $(seq 1 30); do
  pct exec "$CTID" -- getent hosts deb.debian.org &>/dev/null && break
  sleep 2
  [[ $i -eq 30 ]] && die "Container hat kein Netzwerk/DNS."
done

# ---------- Docker + App im Container ----------
msg "Installiere Docker und NEON//DEPOT (dauert ein paar Minuten) ..."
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
ok "NEON//DEPOT ist bereit:  ${C}http://${IP}${N}"
[[ -n "$DEPOT_PASSWORD" ]] && echo -e "   Login: Benutzer ${C}depot${N}, Passwort wie eingegeben."
echo -e "   Positionen unter ✎ Bearbeiten eintragen (Suche per Name, Kuerzel oder ISIN)."
echo -e "   Update spaeter mit:"
echo -e "   ${C}bash -c \"\$(curl -fsSL ${RAW_URL})\" -- update ${CTID}${N}"
