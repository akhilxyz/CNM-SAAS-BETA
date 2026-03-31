#!/bin/bash
# =============================================================
#  WhatsaSaaS — Google Cloud Run Deployment Script
#  
#  Prerequisites:
#    1. gcloud CLI installed & authenticated (gcloud auth login)
#    2. A GCP project set (gcloud config set project YOUR_PROJECT)
#    3. APIs enabled (see setup section below)
# =============================================================

set -e

# ─── Configuration ────────────────────────────────────────────
PROJECT_ID=$(gcloud config get-value project 2>/dev/null)
REGION="asia-south1"
SERVICE_NAME="whatsaas"
REPO_NAME="whatsaas-repo"
IMAGE_NAME="whatsaas"
IMAGE_TAG="latest"
FULL_IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/${IMAGE_NAME}:${IMAGE_TAG}"

# ─── Colors ───────────────────────────────────────────────────
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo -e "${CYAN}=============================================${NC}"
echo -e "${CYAN}  WhatsaSaaS → Google Cloud Run Deployment${NC}"
echo -e "${CYAN}=============================================${NC}"
echo ""

if [ -z "$PROJECT_ID" ]; then
  echo -e "${RED}Error: No GCP project set.${NC}"
  echo "Run: gcloud config set project YOUR_PROJECT_ID"
  exit 1
fi

echo -e "${GREEN}Project:${NC}  $PROJECT_ID"
echo -e "${GREEN}Region:${NC}   $REGION"
echo -e "${GREEN}Service:${NC}  $SERVICE_NAME"
echo ""

# ─── Step 1: Enable Required APIs ────────────────────────────
echo -e "${YELLOW}Step 1: Enabling required GCP APIs...${NC}"
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  --quiet

echo -e "${GREEN}✓ APIs enabled${NC}"
echo ""

# ─── Step 2: Create Artifact Registry (if not exists) ─────────
echo -e "${YELLOW}Step 2: Setting up Artifact Registry...${NC}"
if ! gcloud artifacts repositories describe $REPO_NAME --location=$REGION &>/dev/null; then
  gcloud artifacts repositories create $REPO_NAME \
    --repository-format=docker \
    --location=$REGION \
    --description="WhatsaSaaS Docker images" \
    --quiet
  echo -e "${GREEN}✓ Repository created${NC}"
else
  echo -e "${GREEN}✓ Repository already exists${NC}"
fi
echo ""

# ─── Step 3: Load environment variables ──────────────────────
echo -e "${YELLOW}Step 3: Loading environment variables...${NC}"
if [ ! -f .env ]; then
  echo -e "${RED}Error: .env file not found!${NC}"
  echo "Create a .env file with your production values."
  echo "See .env.example for reference."
  exit 1
fi

