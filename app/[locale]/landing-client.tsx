'use client';

import { motion, useAnimationFrame } from 'framer-motion';
import { useRef, useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import {
    Sun, Moon, User, ArrowRight, Zap, MessageSquare, Play, Star, Menu, X,
    Bot, Target, BarChart3, Bell, Shield, CheckCircle2, ChevronDown, ChevronUp,
    Workflow, Globe, TrendingUp, Users, Award, HeartHandshake
} from 'lucide-react';
import Link from 'next/link';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingFooter } from '@/components/landing/LandingFooter';

/* ─── Floating wrapper ─── */
function Float({ children, delay = 0, amplitude = 8 }: {
    children: React.ReactNode; delay?: number; amplitude?: number;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useAnimationFrame((t) => {
        if (ref.current) {
            const y = Math.sin((t / 1000 + delay) * 0.75) * amplitude;
            ref.current.style.transform = `translateY(${y}px)`;
        }
    });
    return <div ref={ref}>{children}</div>;
}

/* ─── Section wrapper ─── */
function Section({ id, className = '', children }: { id?: string; className?: string; children: React.ReactNode }) {
    return (
        <section id={id} className={`py-20 lg:py-28 px-6 lg:px-16 max-w-[1400px] mx-auto ${className}`}>
            {children}
        </section>
    );
}

function SectionLabel({ children, primaryColor = '#7C3AED', secondaryColor = '#EC4899' }: { children: React.ReactNode; primaryColor?: string; secondaryColor?: string }) {
    return (
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest px-3 py-1.5 rounded-full mb-5"
            style={{ background: `linear-gradient(135deg,${primaryColor}20,${secondaryColor}20)`, color: primaryColor }}>
            {children}
        </span>
    );
}

/* ─── Right Mockup ─── */
function HeroMockup() {
    const { resolvedTheme } = useTheme();
    const dark = resolvedTheme === 'dark';
    const cardBg = dark ? 'bg-zinc-800/90' : 'bg-white/90';
    const border = dark ? 'border-white/10' : 'border-black/6';
    const text = dark ? 'text-white' : 'text-gray-900';
    const muted = dark ? 'text-gray-400' : 'text-gray-500';
    const pill = dark ? 'bg-zinc-700/80' : 'bg-gray-100';

    return (
        <div className="relative h-[480px] w-full select-none hidden lg:block">
            <Float delay={0} amplitude={6}>
                <div className="absolute top-0 right-8 w-64 rounded-2xl overflow-hidden shadow-2xl z-20"
                    style={{ background: dark ? '#1c1c2e' : '#18181b' }}>
                    <div className="px-4 pt-4 pb-2 flex items-start justify-between">
                        <p className="text-white text-sm font-semibold leading-tight">WhatsApp<br />Campaign Stats</p>
                        <div className="flex gap-0.5 mt-1">{[0, 1, 2].map(i => <div key={i} className="w-1 h-1 rounded-full bg-gray-500" />)}</div>
                    </div>
                    <div className="px-4 pb-2">
                        <div className="flex items-end gap-[2px] h-10">
                            {[3, 6, 9, 14, 10, 7, 12, 8, 5, 11, 6, 9, 13, 7, 4, 10, 8, 6, 11, 5, 8, 12, 9, 6].map((h, i) => (
                                <div key={i} className="flex-1 rounded-sm"
                                    style={{ height: `${h * 2.5}px`, background: i > 10 && i < 18 ? '#a855f7' : 'rgba(255,255,255,0.25)' }} />
                            ))}
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                            <span>0:05:39</span>
                            <span className="flex items-center gap-1 text-pink-400"><Zap className="w-2.5 h-2.5" />Analysing…</span>
                        </div>
                    </div>
                </div>
            </Float>
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.7 }}
                className={`absolute top-[-8px] right-[230px] z-30 ${cardBg} backdrop-blur-xl border ${border} rounded-xl px-3 py-2 shadow-lg flex items-center gap-2`}>
                <div className="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center shrink-0">
                    <span className="text-white text-[8px] font-bold">G</span>
                </div>
                <div>
                    <div className="flex gap-0.5 mb-0.5">{[0, 1, 2, 3, 4].map(i => <Star key={i} className="w-2.5 h-2.5 fill-orange-400 text-orange-400" />)}</div>
                    <p className={`text-[9px] ${muted}`}>#1 Rated • 5,000+ Reviews</p>
                </div>
            </motion.div>
            <Float delay={1.2} amplitude={7}>
                <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 }}
                    className={`absolute top-[145px] right-[-8px] w-72 z-20 ${cardBg} backdrop-blur-xl border ${border} rounded-2xl shadow-xl p-4`}>
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shrink-0">
                            <span className="text-white text-[10px] font-bold">A</span>
                        </div>
                        <span className={`text-xs font-semibold ${text}`}>Arjun 🇮🇳</span>
                        <span className="ml-auto bg-pink-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">09:45</span>
                    </div>
                    <p className={`text-sm ${text} font-medium mb-3 leading-snug`}>Hey! I want to learn more about the WhatsApp automation plan</p>
                    <div className="space-y-1.5 border-t border-dashed pt-3" style={{ borderColor: dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }}>
                        <p className={`text-xs ${muted}`}><span className="font-semibold">Bot:</span> Hi Arjun! Welcome 👋 We have starter, growth & enterprise plans from ₹1,499/mo.</p>
                        <p className={`text-[10px] ${muted}`}>CNMFlow Bot · just now</p>
                    </div>
                    <div className={`mt-3 flex items-center justify-between ${pill} rounded-full px-3 py-1.5`}>
                        <span className={`text-[10px] ${muted}`}>AI replied in 0.8s</span>
                        <div className="w-5 h-5 rounded-full bg-gray-900 flex items-center justify-center">
                            <Play className="w-2.5 h-2.5 text-white fill-white" />
                        </div>
                    </div>
                </motion.div>
            </Float>
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9, type: 'spring' }}
                className="absolute top-[195px] left-[125px] w-8 h-8 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shadow-lg z-30">
                <Zap className="w-4 h-4 text-white" />
            </motion.div>
            <Float delay={0.5} amplitude={9}>
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}
                    className={`absolute top-[75px] left-0 w-40 h-[110px] ${cardBg} backdrop-blur-sm border ${border} rounded-2xl shadow-xl overflow-hidden`}>
                    <div className="w-full h-full bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 flex items-center justify-center">
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center shadow-lg">
                            <User className="w-8 h-8 text-white" />
                        </div>
                    </div>
                    <div className={`absolute bottom-2 right-2 ${pill} rounded-full p-1`}><div className="w-3 h-3 rounded-full bg-green-400" /></div>
                </motion.div>
            </Float>
            <Float delay={2} amplitude={8}>
                <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.7 }}
                    className={`absolute bottom-4 right-[-16px] w-32 h-[100px] ${cardBg} backdrop-blur-sm border ${border} rounded-2xl shadow-xl overflow-hidden`}>
                    <div className="w-full h-full bg-gradient-to-br from-pink-100 to-orange-100 dark:from-pink-900/30 dark:to-orange-900/30 flex items-center justify-center">
                        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-pink-400 to-orange-500 flex items-center justify-center shadow-lg">
                            <User className="w-7 h-7 text-white" />
                        </div>
                    </div>
                </motion.div>
            </Float>
            <Float delay={1.5} amplitude={10}>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
                    className={`absolute bottom-[28px] left-[16px] w-32 h-[100px] ${cardBg} backdrop-blur-sm border ${border} rounded-2xl shadow-xl overflow-hidden`}>
                    <div className="w-full h-full bg-gradient-to-br from-green-100 to-teal-100 dark:from-green-900/30 dark:to-teal-900/30 flex items-center justify-center">
                        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-green-400 to-teal-500 flex items-center justify-center shadow-lg">
                            <MessageSquare className="w-7 h-7 text-white" />
                        </div>
                    </div>
                </motion.div>
            </Float>
            <Float delay={2.5} amplitude={6}>
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}
                    className="absolute top-[255px] left-[162px] z-30 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs px-3 py-1.5 rounded-full shadow-xl flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    AI is analysing…
                </motion.div>
            </Float>
        </div>
    );
}

