#!/usr/bin/env bash
set -euo pipefail

# Install Personal Dashboard read-only VPS agent (binds 127.0.0.1:9410)
INSTALL_DIR="/opt/pd-vps-agent"
ENV_FILE="/etc/pd-vps-agent.env"
SERVICE_FILE="/etc/systemd/system/pd-vps-agent.service"

if [[ $EUID -ne 0 ]]; then
  echo "Run as root: sudo bash install.sh" >&2
  exit 1
fi

mkdir -p "$INSTALL_DIR"
cp -r ./dist "$INSTALL_DIR/"
cp ./package.json "$INSTALL_DIR/"

if [[ ! -f "$ENV_FILE" ]]; then
  TOKEN=$(openssl rand -hex 24)
  cat > "$ENV_FILE" <<EOF
VPS_AGENT_HOST=127.0.0.1
VPS_AGENT_PORT=9410
VPS_AGENT_TOKEN=$TOKEN
VPS_AGENT_SERVICES=nginx,docker,postgresql,redis
EOF
  chmod 600 "$ENV_FILE"
  echo "Generated Bearer token in $ENV_FILE (keep private):"
  echo "  $TOKEN"
fi

cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=Personal Dashboard Read-Only VPS Metrics Agent
After=network.target

[Service]
Type=simple
EnvironmentFile=$ENV_FILE
WorkingDirectory=$INSTALL_DIR
ExecStart=/usr/bin/node $INSTALL_DIR/dist/index.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now pd-vps-agent
echo "Done. Connect safely via SSH tunnel:"
echo "  ssh -N -L 9410:127.0.0.1:9410 user@your-vps"
