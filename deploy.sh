#!/bin/bash
# =============================================================
#  WhatsaSaaS EC2 Deployment Script
#  Run this on your EC2 instance (Ubuntu 22.04+ recommended)
# =============================================================

set -e

echo "============================================="
echo "  Step 1: System Update & Dependencies"
echo "============================================="
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx certbot python3-certbot-nginx

# Install Node.js 20
echo "Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install pnpm
echo "Installing pnpm..."
npm install -g pnpm@latest

# Install Docker
echo "Installing Docker..."
sudo apt install -y docker.io docker-compose-plugin
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker $USER

# Install PM2
echo "Installing PM2..."
sudo npm install -g pm2

echo ""
echo "============================================="
echo "  Step 2: Clone & Build the App"
echo "============================================="
echo ""
echo ">> Now do these manually:"
echo ""
echo "  cd /home/ubuntu"
echo "  git clone <YOUR_REPO_URL> whatsaas_ultimate"
echo "  cd whatsaas_ultimate"
echo ""
echo "  # Create your .env file"
echo "  nano .env"
echo ""
echo "  # Install dependencies & build"
echo "  pnpm install"
echo "  pnpm run build"
echo ""
echo "  # Run database migrations"
echo "  pnpm run db:migrate"
echo ""

echo "============================================="
echo "  Step 3: Start the App with PM2"
echo "============================================="
echo ""
echo ">> Run:"
echo "  pm2 start npm --name 'whatsaas' -- start"
echo "  pm2 save"
echo "  pm2 startup  # follow the instructions it prints"
echo ""

echo "============================================="
echo "  Step 4: Start Evolution API"
echo "============================================="
echo ""
echo ">> Run:"
echo "  docker compose -f docker-compose.evolution.yml up -d"
echo ""

echo "============================================="
echo "  Step 5: Configure Nginx (see below)"
echo "============================================="

# Create Nginx config
sudo tee /etc/nginx/sites-available/whatsaas > /dev/null <<'NGINX'
server {
    listen 80;
    server_name YOUR_DOMAIN.com;  # <-- CHANGE THIS

    # Next.js app
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 86400;
    }

    # Evolution API proxy
    location /evolution/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

echo ""
echo ">> IMPORTANT: Edit the Nginx config to add your domain:"
echo "  sudo nano /etc/nginx/sites-available/whatsaas"
echo ""
echo ">> Then enable it:"
echo "  sudo ln -s /etc/nginx/sites-available/whatsaas /etc/nginx/sites-enabled/"
echo "  sudo rm /etc/nginx/sites-enabled/default"
echo "  sudo nginx -t"
echo "  sudo systemctl restart nginx"
echo ""

echo "============================================="
echo "  Step 6: SSL with Let's Encrypt"
echo "============================================="
echo ""
echo ">> Run (replace with your domain):"
echo "  sudo certbot --nginx -d YOUR_DOMAIN.com"
echo ""

echo "============================================="
echo "  Step 7: Open Firewall Ports"
echo "============================================="
echo ""
echo ">> In AWS Console → EC2 → Security Groups, open:"
echo "  - Port 80  (HTTP)"
echo "  - Port 443 (HTTPS)"
echo ""
echo ">> Or via CLI:"
echo "  sudo ufw allow 80"
echo "  sudo ufw allow 443"
echo "  sudo ufw allow 22"
echo "  sudo ufw enable"
echo ""

echo "============================================="
echo "  Step 8: Update .env for Production"
echo "============================================="
echo ""
echo ">> Update these in your .env file:"
echo "  BASE_URL=https://YOUR_DOMAIN.com"
echo "  NEXT_PUBLIC_WEBHOOK_URL=https://YOUR_DOMAIN.com/api/webhook/evolution"
echo "  EVOLUTION_API_URL=http://127.0.0.1:8080"
echo "  NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL=https://YOUR_DOMAIN.com/api/webhook/evolution"
echo ""
echo ">> Then rebuild and restart:"
echo "  pnpm run build"
echo "  pm2 restart whatsaas"
echo ""

echo "============================================="
echo "  ✅ DEPLOYMENT COMPLETE!"
echo "============================================="
echo ""
echo "  Your app: https://YOUR_DOMAIN.com"
echo "  Evolution API: https://YOUR_DOMAIN.com/evolution/"
echo ""
echo "  Useful commands:"
echo "    pm2 logs whatsaas          # View app logs"
echo "    pm2 monit                  # Monitor resources"
echo "    docker logs evolution_api  # Evolution API logs"
echo ""
