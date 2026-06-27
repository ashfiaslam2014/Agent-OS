#!/bin/bash
# Agent Hub — Host Deployment Script
# Run this on the HOST (not inside Docker) to set up Caddy + systemd
#
# Usage:
#   chmod +x deploy/deploy-host.sh
#   sudo ./deploy/deploy-host.sh

set -e

echo "=== Agent Hub Host Deployment ==="

# 1. Install Caddy
echo ">>> Installing Caddy..."
if ! command -v caddy &> /dev/null; then
    apt-get update -qq
    apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https curl
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -qq
    apt-get install -y -qq caddy
    echo ">>> Caddy installed."
else
    echo ">>> Caddy already installed."
fi

# 2. Configure Caddy
echo ">>> Configuring Caddy..."
cp deploy/Caddyfile /etc/caddy/Caddyfile
systemctl restart caddy || systemctl start caddy
systemctl enable caddy
echo ">>> Caddy configured and restarted."

# 3. Install systemd service
echo ">>> Installing systemd service..."
cp deploy/agent-hub.service /etc/systemd/system/agent-hub.service
systemctl daemon-reload
systemctl enable agent-hub
systemctl restart agent-hub || systemctl start agent-hub
echo ">>> systemd service installed and started."

# 4. Check status
echo ""
echo "=== Status ==="
echo "Caddy: $(systemctl is-active caddy)"
echo "Agent Hub: $(systemctl is-active agent-hub)"
echo ""
echo "Agent Hub URL: https://www.ashketchum.online"
echo "Local URL: http://localhost:3001"