/* ─── Data ─── */
const LOGOS = [
    { name: 'SHELLS', icon: '◎' }, { name: 'SmartFinder', icon: '▼' },
    { name: 'Zoomerr', icon: '⚡' }, { name: 'kontrastr', icon: '▣' }, { name: 'WAVESMARATHON', icon: '≋' },
];
const NAV_LINKS = ['How it works', 'Use cases', 'Features', 'Pricing', 'FAQ'];

const FEATURES = [
    { icon: Bot, title: 'AI Smart Replies', desc: 'Train your bot on your own data. It understands context, handles FAQs, qualifies leads, and books appointments automatically — 24/7.', color: 'from-purple-500 to-violet-600' },
    { icon: Target, title: 'Advanced Targeting', desc: "Segment contacts by behaviour, tags, purchase history or location. Launch hyper-personalised drip campaigns that feel human, not robotic.", color: 'from-pink-500 to-rose-500' },
    { icon: BarChart3, title: 'Real-time Analytics', desc: "Track open rates, reply rates, conversions and revenue — all in one live dashboard. Know exactly what's working at a glance.", color: 'from-orange-400 to-amber-500' },
    { icon: Workflow, title: 'Visual Flow Builder', desc: 'Drag-and-drop automation flows in minutes. Connect triggers, conditions, delays, and messages without a single line of code.', color: 'from-emerald-500 to-teal-500' },
    { icon: Bell, title: 'Smart Notifications', desc: 'Get instant alerts when a lead replies, a campaign completes, or a threshold is crossed. Stay on top of every conversation.', color: 'from-blue-500 to-cyan-500' },
    { icon: Shield, title: 'Enterprise Security', desc: 'End-to-end encryption, GDPR-compliant data handling, role-based access control, and full audit logs for peace of mind.', color: 'from-indigo-500 to-purple-600' },
];

