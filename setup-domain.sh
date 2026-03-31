#!/bin/bash
# Script to create a Load Balancer for Cloud Run to enable Custom Domains in unsupported regions

# Ignore errors if resources already exist
set +e

# Configuration Variables
PROJECT_ID="seventh-azimuth-488207-k3" # Ensure this matches your gcloud project
SERVICE_NAME="whatsaas"
REGION="asia-south1"

# The domain the user wants to point (can be updated when they run it)
RAW_DOMAIN="https://cnmacademy.in/" 
# Strip https://, http://, and trailing slashes:
DOMAIN_NAME=$(echo "$RAW_DOMAIN" | sed -e 's|^[^/]*//||' -e 's|/.*$||')
LB_NAME="cnm-lb"

echo "============================================="
echo " Creating Global HTTP Load Balancer for Cloud Run"
echo " Project: $PROJECT_ID"
echo " Region: $REGION"
echo "============================================="

# 1. Reserve a Global Static IP Address
echo "Reserving global IP address..."
gcloud compute addresses create whatsaas-ip \
    --network-tier=PREMIUM \
    --ip-version=IPV4 \
    --global \
    --quiet

# 2. Extract the IP Address and tell the user to configure Hostinger DNS
LB_IP=$(gcloud compute addresses describe whatsaas-ip \
    --format="get(address)" \
    --global)

echo "======================================================"
echo " 🚨 CRITICAL DNS STEP 🚨"
echo "======================================================"
echo " Go to your Hostinger Dashboard right now and create an 'A' record:"
echo " Host/Name: @ (or your subdomain)"
echo " Points to: $LB_IP"
echo "======================================================"

# 3. Create a Serverless Network Endpoint Group (NEG)
echo "Creating Serverless NEG..."
gcloud compute network-endpoint-groups create whatsaas-neg \
    --region=$REGION \
    --network-endpoint-type=serverless  \
    --cloud-run-service=$SERVICE_NAME \
    --quiet

# 4. Create the Backend Service
echo "Creating backend service..."
gcloud compute backend-services create $LB_NAME-backend \
    --global \
    --quiet

# 5. Connect the NEG to the Backend Service
echo "Attaching NEG to backend service..."
gcloud compute backend-services add-backend $LB_NAME-backend \
    --global \
    --network-endpoint-group=whatsaas-neg \
    --network-endpoint-group-region=$REGION \
    --quiet

# 6. Create URL Map to route requests
echo "Creating URL map..."
gcloud compute url-maps create $LB_NAME-url-map \
    --default-service=$LB_NAME-backend \
    --quiet

# 7. Create Google-managed SSL Certificate
echo "Requesting SSL certificate for $DOMAIN_NAME..."
gcloud compute ssl-certificates create $LB_NAME-cert \
    --domains=$DOMAIN_NAME \
    --global \
    --quiet

# 8. Create Target HTTPS Proxy
echo "Creating target HTTPS proxy..."
gcloud compute target-https-proxies create $LB_NAME-proxy \
    --ssl-certificates=$LB_NAME-cert \
    --url-map=$LB_NAME-url-map \
    --quiet

# 9. Create Forwarding Rule to link the IP to the Proxy
echo "Creating global forwarding rule..."
gcloud compute forwarding-rules create $LB_NAME-forwarding-rule \
    --address=whatsaas-ip \
    --target-https-proxy=$LB_NAME-proxy \
    --global \
    --ports=443 \
    --quiet

# 10. Optional: HTTP to HTTPS Redirect (Frontend)
echo "Setting up HTTP to HTTPS redirect..."
cat > /tmp/http-redirect.yaml <<EOF
name: $LB_NAME-http-redirect
defaultUrlRedirect:
  redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
  httpsRedirect: True
EOF

gcloud compute url-maps import $LB_NAME-http-redirect \
    --source /tmp/http-redirect.yaml \
    --global \
    --quiet

gcloud compute target-http-proxies create $LB_NAME-http-proxy \
    --url-map=$LB_NAME-http-redirect \
    --quiet

gcloud compute forwarding-rules create $LB_NAME-http-forwarding-rule \
    --address=whatsaas-ip \
    --target-http-proxy=$LB_NAME-http-proxy \
    --global \
    --ports=80 \
    --quiet

echo "============================================="
echo "✅ Load Balancer and SSL Certificate Creation Complete!"
echo "NOTE: It takes 30-60 minutes for Google to provision the SSL certificate."
echo "Your app will be available tightly securely at: https://$DOMAIN_NAME"
echo "- Verify SSL Status: gcloud compute ssl-certificates describe $LB_NAME-cert --global"
echo "============================================="