# Parse .env file safely (handles special chars like & in URLs)
while IFS='=' read -r key value || [ -n "$key" ]; do
  # Skip comments and empty lines
  [[ "$key" =~ ^#.*$ || -z "$key" ]] && continue
  # Remove surrounding quotes if present
  value="${value%\"}"
  value="${value#\"}"
  value="${value%\'}"
  value="${value#\'}"
  export "$key=$value"
done < .env

echo -e "${GREEN}✓ Environment variables loaded${NC}"
echo ""

# ─── Step 4: Build Docker image with Cloud Build ─────────────
echo -e "${YELLOW}Step 4: Building Docker image with Cloud Build...${NC}"
echo -e "  (This may take 3-5 minutes on first build)"
echo ""

# Create a temporary cloudbuild config that passes build args
PROD_DB_URL="postgresql://neondb_owner:npg_fTxt0bQz4Vun@ep-weathered-wind-a1pt99wx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

cat > /tmp/cloudbuild-whatsaas.yaml <<EOF
steps:
  - name: 'node:20-alpine'
    entrypoint: 'sh'
    args:
      - '-c'
      - 'npm install -g pnpm && pnpm install --frozen-lockfile && POSTGRES_URL="\$\$POSTGRES_URL" npx drizzle-kit migrate'
    env:
      - 'POSTGRES_URL=${PROD_DB_URL}'
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '--build-arg=POSTGRES_URL=${POSTGRES_URL}'
      - '--build-arg=STRIPE_SECRET_KEY=${STRIPE_SECRET_KEY}'
      - '--build-arg=AUTH_SECRET=${AUTH_SECRET}'
      - '--build-arg=BASE_URL=${BASE_URL}'
      - '--build-arg=NEXT_PUBLIC_WEBHOOK_URL=${NEXT_PUBLIC_WEBHOOK_URL}'
      - '--build-arg=NEXT_PUBLIC_PUSHER_KEY=${NEXT_PUBLIC_PUSHER_KEY}'
      - '--build-arg=NEXT_PUBLIC_PUSHER_CLUSTER=${NEXT_PUBLIC_PUSHER_CLUSTER}'
      - '--build-arg=NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL=${NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL}'
      - '--build-arg=NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN=${NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN}'
      - '--build-arg=NEXT_PUBLIC_RAZORPAY_KEY_ID=${NEXT_PUBLIC_RAZORPAY_KEY_ID}'
      - '--build-arg=RAZORPAY_KEY_ID=${RAZORPAY_KEY_ID}'
      - '--build-arg=RAZORPAY_KEY_SECRET=${RAZORPAY_KEY_SECRET}'
      - '--build-arg=CRON_SECRET=${CRON_SECRET}'
      - '--build-arg=META_APP_ID=${META_APP_ID}'
      - '--build-arg=META_APP_SECRET=${META_APP_SECRET}'
      - '--build-arg=NEXT_PUBLIC_META_APP_ID=${NEXT_PUBLIC_META_APP_ID}'
      - '--build-arg=PHONE_NUMBER_ID=${PHONE_NUMBER_ID}'
      - '--build-arg=WABA_ID=${WABA_ID}'
      - '--build-arg=META_ACCESS_TOKEN=${META_ACCESS_TOKEN}'
      - '--build-arg=ENCRYPTION_KEY=${ENCRYPTION_KEY}'
      - '--build-arg=NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}'
      - '--build-arg=NEXT_PUBLIC_META_CONFIG_ID=${NEXT_PUBLIC_META_CONFIG_ID}'
      - '-t'
      - '${FULL_IMAGE}'
      - '.'
  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', '${FULL_IMAGE}']
images:
  - '${FULL_IMAGE}'
EOF

gcloud builds submit \
  --config=/tmp/cloudbuild-whatsaas.yaml \
  --timeout=1200 \
  --quiet

echo ""
echo -e "${GREEN}✓ Image built and pushed: ${FULL_IMAGE}${NC}"
echo ""

# ─── Step 5: Deploy to Cloud Run ─────────────────────────────
echo -e "${YELLOW}Step 5: Deploying to Cloud Run...${NC}"
echo ""

PROD_DB_URL="postgresql://neondb_owner:npg_fTxt0bQz4Vun@ep-weathered-wind-a1pt99wx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

gcloud run deploy $SERVICE_NAME \
  --image="${FULL_IMAGE}" \
  --region=$REGION \
  --platform=managed \
  --port=3000 \
  --memory=1Gi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=3 \
  --timeout=300 \
  --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production" \
  --set-env-vars="POSTGRES_URL=${PROD_DB_URL}" \
  --set-env-vars="STRIPE_SECRET_KEY=${STRIPE_SECRET_KEY}" \
  --set-env-vars="STRIPE_WEBHOOK_SECRET=${STRIPE_WEBHOOK_SECRET}" \
  --set-env-vars="AUTH_SECRET=${AUTH_SECRET}" \
  --set-env-vars="BASE_URL=${BASE_URL}" \
  --set-env-vars="NEXT_PUBLIC_WEBHOOK_URL=${NEXT_PUBLIC_WEBHOOK_URL}" \
  --set-env-vars="RESEND_API_KEY=${RESEND_API_KEY}" \
  --set-env-vars="PUSHER_APP_ID=${PUSHER_APP_ID}" \
  --set-env-vars="NEXT_PUBLIC_PUSHER_KEY=${NEXT_PUBLIC_PUSHER_KEY}" \
  --set-env-vars="PUSHER_SECRET=${PUSHER_SECRET}" \
  --set-env-vars="NEXT_PUBLIC_PUSHER_CLUSTER=${NEXT_PUBLIC_PUSHER_CLUSTER}" \
  --set-env-vars="EVOLUTION_API_URL=${EVOLUTION_API_URL}" \
  --set-env-vars="EVOLUTION_DB_URL=${EVOLUTION_DB_URL}" \
  --set-env-vars="NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL=${NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL}" \
  --set-env-vars="NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN=${NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN}" \
  --set-env-vars="AUTHENTICATION_API_KEY=${AUTHENTICATION_API_KEY}" \
  --set-env-vars="NEXT_PUBLIC_RAZORPAY_KEY_ID=${NEXT_PUBLIC_RAZORPAY_KEY_ID}" \
  --set-env-vars="RAZORPAY_KEY_ID=${RAZORPAY_KEY_ID}" \
  --set-env-vars="RAZORPAY_KEY_SECRET=${RAZORPAY_KEY_SECRET}" \
  --set-env-vars="CRON_SECRET=${CRON_SECRET}" \
  --set-env-vars="GCS_PROJECT_ID=${GCS_PROJECT_ID}" \
  --set-env-vars="GCS_CLIENT_EMAIL=${GCS_CLIENT_EMAIL}" \
  --set-env-vars="GCS_BUCKET_NAME=${GCS_BUCKET_NAME}" \
  --set-env-vars="META_APP_ID=${META_APP_ID}" \
  --set-env-vars="META_APP_SECRET=${META_APP_SECRET}" \
  --set-env-vars="NEXT_PUBLIC_META_APP_ID=${NEXT_PUBLIC_META_APP_ID}" \
  --set-env-vars="PHONE_NUMBER_ID=${PHONE_NUMBER_ID}" \
  --set-env-vars="WABA_ID=${WABA_ID}" \
  --set-env-vars="META_ACCESS_TOKEN=${META_ACCESS_TOKEN}" \
  --set-env-vars="ENCRYPTION_KEY=${ENCRYPTION_KEY}" \
  --set-env-vars="NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}" \
  --set-env-vars="NEXT_PUBLIC_META_CONFIG_ID=${NEXT_PUBLIC_META_CONFIG_ID}" \
  --quiet

echo ""
echo -e "${GREEN}✓ Deployed successfully!${NC}"
echo ""

# ─── Step 6: Get the service URL ─────────────────────────────
SERVICE_URL=$(gcloud run services describe $SERVICE_NAME --region=$REGION --format='value(status.url)')

echo -e "${CYAN}=============================================${NC}"
echo -e "${CYAN}  ✅ DEPLOYMENT COMPLETE!${NC}"
echo -e "${CYAN}=============================================${NC}"
echo ""
echo -e "  ${GREEN}App URL:${NC}  $SERVICE_URL"
echo ""
echo -e "${YELLOW}  ⚠ IMPORTANT — Update your .env:${NC}"
echo -e "    BASE_URL=${SERVICE_URL}"
echo -e "    NEXT_PUBLIC_WEBHOOK_URL=${SERVICE_URL}/api/webhook/evolution"
echo -e "    NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL=${SERVICE_URL}/api/webhook/evolution"
echo ""
echo -e "  Then re-run this script to apply the updated URLs."
echo ""
echo -e "  ${CYAN}Useful commands:${NC}"
echo -e "    gcloud run logs read --service=$SERVICE_NAME --region=$REGION"
echo -e "    gcloud run services describe $SERVICE_NAME --region=$REGION"
echo -e "    gcloud run revisions list --service=$SERVICE_NAME --region=$REGION"
echo ""

# ─── Deploy Evolution API (optional) ─────────────────────────
echo -e "${YELLOW}Would you like to deploy Evolution API too? (y/n)${NC}"
read -r DEPLOY_EVOLUTION

if [[ "$DEPLOY_EVOLUTION" =~ ^[Yy]$ ]]; then
  echo ""
  echo -e "${YELLOW}Deploying Evolution API to Cloud Run...${NC}"
  
  EVOLUTION_SERVICE_URL=$(gcloud run deploy evolution-api \
    --image=atendai/evolution-api:v2.1.1 \
    --region=$REGION \
    --platform=managed \
    --port=8080 \
    --memory=1Gi \
    --cpu=1 \
    --min-instances=1 \
    --max-instances=2 \
    --cpu-boost \
    --allow-unauthenticated \
    --set-env-vars="SERVER_TYPE=http,SERVER_PORT=8080,SERVER_URL=https://evolution-api,AUTHENTICATION_API_KEY=${AUTHENTICATION_API_KEY},AUTHENTICATION_EXPOSE_IN_FETCH_INSTANCES=true,DATABASE_ENABLED=true,DATABASE_PROVIDER=postgresql,DATABASE_CONNECTION_CLIENT_NAME=evolution_api,CACHE_REDIS_ENABLED=false" \
    --set-env-vars="DATABASE_CONNECTION_URI=${PROD_DB_URL}&schema=evolution" \
    --quiet \
    --format='value(status.url)')

  echo ""
  echo -e "${GREEN}✓ Evolution API deployed!${NC}"
  echo -e "  ${GREEN}Evolution URL:${NC}  $EVOLUTION_SERVICE_URL"
  echo ""
  echo -e "${YELLOW}  ⚠ Update your .env:${NC}"
  echo -e "    EVOLUTION_API_URL=${EVOLUTION_SERVICE_URL}"
  echo ""
fi