const STEPS = [
    { num: '01', title: 'Connect your WhatsApp', desc: 'Link your WhatsApp Business API number in under 2 minutes. No technical expertise required.' },
    { num: '02', title: 'Import your contacts', desc: 'Upload CSV files, sync from Google Sheets, or connect via Zapier/Webhook. All contacts land in one place.' },
    { num: '03', title: 'Build your automation', desc: 'Use our visual builder to create drip sequences, auto-replies, and lead qualification flows tailored to your business.' },
    { num: '04', title: 'Launch & grow on autopilot', desc: 'Hit publish. Watch replies come in, campaigns run, and revenue grow — while CNMFlow handles the heavy lifting 24/7.' },
];

const USE_CASES = [
    { icon: HeartHandshake, title: 'D2C & E-commerce', desc: 'Recover abandoned carts, send order updates, collect reviews, and run flash-sale broadcasts to thousands in one click.', stat: '3.2x ROI on campaigns' },
    { icon: Globe, title: 'EdTech & Coaching', desc: 'Automate enrolment, course reminders, assignment nudges, and re-engagement sequences across your student base.', stat: '67% higher completion' },
    { icon: TrendingUp, title: 'Real Estate', desc: 'Qualify buyers, schedule site visits, send property alerts, and nurture cold leads until they are ready to buy.', stat: '40% faster close time' },
    { icon: Users, title: 'Agencies & SaaS', desc: "Run client onboarding, drip nurture, and upsell campaigns for multiple brands from one unified dashboard.", stat: '10x team productivity' },
];

const TESTIMONIALS = [
    { name: 'Rahul Sharma', role: 'Founder, GrowthX', avatar: 'R', review: "CNMFlow doubled our WhatsApp reply rate overnight. The AI bot handles 90% of queries while my team focuses only on hot leads. Absolute game-changer.", rating: 5 },
    { name: 'Priya Nair', role: 'Head of Marketing, EduBridge', avatar: 'P', review: "We run 50,000+ student contacts through CNMFlow drip campaigns. The segmentation and analytics are best in class. Setup took 20 minutes.", rating: 5 },
    { name: 'Amit Desai', role: 'CEO, PropNest Realty', avatar: 'A', review: "Our agents were drowning in WhatsApp messages. CNMFlow's AI bot pre-qualifies every inquiry before it hits the CRM. Pure gold.", rating: 5 },
    { name: 'Sneha Kulkarni', role: 'Operations, HealthFirst', avatar: 'S', review: "Appointment reminders, follow-ups, and health tips — all automated. Our no-show rate dropped by 45% in the first month alone.", rating: 5 },
    { name: 'Vikram Joshi', role: 'Director, ClassicMart', avatar: 'V', review: "Broadcast campaigns via API felt impossible before CNMFlow. Now we send 10,000 personalised messages with one click. Support is stellar too.", rating: 5 },
    { name: 'Meena Iyer', role: 'Founder, StyleSphere', avatar: 'M', review: "The drag-and-drop flow builder is so intuitive. I built our entire post-purchase journey — reviews, upsells, loyalty nudges — in an afternoon.", rating: 5 },
];

