import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

async function setupWhatsapp() {
    console.log('Starting WhatsApp Setup...');

    const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
    const WABA_ID = process.env.WABA_ID;
    const TEMPLATE_NAME = 'otp_auth_temp';

    if (!META_ACCESS_TOKEN || !WABA_ID) {
        console.error('❌ Missing META_ACCESS_TOKEN or WABA_ID in .env file.');
        process.exit(1);
    }

    try {
        console.log(`Checking if template '${TEMPLATE_NAME}' exists...`);
        const checkRes = await fetch(`https://graph.facebook.com/v22.0/${WABA_ID}/message_templates?name=${TEMPLATE_NAME}`, {
            headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` }
        });

        const checkData = await checkRes.json();

        if (checkData.data && checkData.data.length > 0) {
            const template = checkData.data[0];
            console.log(`✅ Template '${TEMPLATE_NAME}' already exists! Status: ${template.status}`);
            return;
        }

        console.log(`Template '${TEMPLATE_NAME}' not found. Creating it...`);
        const createRes = await fetch(`https://graph.facebook.com/v22.0/${WABA_ID}/message_templates`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${META_ACCESS_TOKEN}`
            },
            body: JSON.stringify({
                name: TEMPLATE_NAME,
                category: "AUTHENTICATION",
                language: "en_US",
                components: [
                    { type: "BODY", add_security_recommendation: true },
                    { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "Copy code" }] }
                ]
            })
        });

        const createData = await createRes.json();

        if (createRes.ok && createData.id) {
            console.log(`✅ Successfully created template '${TEMPLATE_NAME}'. ID: ${createData.id}`);
            console.log(`Status: ${createData.status || 'PENDING'}. It is usually auto-approved within seconds.`);
        } else {
            console.error(`❌ Failed to create template.`);
            console.error(JSON.stringify(createData, null, 2));
        }

    } catch (e) {
        console.error('❌ Error during setup:', e);
    }
}

setupWhatsapp();
