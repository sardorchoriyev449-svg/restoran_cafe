#!/usr/bin/env bash
# Serverda ishlaydi (Ubuntu 22.04 yoki 24.04, root). Uni qo'lda chaqirish shart emas: scripts/deploy.mjs o'zi ishga tushiradi.
# Yangi nusxa alohida papkada quriladi. Qurilmasa yoki ishlamasa, eskisi ishlayveradi.
set -euo pipefail
DOMAIN=${1:?Domen yozilmagan}
IN=/opt/kafe/in HOME_DIR=/opt/kafe NEW=/opt/kafe/releases/$(date +%Y%m%d-%H%M%S)
say() { printf '\n== %s\n' "$*"; }
export DEBIAN_FRONTEND=noninteractive

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]; then
  say "Node.js o'rnatilmoqda"
  apt-get update -q && apt-get install -yq curl ca-certificates gnupg
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -yq nodejs
fi
if ! command -v caddy >/dev/null; then
  say "Caddy (https) o'rnatilmoqda"
  apt-get install -yq debian-keyring debian-archive-keyring apt-transport-https curl gnupg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get install -yq caddy
fi
# Kichik serverda qurish paytida xotira yetishi uchun
if [ "$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)" -lt 3500 ] && [ -z "$(swapon --noheadings)" ]; then
  say "Qo'shimcha xotira (swap) yoqilmoqda"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

id kafe >/dev/null 2>&1 || useradd --system --home-dir "$HOME_DIR" --shell /usr/sbin/nologin kafe
mkdir -p "$HOME_DIR"/{releases,backup}
# Sozlama va baza faqat birinchi marta ko'chiriladi: serverdagi buyurtmalar hech qachon ustidan yozilmaydi
[ -f "$HOME_DIR/.env" ] || { [ -f "$IN/.env" ] || { echo "Serverda .env yo'q. Birinchi marta --birinchi bilan joylang"; exit 1; }; mv "$IN/.env" "$HOME_DIR/.env"; }
[ -d "$HOME_DIR/data" ] || { if [ -d "$IN/data" ]; then mv "$IN/data" "$HOME_DIR/data"; else mkdir "$HOME_DIR/data"; fi; }
rm -rf "$IN/.env" "$IN/data"
sed -i 's/\r$//' "$HOME_DIR/.env"
if grep -q '^PUBLIC_URL=' "$HOME_DIR/.env"; then sed -i "s#^PUBLIC_URL=.*#PUBLIC_URL=https://$DOMAIN#" "$HOME_DIR/.env"; else printf '\nPUBLIC_URL=https://%s\n' "$DOMAIN" >> "$HOME_DIR/.env"; fi
mv "$IN" "$NEW"
ln -s "$HOME_DIR/.env" "$NEW/.env"
chown -R kafe:kafe "$HOME_DIR"
chmod 600 "$HOME_DIR/.env"; chmod 700 "$HOME_DIR/data" "$HOME_DIR/backup"

say "Sayt qurilmoqda (bir necha daqiqa)"
cd "$NEW"
runuser -u kafe -- env HOME="$HOME_DIR" npm ci --no-audit --no-fund
runuser -u kafe -- env HOME="$HOME_DIR" NEXT_TELEMETRY_DISABLED=1 npm run build

unit() { # nomi, tavsifi, papkasi, buyrug'i
  cat > "/etc/systemd/system/$1.service" <<U
[Unit]
Description=$2
After=network-online.target
Wants=network-online.target
[Service]
User=kafe
WorkingDirectory=$HOME_DIR/current/$3
Environment=NODE_ENV=production DATA_DIR=$HOME_DIR/data NEXT_TELEMETRY_DISABLED=1
ExecStart=/usr/bin/node $4
Restart=always
RestartSec=2
TimeoutStopSec=15
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$HOME_DIR
[Install]
WantedBy=multi-user.target
U
}
unit kafe-api 'Kafe: API va Telegram bot' apps/api dist/main.js
unit kafe-web 'Kafe: sayt' apps/web "$HOME_DIR/current/node_modules/next/dist/bin/next start -p 3000 -H 127.0.0.1"
cat > /etc/systemd/system/kafe-backup.service <<U
[Unit]
Description=Kafe: baza va rasmlarning zaxira nusxasi
[Service]
Type=oneshot
User=kafe
Environment=DATA_DIR=$HOME_DIR/data BACKUP_DIR=$HOME_DIR/backup
ExecStart=/usr/bin/node $HOME_DIR/current/scripts/backup.mjs
U
cat > /etc/systemd/system/kafe-backup.timer <<U
[Unit]
Description=Kafe: har kecha zaxira nusxa
[Timer]
OnCalendar=*-*-* 22:30:00 UTC
Persistent=true
[Install]
WantedBy=timers.target
U
cat > /etc/caddy/Caddyfile <<C
$DOMAIN {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
C

works() { for _ in $(seq 40); do curl -fsS -m 5 http://127.0.0.1:3000/naqsh >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }
start() { systemctl daemon-reload; systemctl enable -q kafe-api kafe-web kafe-backup.timer; systemctl restart kafe-api kafe-web; systemctl start kafe-backup.timer; }
say "Ishga tushirilmoqda"
OLD=$(readlink -f "$HOME_DIR/current" || true)
[ -f "$OLD/scripts/backup.mjs" ] && [ -f "$HOME_DIR/data/kafe.sqlite" ] && systemctl start kafe-backup.service || true
ln -sfn "$NEW" "$HOME_DIR/current"
start
if ! works; then
  journalctl -u kafe-api -u kafe-web -n 40 --no-pager
  if [ -d "$OLD" ] && [ "$OLD" != "$HOME_DIR/current" ]; then ln -sfn "$OLD" "$HOME_DIR/current"; start; echo "Yangi nusxa ishlamadi, eskisi qaytarildi"; fi
  exit 1
fi
caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1 && systemctl reload-or-restart caddy
ls -1dt "$HOME_DIR"/releases/* | tail -n +4 | xargs -r rm -rf

IP=$(curl -4fsS -m 10 https://api.ipify.org || true); DNS=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)
if [ -n "$IP" ] && [ "$IP" != "$DNS" ]; then say "Sayt serverda ishlayapti, lekin $DOMAIN hali bu serverga qaramaydi. Domen sozlamasida A yozuviga $IP ni yozing (hozir: ${DNS:-topilmadi})"
else say "Tayyor: https://$DOMAIN"; fi
