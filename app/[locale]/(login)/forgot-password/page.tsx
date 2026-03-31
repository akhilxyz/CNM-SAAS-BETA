'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import Logo from '@/components/interface/Logo';
import { useBranding } from '@/providers/branding-provider';
import Link from 'next/link';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const { branding } = useBranding();
    const siteName = branding?.name || 'CNM';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');
        setError('');

        try {
            const response = await fetch('/api/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Something went wrong');
            }

            setMessage(data.message || 'Password reset email sent.');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="relative min-h-screen flex flex-col items-center justify-center bg-background p-4 overflow-hidden font-sans">
            <div className="absolute inset-0 -z-10 h-full w-full bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:24px_24px]"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 blur-[120px] -z-10 rounded-full" />

            <div className="absolute top-4 left-4 md:top-8 md:left-8">
                <Link href="/sign-in">
                    <Button variant="ghost" className="pl-0 hover:bg-transparent hover:text-primary transition-colors">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Sign In
                    </Button>
                </Link>
            </div>

            <div className="w-full max-w-md bg-card/80 backdrop-blur-md border border-border/50 shadow-2xl rounded-2xl p-8 animate-in fade-in zoom-in duration-500">
                <div className="flex flex-col items-center mb-8">
                    <div className="h-12 w-12 bg-primary/10 rounded-xl flex items-center justify-center mb-4 shadow-sm">
                        <Logo showName={false} />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground text-center">
                        Reset Password
                    </h1>
                    <p className="text-sm text-muted-foreground mt-2 text-center max-w-xs">
                        Enter your email to receive a new password.
                    </p>
                </div>

                {message ? (
                    <div className="text-center space-y-4 animate-in fade-in slide-in-from-bottom-2">
                        <div className="bg-green-500/10 text-green-600 p-4 rounded-lg border border-green-500/20 flex flex-col items-center gap-2">
                            <CheckCircle2 className="h-8 w-8 text-green-600" />
                            <p className="font-medium">{message}</p>
                        </div>
                        <Link href="/sign-in">
                            <Button className="w-full mt-4">Back to Login</Button>
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                placeholder="name@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className="h-11 bg-background/50 border-border/60 focus:bg-background transition-all"
                            />
                        </div>

                        {error && (
                            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm text-center font-medium border border-destructive/20 animate-in fade-in slide-in-from-top-1">
                                {error}
                            </div>
                        )}

                        <Button
                            type="submit"
                            className="w-full h-11 rounded-full text-base font-medium shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="animate-spin mr-2 h-4 w-4" />
                                    Sending...
                                </>
                            ) : (
                                'Send New Password'
                            )}
                        </Button>
                    </form>
                )}
            </div>

            <div className="mt-8 text-center text-xs text-muted-foreground/60">
                <p>© {new Date().getFullYear()} {siteName}. All rights reserved.</p>
            </div>
        </main>
    );
}