const PLANS = [
    { name: 'Starter', price: '₹1,499', period: '/mo', desc: 'Perfect for solo entrepreneurs and small teams just getting started.', features: ['1 WhatsApp number', '5,000 messages/mo', 'Basic AI bot', '3 automation flows', 'Email support'], cta: 'Start free trial', highlighted: false },
    { name: 'Growth', price: '₹4,999', period: '/mo', desc: 'Best for growing businesses that need serious automation power.', features: ['3 WhatsApp numbers', '50,000 messages/mo', 'Advanced AI + custom training', 'Unlimited flows', 'Drip campaigns', 'Priority support', 'Analytics dashboard'], cta: 'Start free trial', highlighted: true },
    { name: 'Enterprise', price: 'Custom', period: '', desc: 'For large teams, agencies, and high-volume businesses.', features: ['Unlimited numbers', 'Unlimited messages', 'Dedicated AI model', 'SLA guarantee', 'Custom integrations', 'Dedicated account manager', 'White-label option'], cta: 'Talk to sales', highlighted: false },
];

const FAQS = [
    { q: 'Do I need a WhatsApp Business API account?', a: 'Yes, you need a WhatsApp Business API number. We support numbers from all approved BSPs (Business Solution Providers). We can help you get one if you do not have it already — usually takes 1–3 business days.' },
    { q: 'Can I use CNMFlow for multiple businesses or clients?', a: 'Absolutely. Our Growth and Enterprise plans support multiple WhatsApp numbers and team workspaces, making CNMFlow ideal for agencies managing multiple client accounts.' },
    { q: 'How does the AI bot work?', a: "You upload your FAQs, product catalog, pricing guide, or any knowledge base document. Our AI is trained on that data and can answer customer queries, qualify leads, and route complex conversations to a human agent." },
    { q: 'Is my data safe?', a: "Yes. All data is encrypted in transit and at rest. We are GDPR-compliant and follow Meta's data processing guidelines. You own your data and can delete it at any time." },
    { q: 'What integrations are available?', a: 'CNMFlow integrates with Razorpay, WooCommerce, Google Sheets, Zoho CRM, HubSpot, Zapier, and Webhooks. More integrations are added every month.' },
    { q: 'Can I cancel anytime?', a: "Yes. All plans are month-to-month with no lock-in. Cancel anytime from your dashboard and you will not be charged again. We also offer a 31-day money-back guarantee for new customers." },
];

const STATS = [
    { value: '10K+', label: 'Messages sent daily' },
    { value: '500+', label: 'Active businesses' },
    { value: '94%', label: 'Customer satisfaction' },
    { value: '0.8s', label: 'Avg AI reply speed' },
];

/* ─── FAQ Item ─── */
function FAQItem({ q, a, dark }: { q: string; a: string; dark: boolean }) {
    const [open, setOpen] = useState(false);
    return (
        <div className={`border-b py-5 cursor-pointer ${dark ? 'border-white/5' : 'border-gray-100'}`} onClick={() => setOpen(o => !o)}>
            <div className="flex items-center justify-between gap-4">
                <p className={`font-semibold text-base ${dark ? 'text-white' : 'text-gray-900'}`}>{q}</p>
                {open ? <ChevronUp className={`w-5 h-5 shrink-0 ${dark ? 'text-gray-400' : 'text-gray-500'}`} /> : <ChevronDown className={`w-5 h-5 shrink-0 ${dark ? 'text-gray-400' : 'text-gray-500'}`} />}
            </div>
            {open && <p className={`mt-3 text-sm leading-relaxed ${dark ? 'text-gray-400' : 'text-gray-600'}`}>{a}</p>}
        </div>
    );
}

