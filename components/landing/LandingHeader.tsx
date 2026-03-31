'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { Sun, Moon, User, ArrowRight, Menu, X } from 'lucide-react';
import Link from 'next/link';

const NAV_LINKS = ['How it works', 'Use cases', 'Features', 'Pricing', 'FAQ'];

interface LandingHeaderProps {
    user?: any;
    branding?: any;
}

export function LandingHeader({ user, branding }: LandingHeaderProps) {
    const { resolvedTheme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const router = useRouter();

    useEffect(() => setMounted(true), []);

    const dark = mounted ? resolvedTheme === 'dark' : false;

    const siteName = branding?.name || 'CNMFlow';
    const logoUrl = branding?.logoUrl;
    const primaryColor = branding?.primaryColor || '#7C3AED';
    const secondaryColor = branding?.secondaryColor || '#EC4899';
    const brandGrad = `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`;

    const navBg = dark ? 'bg-zinc-950/95' : 'bg-[#f8fafc]/95';
    const borderClr = dark ? 'border-white/5' : 'border-gray-100';
    const navLink = `text-sm font-medium transition-colors ${dark ? 'text-gray-300 hover:text-white' : 'text-gray-600 hover:text-gray-900'}`;
    const iconBtn = `w-9 h-9 rounded-full border flex items-center justify-center transition-all cursor-pointer ${dark ? 'bg-zinc-800 border-zinc-700 hover:bg-zinc-700 text-gray-200' : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-600'}`;

    return (
        <>
            <nav className={`flex items-center justify-between px-6 lg:px-16 py-4 border-b ${borderClr} sticky top-0 z-50 ${navBg} backdrop-blur-md`}>
                <Link href="/" className="flex items-center gap-2.5 shrink-0">
                    {logoUrl ? (
                        <img src={logoUrl} alt={siteName} className="h-9 w-9 rounded-xl object-contain" />
                    ) : (
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-md" style={{ background: brandGrad }}>
                            <span className="text-white font-bold text-sm">{siteName[0]}</span>
                        </div>
                    )}
                    <span className={`font-bold hidden sm:block ${dark ? 'text-white' : 'text-gray-900'}`}>{siteName}</span>
                </Link>
                <ul className="hidden lg:flex items-center gap-7">
                    {NAV_LINKS.map(item => (
                        <li key={item}><Link href={`/#${item.toLowerCase().replace(/\s+/g, '-')}`} className={navLink}>{item}</Link></li>
                    ))}
                </ul>
                <div className="flex items-center gap-2">
                    <button onClick={() => setTheme(dark ? 'light' : 'dark')} className={iconBtn} aria-label="Toggle theme">
                        {mounted && (dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />)}
                    </button>
                    {user ? (
                        <>
                            <div className="flex items-center justify-center w-9 h-9 rounded-full bg-purple-100 text-purple-700 font-bold text-sm shrink-0">
                                {user.name?.[0]?.toUpperCase() || 'U'}
                            </div>
                            <motion.button onClick={() => router.push('/dashboard')} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                                className="hidden lg:flex items-center gap-2 px-5 py-2 rounded-full text-white text-sm font-semibold"
                                style={{ background: brandGrad }}>
                                Go to dashboard <ArrowRight className="w-3.5 h-3.5" />
                            </motion.button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => router.push('/sign-in')} className={iconBtn} aria-label="Sign in"><User className="w-4 h-4" /></button>
                            <motion.a href="/sign-up" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
                                className="hidden lg:flex items-center gap-2 px-5 py-2 rounded-full text-white text-sm font-semibold"
                                style={{ background: brandGrad }}>
                                Get started <ArrowRight className="w-3.5 h-3.5" />
                            </motion.a>
                        </>
                    )}
                    <button className={`lg:hidden ml-1 ${iconBtn}`} onClick={() => setMenuOpen(o => !o)}>
                        {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                    </button>
                </div>
            </nav>
            {menuOpen && (
                <div className={`lg:hidden fixed inset-0 top-[65px] z-40 flex flex-col gap-4 px-6 py-4 border-b ${borderClr} ${dark ? 'bg-zinc-950' : 'bg-[#f8fafc]'}`}>
                    {NAV_LINKS.map(item => <Link key={item} href={`/#${item.toLowerCase().replace(/\s+/g, '-')}`} className={navLink} onClick={() => setMenuOpen(false)}>{item}</Link>)}
                    {!user && <Link href="/sign-up" className="w-full text-center py-3 rounded-full text-white text-sm font-semibold mt-4" style={{ background: brandGrad }}>Get started free</Link>}
                    {user && <Link href="/dashboard" className="w-full text-center py-3 rounded-full text-white text-sm font-semibold mt-4" style={{ background: brandGrad }}>Go to dashboard</Link>}
                </div>
            )}
        </>
    );
}
