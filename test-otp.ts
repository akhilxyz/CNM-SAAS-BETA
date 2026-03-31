import { sendWhatsappOtp } from './lib/whatsapp-otp';
import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

async function testOtp() {
    const num = '918278815527'; // Without +
    console.log('Sending test OTP to', num);
    const otp = '123456';

    const success = await sendWhatsappOtp(num, otp);
    console.log('Result:', success ? 'Success' : 'Failed');
}

testOtp();