/* ─── MAIN PAGE ─── */
export default function LandingClient({ user, branding, subscriptionPlans = [] }: any) {
    const { resolvedTheme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    const dark = mounted ? resolvedTheme === 'dark' : false;
    const router = useRouter();

    if (!mounted) return <div className="min-h-screen w-full bg-[#f8fafc]" />;

    /* Branding */
    const siteName = branding?.name || 'CNMFlow';
    const logoUrl = branding?.logoUrl;
    const primaryColor = branding?.primaryColor || '#7C3AED';
    const secondaryColor = branding?.secondaryColor || '#EC4899';
    const contactEmail = branding?.email;
    const contactPhone = branding?.phone;
    const brandGrad = `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`;
    const brandGradText = { background: brandGrad, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' };

    /* Theme classes */
    const pageBg = dark ? 'bg-zinc-950' : 'bg-[#f8fafc]';
    const navBg = dark ? 'bg-zinc-950/95' : 'bg-[#f8fafc]/95';
    const borderClr = dark ? 'border-white/5' : 'border-gray-100';
    const headline = dark ? 'text-white' : 'text-[#111827]';
    const mutedTxt = dark ? 'text-gray-400' : 'text-[#6B7280]';
    const card = dark ? 'bg-zinc-900 border-white/5' : 'bg-white border-gray-100/80';
    const navLink = `text-sm font-medium transition-colors ${dark ? 'text-gray-300 hover:text-white' : 'text-gray-600 hover:text-gray-900'}`;
    const iconBtn = `w-9 h-9 rounded-full border flex items-center justify-center transition-all cursor-pointer ${dark ? 'bg-zinc-800 border-zinc-700 hover:bg-zinc-700 text-gray-200' : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-600'}`;
    const gradText = brandGradText;

    return (
        <div className={`min-h-screen w-full ${pageBg}`}>

            {/* ══ STICKY NAVBAR ══ */}
            <LandingHeader user={user} branding={branding} />

            {/* ══ HERO ══ */}
            <div className="flex flex-col lg:flex-row items-center gap-12 px-6 lg:px-16 py-16 lg:py-24 max-w-[1400px] mx-auto">
                <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }} className="flex-1 max-w-[540px]">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full mb-6"
                        style={{ background: `linear-gradient(135deg,${primaryColor}1a,${secondaryColor}1a)`, color: primaryColor }}>
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />🚀 Now with GPT-4o powered conversations
                    </div>
                    <h1 className={`text-5xl lg:text-6xl xl:text-[64px] font-bold leading-[1.08] tracking-tight mb-6 ${headline}`}>
                        <span style={gradText}>AI automation</span><br />
                        for real-time<br />conversations
                    </h1>
                    <p className={`text-lg leading-relaxed max-w-[430px] mb-10 ${mutedTxt}`}>
                        CNMFlow records every WhatsApp chat, recognises your leads, and provides real-time AI replies — all without taking manual notes.
                    </p>
                    <div className="flex flex-col sm:flex-row items-start gap-4 mb-8">
                        {!user && (
                            <motion.a href="/sign-up" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                                className="flex items-center gap-3 px-7 py-3.5 rounded-full text-white font-semibold text-base"
                                style={{ background: brandGrad, boxShadow: `0 8px 28px ${primaryColor}59` }}>
                                <div className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center shrink-0"><ArrowRight className="w-3.5 h-3.5" /></div>
                                Start for free
                            </motion.a>
                        )}
                        <motion.a href={user ? "/dashboard" : "/sign-in"} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                            className={`flex items-center gap-2 px-7 py-3.5 rounded-full font-semibold text-base border-2 transition-all ${user ? 'text-white shadow-xl' : dark ? 'border-zinc-600 text-gray-200 hover:border-zinc-400' : 'border-gray-200 text-gray-700 hover:border-gray-300 bg-white'}`}
                            style={user ? { background: brandGrad } : undefined}>
                            {user ? 'Open Dashboard' : 'Contact us'} {user && <ArrowRight className="w-4 h-4 ml-1" />}
                        </motion.a>
                    </div>
                    <p className={`text-sm flex flex-wrap gap-4 ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
                        <span>• 31-day free trial</span><span>• No credit card required</span><span>• Cancel anytime</span>
                    </p>
                </motion.div>
                <motion.div initial={{ opacity: 0, x: 36 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.75, delay: 0.2 }} className="flex-1 relative">
                    <HeroMockup />
                </motion.div>
            </div>

            {/* ══ SOCIAL PROOF BAR ══ */}
            <div className={`border-t border-b ${borderClr} ${dark ? 'bg-zinc-900' : 'bg-white'}`}>
                <div className="max-w-[1400px] mx-auto px-6 lg:px-16 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className={`text-sm ${mutedTxt} text-center sm:text-left`}>
                        Enjoy <span className={`font-semibold ${dark ? 'text-white' : 'text-gray-900'}`}>50% off premium features</span> for first 3 months — limited time offer
                    </p>
                    {!user ? (
                        <a href="/sign-up" className="flex items-center gap-1.5 text-sm font-semibold shrink-0" style={{ color: secondaryColor }}>
                            <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center" style={{ borderColor: secondaryColor }}><ArrowRight className="w-2.5 h-2.5" /></div>
                            Start 14 days trial
                        </a>
                    ) : (
                        <span className={`text-sm font-semibold shrink-0 ${dark ? 'text-white' : 'text-gray-900'}`}>
                            Welcome back, {user.name}!
                        </span>
                    )}
                </div>
            </div>
            <div className={pageBg}>
                <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-center gap-8 lg:gap-16 px-6 py-8">
                    {LOGOS.map(l => (
                        <div key={l.name} className={`font-semibold text-sm tracking-tight flex items-center gap-1.5 transition-colors ${dark ? 'text-gray-500 hover:text-gray-200' : 'text-gray-400 hover:text-gray-600'}`}>
                            <span>{l.icon}</span>{l.name}
                        </div>
                    ))}
                </div>
            </div>

            {/* ══ STATS ══ */}
            <div className={`border-t border-b ${borderClr} ${dark ? 'bg-zinc-900/50' : 'bg-gradient-to-r from-purple-50/50 to-pink-50/50'}`}>
                <div className="max-w-[1400px] mx-auto px-6 lg:px-16 py-12 grid grid-cols-2 lg:grid-cols-4 gap-8">
                    {STATS.map((s, i) => (
                        <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="text-center">
                            <p className="text-4xl lg:text-5xl font-bold mb-2" style={gradText}>{s.value}</p>
                            <p className={`text-sm ${mutedTxt}`}>{s.label}</p>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* ══ FEATURES ══ */}
            <Section id="features">
                <div className="text-center mb-16">
                    <SectionLabel primaryColor={primaryColor} secondaryColor={secondaryColor}>✦ Features</SectionLabel>
                    <h2 className={`text-4xl lg:text-5xl font-bold mb-4 ${headline}`}>
                        Everything you need to<br /><span style={gradText}>automate & grow</span>
                    </h2>
                    <p className={`text-lg max-w-2xl mx-auto ${mutedTxt}`}>
                        Stop losing customers to slow replies and manual work. CNMFlow's AI engine handles it all — from first contact to closed deal.
                    </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {FEATURES.map((f, i) => (
                        <motion.div key={i} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
                            className={`border rounded-2xl p-8 hover:-translate-y-1.5 transition-all duration-300 group ${card}`}>
                            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-6 shadow-md group-hover:scale-110 transition-transform`}>
                                <f.icon className="w-6 h-6 text-white" />
                            </div>
                            <h3 className={`text-lg font-bold mb-3 ${headline}`}>{f.title}</h3>
                            <p className={`text-sm leading-relaxed ${mutedTxt}`}>{f.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </Section>

            {/* ══ HOW IT WORKS ══ */}
            <div id="how-it-works" className={`border-t ${borderClr} ${dark ? 'bg-zinc-900/40' : 'bg-gradient-to-b from-purple-50/40 to-transparent'}`}>
                <Section>
                    <div className="text-center mb-16">
                        <SectionLabel primaryColor={primaryColor} secondaryColor={secondaryColor}>⚡ How it works</SectionLabel>
                        <h2 className={`text-4xl lg:text-5xl font-bold mb-4 ${headline}`}>
                            Live in <span style={gradText}>4 simple steps</span>
                        </h2>
                        <p className={`text-lg max-w-xl mx-auto ${mutedTxt}`}>No developers, no complex setup. Go from zero to automated in under 20 minutes.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                        {STEPS.map((s, i) => (
                            <motion.div key={i} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="relative">
                                {i < 3 && <div className={`hidden lg:block absolute top-8 left-full w-full h-px ${dark ? 'bg-white/10' : 'bg-gray-200'}`} style={{ width: 'calc(100% - 2rem)' }} />}
                                <div className="mb-5">
                                    <span className="text-5xl font-black" style={gradText}>{s.num}</span>
                                </div>
                                <h3 className={`text-lg font-bold mb-3 ${headline}`}>{s.title}</h3>
                                <p className={`text-sm leading-relaxed ${mutedTxt}`}>{s.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </Section>
            </div>

            {/* ══ USE CASES ══ */}
            <Section id="use-cases">
                <div className="text-center mb-16">
                    <SectionLabel primaryColor={primaryColor} secondaryColor={secondaryColor}>🎯 Use cases</SectionLabel>
                    <h2 className={`text-4xl lg:text-5xl font-bold mb-4 ${headline}`}>
                        Built for every<br /><span style={gradText}>industry & team size</span>
                    </h2>
                    <p className={`text-lg max-w-xl mx-auto ${mutedTxt}`}>From solo coaches to 500-person enterprises — CNMFlow adapts to your workflow.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {USE_CASES.map((u, i) => (
                        <motion.div key={i} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                            className={`border rounded-2xl p-8 flex gap-6 items-start group hover:-translate-y-1 transition-all ${card}`}>
                            <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-md group-hover:scale-110 transition-transform"
                                style={{ background: `linear-gradient(135deg,${primaryColor}1f,${secondaryColor}1f)` }}>
                                <u.icon className="w-7 h-7" style={{ color: primaryColor }} />
                            </div>
                            <div>
                                <h3 className={`text-lg font-bold mb-2 ${headline}`}>{u.title}</h3>
                                <p className={`text-sm leading-relaxed mb-4 ${mutedTxt}`}>{u.desc}</p>
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full"
                                    style={{ background: `linear-gradient(135deg,${primaryColor}1a,${secondaryColor}1a)`, color: primaryColor }}>
                                    <Award className="w-3 h-3" />{u.stat}
                                </span>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </Section>

            {/* ══ TESTIMONIALS ══ */}
            <div className={`border-t ${borderClr} ${dark ? 'bg-zinc-900/40' : 'bg-gradient-to-b from-pink-50/30 to-transparent'}`}>
                <Section>
                    <div className="text-center mb-16">
                        <SectionLabel primaryColor={primaryColor} secondaryColor={secondaryColor}>💬 Testimonials</SectionLabel>
                        <h2 className={`text-4xl lg:text-5xl font-bold mb-4 ${headline}`}>
                            Loved by <span style={gradText}>500+ businesses</span>
                        </h2>
                        <p className={`text-lg max-w-xl mx-auto ${mutedTxt}`}>Don't take our word for it. Here's what our customers say.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {TESTIMONIALS.map((t, i) => (
                            <motion.div key={i} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
                                className={`border rounded-2xl p-6 ${card}`}>
                                <div className="flex gap-0.5 mb-4">
                                    {Array(t.rating).fill(0).map((_, j) => <Star key={j} className="w-4 h-4 fill-amber-400 text-amber-400" />)}
                                </div>
                                <p className={`text-sm leading-relaxed mb-5 ${mutedTxt}`}>"{t.review}"</p>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
                                        style={{ background: brandGrad }}>
                                        {t.avatar}
                                    </div>
                                    <div>
                                        <p className={`text-sm font-semibold ${headline}`}>{t.name}</p>
                                        <p className={`text-xs ${mutedTxt}`}>{t.role}</p>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </Section>
            </div>

            {/* ══ PRICING ══ */}
            <Section id="pricing">
                <div className="text-center mb-16">
                    <SectionLabel primaryColor={primaryColor} secondaryColor={secondaryColor}>💰 Pricing</SectionLabel>
                    <h2 className={`text-4xl lg:text-5xl font-bold mb-4 ${headline}`}>
                        Simple, transparent<br /><span style={gradText}>pricing</span>
                    </h2>
                    <p className={`text-lg max-w-xl mx-auto ${mutedTxt}`}>No hidden fees. Start free and scale as you grow. Cancel anytime.</p>
                </div>
                <div className={`grid gap-6 items-start ${(subscriptionPlans.length || PLANS.length) >= 3
                    ? 'grid-cols-1 md:grid-cols-3'
                    : (subscriptionPlans.length || PLANS.length) === 2
                        ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
                        : 'grid-cols-1 max-w-sm mx-auto'
                    }`}>
                    {(subscriptionPlans.length > 0 ? subscriptionPlans : PLANS).map((p: any, i: number) => {
                        const isDbPlan = subscriptionPlans.length > 0;
                        const highlighted = i === 1 || (subscriptionPlans.length > 0 && subscriptionPlans.length === 1);
                        const name = p.name;
                        const price = isDbPlan
                            ? (p.amount === 0 ? 'Free' : `₹${(p.amount / 100).toFixed(0)}`)
                            : p.price;
                        const period = isDbPlan ? (p.amount === 0 ? '' : `/${p.interval}`) : p.period;
                        const desc = isDbPlan
                            ? (p.description && p.description !== p.name ? p.description : `Up to ${p.maxUsers} user${p.maxUsers > 1 ? 's' : ''} · ${(p.maxContacts || 0).toLocaleString()} contacts`)
                            : p.desc;
                        const features = isDbPlan ? [
                            `${p.maxInstances} WhatsApp number${p.maxInstances > 1 ? 's' : ''}`,
                            `${p.maxContacts?.toLocaleString()} contacts`,
                            p.isAiEnabled && 'AI-powered smart replies',
                            p.isFlowBuilderEnabled && 'Visual flow builder',
                            p.isCampaignsEnabled && 'Broadcast campaigns',
                            p.isDripCampaignsEnabled && 'Drip campaigns',
                            p.isTemplatesEnabled && 'Message templates',
                            p.isWooCommerceEnabled && 'WooCommerce integration',
                            p.trialDays > 0 && `${p.trialDays}-day free trial`,
                        ].filter(Boolean) : p.features;
                        return (
                            <motion.div key={p.id ?? i} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                                className={`border rounded-2xl p-8 relative ${highlighted ? 'shadow-2xl scale-[1.03]' : ''} ${card}`}
                                style={highlighted ? { borderColor: `${primaryColor}66`, boxShadow: `0 0 0 2px ${primaryColor}55, 0 24px 60px ${primaryColor}20` } : {}}>
                                {highlighted && (
                                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-white text-xs font-bold"
                                        style={{ background: brandGrad }}>
                                        Most Popular
                                    </div>
                                )}
                                <h3 className={`text-lg font-bold mb-1 ${headline}`}>{name}</h3>
                                <p className={`text-xs mb-5 ${mutedTxt}`}>{desc}</p>
                                <div className="flex items-end gap-1 mb-6">
                                    <span className={`text-4xl font-black ${headline}`}>{price}</span>
                                    <span className={`text-sm mb-1 ${mutedTxt}`}>{period}</span>
                                </div>
                                <ul className="space-y-3 mb-8">
                                    {(features as string[]).map((f, j) => (
                                        <li key={j} className={`flex items-center gap-2.5 text-sm ${mutedTxt}`}>
                                            <CheckCircle2 className="w-4 h-4 shrink-0 text-purple-500" />{f}
                                        </li>
                                    ))}
                                </ul>
                                <motion.a href={user ? '/dashboard' : '/sign-up'} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                                    className={`block w-full text-center py-3 rounded-xl font-semibold text-sm transition-all ${highlighted ? 'text-white' : 'border-2 ' + (dark ? 'border-zinc-600 text-gray-200' : 'border-gray-200 text-gray-700')}`}
                                    style={highlighted ? { background: brandGrad } : {}}>
                                    {user ? 'View Plans' : (isDbPlan && p.trialDays > 0 ? `Start ${p.trialDays}-day trial` : 'Get started')}
                                </motion.a>
                            </motion.div>
                        );
                    })}
                </div>
            </Section>

            {/* ══ FAQ ══ */}
            <div className={`border-t ${borderClr} ${dark ? 'bg-zinc-900/40' : 'bg-gradient-to-b from-purple-50/30 to-transparent'}`}>
                <Section id="faq">
                    <div className="max-w-3xl mx-auto">
                        <div className="text-center mb-14">
                            <SectionLabel primaryColor={primaryColor} secondaryColor={secondaryColor}>❓ FAQ</SectionLabel>
                            <h2 className={`text-4xl lg:text-5xl font-bold mb-4 ${headline}`}>
                                Questions? <span style={gradText}>Answered.</span>
                            </h2>
                            <p className={`text-lg ${mutedTxt}`}>Everything you need to know before signing up.</p>
                        </div>
                        <div>
                            {FAQS.map((f, i) => <FAQItem key={i} q={f.q} a={f.a} dark={dark} />)}
                        </div>
                    </div>
                </Section>
            </div>

            {/* ══ FINAL CTA ══ */}
            <div className="px-6 lg:px-16 pb-16 max-w-[1400px] mx-auto">
                <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                    className="relative rounded-3xl overflow-hidden px-8 lg:px-20 py-20 text-center"
                    style={{ background: `linear-gradient(135deg,${primaryColor} 0%,${secondaryColor} 60%,#F97316 100%)` }}>
                    <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 0%,rgba(255,255,255,0.1) 0%,transparent 70%)' }} />
                    <div className="relative z-10">
                        <p className="text-white/80 text-sm font-semibold uppercase tracking-widest mb-4">🎉 Ready to automate?</p>
                        <h2 className="text-4xl lg:text-6xl font-black text-white mb-6 leading-tight">
                            Start growing with<br />{siteName} today
                        </h2>
                        <p className="text-white/75 text-lg max-w-2xl mx-auto mb-10">
                            Join 500+ businesses already automating their WhatsApp conversations. Setup takes less than 20 minutes.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                            {user ? (
                                <motion.a href="/dashboard" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                                    className="flex items-center gap-2 bg-white text-purple-700 font-bold px-8 py-4 rounded-full shadow-2xl text-base">
                                    <ArrowRight className="w-5 h-5" /> Go to Dashboard
                                </motion.a>
                            ) : (
                                <>
                                    <motion.a href="/sign-up" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                                        className="flex items-center gap-2 bg-white text-purple-700 font-bold px-8 py-4 rounded-full shadow-2xl text-base">
                                        <ArrowRight className="w-5 h-5" /> Start free — no card needed
                                    </motion.a>
                                    <a href="/sign-in" className="text-white/80 font-semibold text-sm hover:text-white transition-colors underline underline-offset-4">
                                        Already have an account? Sign in
                                    </a>
                                </>
                            )}
                        </div>
                        <p className="text-white/50 text-xs mt-6">31-day free trial · Cancel anytime · GDPR compliant</p>
                    </div>
                </motion.div>
            </div>

            {/* ══ FOOTER ══ */}
            <LandingFooter branding={branding} />
        </div>
    );
}
