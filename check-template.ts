import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

async function check() {
    const token = process.env.META_ACCESS_TOKEN;
    const waba = process.env.WABA_ID;
    const r = await fetch(`https://graph.facebook.com/v19.0/${waba}/message_templates?name=wa_otp_verify`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    console.log(await r.json());
}
check();
