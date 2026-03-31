export type OtpResult =
    | { success: true }
    | { success: false; requiresWaStart: true; waLink: string; error: string }
    | { success: false; requiresWaStart?: false; error: string };

export async function sendWhatsappOtp(whatsappNumber: string, otp: string): Promise<OtpResult> {
    const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
    const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
    const WABA_ID = process.env.WABA_ID;

    if (!META_ACCESS_TOKEN || !PHONE_NUMBER_ID || !WABA_ID) {
        console.error("Missing Meta WhatsApp Cloud API credentials in .env");
        return { success: false, error: "WhatsApp service is not configured." };
    }

    try {
        const sendPayload = {
            messaging_product: "whatsapp",
            to: whatsappNumber,
            type: "template",
            template: {
                name: "otp_auth_temp",
                language: { code: "en_US" },
                components: [
                    { type: "body", parameters: [{ type: "text", text: otp }] },
                    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: otp }] }
                ]
            }
        };

        let sendRes = await fetch(
            `https://graph.facebook.com/v22.0/${PHONE_NUMBER_ID}/messages`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${META_ACCESS_TOKEN}`
                },
                body: JSON.stringify(sendPayload)
            }
        );

        let result = await sendRes.json();

        // If template doesn't exist, Graph API returns error code 132001, 132005, or 132015.
        // We catch template missing errors and try to create the template, then retry sending.
        const errorSubcode = result?.error?.error_subcode;
        if (!sendRes.ok && (errorSubcode === 132001 || errorSubcode === 132005 || errorSubcode === 132015 || (result.error?.message && result.error.message.includes('template')))) {
            console.log("OTP template missing. Creating 'otp_auth_temp'...");

            await fetch(`https://graph.facebook.com/v22.0/${WABA_ID}/message_templates`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${META_ACCESS_TOKEN}`
                },
                body: JSON.stringify({
                    name: "otp_auth_temp",
                    category: "AUTHENTICATION",
                    language: "en_US",
                    components: [
                        { type: "BODY", add_security_recommendation: true },
                        { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "Copy code" }] }
                    ]
                })
            });

            // Wait 2 seconds for Meta to process the auto-approval
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Retry sending OTP template
            sendRes = await fetch(
                `https://graph.facebook.com/v22.0/${PHONE_NUMBER_ID}/messages`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${META_ACCESS_TOKEN}`
                    },
                    body: JSON.stringify(sendPayload)
                }
            );
            result = await sendRes.json();
        }

        if (!sendRes.ok) {
            const errorCode = result?.error?.code;

            // #131047 = re-engagement window: user has not messaged us within 24 hrs
            if (errorCode === 131047) {
                let businessPhone = '';
                // Fetch the actual phone number from Meta to build the wa.me link
                try {
                    const phoneRes = await fetch(`https://graph.facebook.com/v22.0/${PHONE_NUMBER_ID}`, {
                        headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` }
                    });
                    const phoneData = await phoneRes.json();
                    if (phoneData.display_phone_number) {
                        businessPhone = phoneData.display_phone_number.replace(/\D/g, '');
                    }
                } catch (e) {
                    console.error('Failed to fetch business phone number', e);
                }

                const waLink = `https://wa.me/${businessPhone}?text=START`;
                return {
                    success: false,
                    requiresWaStart: true,
                    waLink,
                    error: "Please send us a WhatsApp message first so we can verify your number."
                };
            }

            console.error("Failed to send OTP via WhatsApp:", JSON.stringify(result));
            return { success: false, error: result?.error?.message || "Failed to send OTP." };
        }

        console.log("OTP sent successfully:", result.messages?.[0]?.id);
        return { success: true };
    } catch (error) {
        console.error("Error in sendWhatsappOtp:", error);
        return { success: false, error: "Internal error sending OTP." };
    }
}