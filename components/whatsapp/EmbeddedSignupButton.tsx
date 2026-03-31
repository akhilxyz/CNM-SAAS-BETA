'use client';

import { useState, useEffect, useCallback } from 'react';
import Script from 'next/script';
import { Button } from '@/components/ui/button';
import { Loader2, Smartphone, CheckCircle2, AlarmClock } from 'lucide-react';
import { toast } from 'sonner';

// Optional: set your Meta Embedded Signup Config ID here if you have one configured
// in Meta Developer Portal → Facebook Login for Business → Configurations
const META_CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID || '';

declare global {
    interface Window {
        FB: any;
        fbAsyncInit: () => void;
    }
}

type SignupResult = {
    instanceId: string;
    displayPhoneNumber: string;
    businessName: string;
    webhookUrl: string;
    wabaId: string;
};

interface Props {
    onSuccess: (result: SignupResult) => void;
    metaAppId?: string;
}

export default function EmbeddedSignupButton({ onSuccess, metaAppId }: Props) {
    const [sdkReady, setSdkReady] = useState(false);
    const [loading, setLoading] = useState(false);

    const appId = metaAppId || process.env.NEXT_PUBLIC_META_APP_ID || '';

    const initFB = useCallback(() => {
        if (!window.FB || !appId) return;
        window.FB.init({
            appId,
            autoLogAppEvents: true,
            xfbml: true,
            version: 'v21.0',
        });
        setSdkReady(true);
    }, [appId]);

    useEffect(() => {
        // If SDK already loaded (e.g. navigating back), init immediately
        if (window.FB) {
            initFB();
            return;
        }

        // Set fbAsyncInit before the script tag fires
        window.fbAsyncInit = initFB;

        // Polling fallback in case fbAsyncInit fired before component mounted
        const poll = setInterval(() => {
            if (window.FB) {
                clearInterval(poll);
                initFB();
            }
        }, 300);

        return () => clearInterval(poll);
    }, [initFB]);

    const handleSignup = () => {
        if (!sdkReady || !window.FB) {
            toast.error('Meta SDK not ready. Please wait a moment and try again.');
            return;
        }

        setLoading(true);

        // Safety timeout — reset loading if popup is blocked or no response in 60s
        const timeout = setTimeout(() => {
            setLoading(false);
            toast.error('Connection timed out. The popup may have been blocked or the Meta configuration is invalid. Please try again.');
        }, 60_000);

        // FB.login callback MUST be synchronous — async callbacks are rejected by the SDK
        // with "Expression is of type asyncfunction, not function"
        const processResponse = async (response: any) => {
            clearTimeout(timeout);
            try {
                console.log('[FB.login] Raw response:', JSON.stringify(response));

                if (response.status !== 'connected' || !response.authResponse) {
                    if (response.status === 'unknown') {
                        setLoading(false);
                        return;
                    }
                    const errMsg = response.error?.message || response.authResponse?.errorMessage || `FB status: ${response.status}`;
                    throw new Error(errMsg || 'Not connected to Facebook. Please try again.');
                }

                const { code, accessToken: sdkToken } = response.authResponse;
                const payload = META_CONFIG_ID ? { code } : { accessToken: sdkToken };

                if (!code && !sdkToken) throw new Error('No authorization code or token received from Meta');

                const res = await fetch('/api/whatsapp/embedded-signup', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });
                const data = await res.json();

                if (!res.ok || data.error) {
                    throw new Error(data.error || 'Failed to connect WhatsApp');
                }

                toast.success(`✅ WhatsApp connected: ${data.displayPhoneNumber || data.phoneNumberId}`);
                onSuccess(data as SignupResult);
            } catch (err: any) {
                toast.error(err.message || 'WhatsApp connection failed');
            } finally {
                setLoading(false);
            }
        };

        window.FB.login(
            // Synchronous wrapper — required by FB SDK
            (response: any) => { void processResponse(response); },
            META_CONFIG_ID
                ? {
                    config_id: META_CONFIG_ID,
                    response_type: 'code',
                    override_default_response_type: true,
                    extras: { setup: {}, featureType: '', sessionInfoVersion: '2' },
                }
                : {
                    scope: 'business_management,whatsapp_business_management,whatsapp_business_messaging',
                    return_scopes: true,
                    auth_type: 'rerequest',
                }
        );
    };

    return (
        <>
            {/* Meta SDK script */}
            <Script
                id="facebook-sdk"
                src="https://connect.facebook.net/en_US/sdk.js"
                strategy="afterInteractive"
                onLoad={initFB}
            />

            <Button
                type="button"
                onClick={handleSignup}
                disabled={loading}
                className="w-full bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold gap-2.5 h-11 text-sm"
            >
                {loading ? (
                    <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Connecting WhatsApp…
                    </>
                ) : (
                    <>
                        {/* Official Meta / WhatsApp icon color */}
                        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white" xmlns="http://www.w3.org/2000/svg">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                        </svg>
                        Connect WhatsApp (Official)
                    </>
                )}
            </Button>
            <p className="text-center text-xs text-muted-foreground mt-1.5">
                Powered by Meta Embedded Signup · Configuration ID: {META_CONFIG_ID}
            </p>
        </>
    );
}
