'use client';

import Link from 'next/link';
import { useActionState, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ArrowLeft, MessageCircle, CheckCircle2, ShieldCheck, Mail, Lock, User, Phone, Eye, EyeOff } from 'lucide-react';
import { signIn, signUp, resendSignUpOtp } from '@/app/[locale]/(login)/actions';
import { ActionState } from '@/lib/auth/middleware';
import Logo from '@/components/interface/Logo';
import { useBranding } from '@/providers/branding-provider';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { cn } from '@/lib/utils';

export function Login({ mode = 'signin' }: { mode?: 'signin' | 'signup' }) {
  const t = useTranslations('Auth');
  const router = useRouter();

  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const priceId = searchParams.get('priceId');
  const inviteId = searchParams.get('inviteId');
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    mode === 'signin' ? signIn : signUp,
    { error: '' }
  );

  const { branding } = useBranding();
  const siteName = branding?.name || 'CNM';

  const [showPassword, setShowPassword] = useState(false);

  // OTP verification state
  const [otpValue, setOtpValue] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpPending, setOtpPending] = useState(false);

  // When signup succeeds but user hasn't initiated a WA conversation yet
  const requiresWaStart = (state as any)?.requiresWaStart;
  const waLink = (state as any)?.waLink;
  // When OTP has been sent successfully
  const requiresOtp = (state as any)?.requiresOtp;
  const otpEmail = (state as any)?.email || '';
  const otpWhatsAppNumber = (state as any)?.whatsappNumber || '';

  const [resendCountdown, setResendCountdown] = useState(30);
  const [resendPending, setResendPending] = useState(false);

  useEffect(() => {
    if (requiresOtp && resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [requiresOtp, resendCountdown]);

  async function handleResendOtp() {
    if (resendCountdown > 0 || resendPending) return;
    setResendPending(true);
    setOtpError('');
    try {
      const res = await resendSignUpOtp(otpEmail);
      if (res?.error) setOtpError(res.error);
      else {
        setResendCountdown(30);
        setOtpValue('');
      }
    } catch {
      setOtpError('Failed to resend OTP.');
    } finally {
      setResendPending(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setOtpError('');
    setOtpPending(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpEmail, otp: otpValue })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setOtpError(data.error || 'Invalid or expired OTP. Please try again.');
      } else {
        router.push('/dashboard');
      }
    } catch {
      setOtpError('Something went wrong. Please try again.');
    } finally {
      setOtpPending(false);
    }
  }

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: { opacity: 1, x: 0 }
  };

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center bg-zinc-50 dark:bg-[#0a051a] p-4 overflow-hidden font-sans selection:bg-[var(--brand-primary)] selection:text-white">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden -z-10">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#00000005_1px,transparent_1px),linear-gradient(to_bottom,#00000005_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:32px_32px]"></div>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/4 -left-1/4 w-[600px] h-[600px] blur-[150px] rounded-full opacity-20"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute bottom-1/4 -right-1/4 w-[500px] h-[500px] blur-[150px] rounded-full opacity-20"
          style={{ backgroundColor: 'var(--brand-secondary)' }}
        />
      </div>

      <div className="absolute top-4 left-4 md:top-8 md:left-8 z-50">
        <Link href="/">
          <Button variant="ghost" className="text-zinc-400 hover:text-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/10 transition-all rounded-full px-4">
            <ArrowLeft className="mr-2 h-4 w-4" /> {t('back_to_home')}
          </Button>
        </Link>
      </div>

      <div className="absolute top-4 right-4 md:top-8 md:right-8 z-50">
        <LanguageSwitcher />
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-md"
      >
        <div className="bg-white dark:bg-zinc-950/40 backdrop-blur-2xl border border-black/5 dark:border-zinc-800/50 shadow-[0_20px_50px_rgba(0,0,0,0.1)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)] rounded-[2.5rem] p-8 md:p-10 relative overflow-hidden group">
          <div
            className="absolute top-0 left-0 right-0 h-px shadow-[0_0_15px_var(--brand-primary)]"
            style={{
              background: `linear-gradient(to right, transparent, var(--brand-primary), transparent)`
            }}
          />

          <div className="flex flex-col items-center mb-10">
            <motion.div
              whileHover={{ scale: 1.05, rotate: 5 }}
              className="h-16 w-16 rounded-2xl flex items-center justify-center mb-6 border border-black/5 dark:border-white/10 shadow-inner group-hover:border-black/10 dark:group-hover:border-white/30 transition-all"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, var(--brand-primary) 20%, transparent), color-mix(in srgb, var(--brand-secondary) 20%, transparent))`
              }}
            >
              <Logo showName={false} />
            </motion.div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white text-center leading-tight">
              {mode === 'signin' ? (
                <span className="bg-clip-text text-transparent bg-gradient-to-b from-zinc-900 to-zinc-600 dark:from-white dark:to-white/60">
                  {t('welcome_back')}
                </span>
              ) : (
                <span className="bg-clip-text text-transparent bg-gradient-to-b from-zinc-900 to-zinc-600 dark:from-white dark:to-white/60">
                  {t('create_account')}
                </span>
              )}
            </h1>
            <p className="text-zinc-400 mt-2 text-center text-sm font-medium opacity-80">
              {mode === 'signin' ? t('signin_desc') : t('signup_desc')}
            </p>
          </div>

          <AnimatePresence mode="wait">
            {requiresOtp ? (
              <motion.div
                key="otp"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm text-center space-y-2 backdrop-blur-sm">
                  <CheckCircle2 className="h-6 w-6 mx-auto mb-1 text-emerald-500" />
                  <p className="font-bold">OTP sent to {otpWhatsAppNumber ? `+${otpWhatsAppNumber}` : 'your WhatsApp'}!</p>
                  <p className="text-xs opacity-80">Enter it below to verify your account.</p>
                </div>
                <form className="space-y-5" onSubmit={handleVerifyOtp}>
                  <div className="space-y-3">
                    <Label htmlFor="otp" className="text-zinc-300 font-bold ml-1 text-xs uppercase tracking-widest">Enter OTP</Label>
                    <Input id="otp" name="otp" type="text" inputMode="numeric" maxLength={6} required
                      value={otpValue}
                      onChange={e => setOtpValue(e.target.value)}
                      className="h-14 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-center tracking-[0.5em] text-2xl font-black text-zinc-900 dark:text-white rounded-2xl focus:border-[var(--brand-primary)] focus:shadow-[0_0_10px_var(--brand-primary)]"
                      placeholder="••••••" />
                  </div>
                  {otpError && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-3 rounded-xl bg-red-500/10 text-red-400 text-xs text-center font-bold border border-red-500/20"
                    >
                      {otpError}
                    </motion.div>
                  )}
                  <Button type="submit" className="w-full h-14 rounded-2xl text-base font-bold text-white transition-all bg-[var(--brand-primary)] hover:opacity-90"
                    style={{
                      boxShadow: '0 0 20px color-mix(in srgb, var(--brand-primary) 30%, transparent)'
                    }}
                    disabled={otpPending || resendPending}>
                    {otpPending ? <><Loader2 className="animate-spin mr-2 h-5 w-5" /> Verifying...</> : 'Verify OTP'}
                  </Button>
                  <Button type="button" variant="ghost" className="w-full h-12 rounded-2xl text-sm font-bold text-zinc-400 hover:text-white hover:bg-white/5 transition-all"
                    disabled={resendCountdown > 0 || resendPending || otpPending}
                    onClick={handleResendOtp}>
                    {resendPending ? <><Loader2 className="animate-spin mr-2 h-4 w-4" /> Resending...</> :
                      resendCountdown > 0 ? `Resend OTP in ${resendCountdown}s` : 'Resend OTP'}
                  </Button>
                </form>
              </motion.div>
            ) : requiresWaStart ? (
              <motion.div
                key="wa"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm text-center space-y-3 backdrop-blur-sm">
                  <div className="w-12 h-12 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                    <MessageCircle className="h-6 w-6 text-amber-500" />
                  </div>
                  <p className="font-black text-lg">One quick step needed!</p>
                  <p className="text-[13px] leading-relaxed opacity-90">
                    To verify your WhatsApp number, you need to send us a message first.
                    Click below to open WhatsApp and send <strong>&quot;START&quot;</strong>.
                  </p>
                </div>
                <a href={waLink} target="_blank" rel="noopener noreferrer" className="block">
                  <Button className="w-full h-16 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-black text-lg shadow-[0_0_20px_rgba(37,211,102,0.3)] hover:shadow-[0_0_30px_rgba(37,211,102,0.5)] transition-all gap-3 border-b-4 border-black/20">
                    <MessageCircle className="h-6 w-6" />
                    Open WhatsApp
                  </Button>
                </a>
                <p className="text-center text-xs text-zinc-500 font-bold tracking-tight">
                  After sending the message,{' '}
                  <Link href="/sign-up" className="underline underline-offset-4 decoration-2 text-[var(--brand-primary)] decoration-[var(--brand-primary)]/30 hover:opacity-80">click here to try again</Link>.
                </p>
              </motion.div>
            ) : (
              <form key="form" className="space-y-6" action={formAction}>
                <input type="hidden" name="redirect" value={redirect || ''} />
                <input type="hidden" name="priceId" value={priceId || ''} />
                <input type="hidden" name="inviteId" value={inviteId || ''} />

                <div className="space-y-4">
                  {mode === 'signup' && (
                    <motion.div variants={itemVariants} className="space-y-2">
                      <Label htmlFor="name" className="text-zinc-400 font-bold ml-1 text-[10px] uppercase tracking-widest flex items-center gap-2">
                        <User className="w-3 h-3 text-[var(--brand-primary)]" /> Full Name
                      </Label>
                      <Input id="name" name="name" type="text" autoComplete="name" required maxLength={100}
                        className="h-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[var(--brand-primary)]"
                        placeholder="John Doe" />
                    </motion.div>
                  )}

                  <motion.div variants={itemVariants} className="space-y-2">
                    <Label htmlFor="email" className="text-zinc-400 font-bold ml-1 text-[10px] uppercase tracking-widest flex items-center gap-2">
                      <Mail className="w-3 h-3 text-[var(--brand-primary)]" /> {t('email_label')}
                    </Label>
                    <Input id="email" name="email" type="email" autoComplete="email" required maxLength={50}
                      className="h-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[var(--brand-primary)]"
                      placeholder="name@example.com"
                      defaultValue={state.email} />
                  </motion.div>

                  {mode === 'signup' && (
                    <motion.div variants={itemVariants} className="space-y-2">
                      <Label htmlFor="whatsappNumber" className="text-zinc-400 font-bold ml-1 text-[10px] uppercase tracking-widest flex items-center gap-2">
                        <Phone className="w-3 h-3 text-[var(--brand-primary)]" /> WhatsApp Number
                      </Label>
                      <Input id="whatsappNumber" name="whatsappNumber" type="tel" required maxLength={20}
                        className="h-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[var(--brand-primary)]"
                        placeholder="e.g. 918277815527" />
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-tighter ml-1 opacity-60 italic">Include country code, no &quot;+&quot;</p>
                    </motion.div>
                  )}

                  <motion.div variants={itemVariants} className="space-y-2">
                    <div className="flex items-center justify-between ml-1">
                      <Label htmlFor="password" className="text-zinc-400 font-bold text-[10px] uppercase tracking-widest flex items-center gap-2">
                        <Lock className="w-3 h-3 text-[var(--brand-primary)]" /> {t('password_label')}
                      </Label>
                      {mode === 'signin' && (
                        <Link href="/forgot-password" className="text-[10px] font-bold uppercase tracking-widest opacity-80 hover:opacity-100 transition-all text-[var(--brand-primary)]">
                          {t('forgot_password')}
                        </Link>
                      )}
                    </div>
                    <div className="relative">
                      <Input id="password" name="password" type={showPassword ? "text" : "password"}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      required minLength={8} maxLength={100}
                      className="h-12 pr-12 bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 focus:bg-black/[0.07] dark:focus:bg-white/[0.07] transition-all text-zinc-900 dark:text-white rounded-xl placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-[var(--brand-primary)]"
                      placeholder="••••••••"
                      defaultValue={state.password} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-300 hover:bg-transparent"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </motion.div>
                </div>

                {state?.error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-3 rounded-xl bg-red-500/10 text-red-400 text-xs text-center font-bold border border-red-500/20"
                  >
                    {state.error}
                  </motion.div>
                )}

                <motion.div variants={itemVariants} className="pt-2">
                  <Button type="submit"
                    className="w-full h-14 rounded-2xl text-[17px] font-black text-white hover:opacity-90 transition-all border-b-4 border-black/20 bg-[var(--brand-primary)]"
                    style={{
                      boxShadow: '0 0 20px color-mix(in srgb, var(--brand-primary) 30%, transparent)'
                    }}
                    disabled={pending}>
                    {pending ? (
                      <>
                        <Loader2 className="animate-spin mr-2 h-5 w-5" />
                        {mode === 'signin' ? t('signing_in') : t('creating_account')}
                      </>
                    ) : mode === 'signin' ? t('sign_in') : t('sign_up')}
                  </Button>
                </motion.div>
              </form>
            )}
          </AnimatePresence>

          <motion.div variants={itemVariants} className="mt-8 pt-8 border-t border-black/10 dark:border-white/10 text-center text-sm">
            <span className="text-zinc-500 font-medium">
              {mode === 'signin' ? t('no_account') : t('has_account')}
            </span>
            <Link
              href={`${mode === 'signin' ? '/sign-up' : '/sign-in'}${redirect ? `?redirect=${redirect}` : ''
                }${priceId ? `&priceId=${priceId}` : ''}`}
              className="ml-2 font-bold hover:opacity-80 transition-colors inline-flex items-center gap-1 group/link text-[var(--brand-primary)]"
            >
              {mode === 'signin' ? t('sign_up') : t('sign_in')}
              <span className="group-hover/link:translate-x-1 transition-transform">→</span>
            </Link>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="mt-10 text-center space-y-4"
        >
          <div className="flex items-center justify-center gap-4 text-zinc-600">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest backdrop-blur-sm px-3 py-1.5 rounded-full border border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.02]">
              <ShieldCheck className="w-3 h-3 text-[var(--brand-primary)]" /> Secure Encryption
            </div>
          </div>
          <p className="text-[11px] font-bold text-zinc-600 uppercase tracking-widest opacity-60">
            © {new Date().getFullYear()} {siteName}. {t('rights_reserved')}
          </p>
        </motion.div>
      </motion.div>
    </main>
  );
}