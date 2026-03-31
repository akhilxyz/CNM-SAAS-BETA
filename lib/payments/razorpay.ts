import Razorpay from 'razorpay';
import { getBaseUrl } from './stripe';

// Lazy Proxy: any property access (orders, plans, subscriptions, etc.)
// is forwarded to a freshly created Razorpay instance so runtime env
// vars from Cloud Run are always used instead of build-time empty values.
export const razorpay: Razorpay = new Proxy({} as Razorpay, {
    get(_target, prop: string) {
        const instance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID!,
            key_secret: process.env.RAZORPAY_KEY_SECRET!,
        });
        return (instance as any)[prop];
    },
});

export function getRazorpay(): Razorpay {
    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID!,
        key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
}

export { getBaseUrl };
