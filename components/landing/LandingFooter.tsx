'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface LandingFooterProps {
    branding?: any;
}

export function LandingFooter({ branding }: LandingFooterProps) {
    const { resolvedTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    const dark = mounted ? resolvedTheme === 'dark' : false;
    const siteName = branding?.name || 'CNMFlow';
    const logoUrl = branding?.logoUrl;
    const primaryColor = branding?.primaryColor || '#7C3AED';
    const secondaryColor = branding?.secondaryColor || '#EC4899';
    const brandGrad = `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`;
    const borderClr = dark ? 'border-white/5' : 'border-gray-100';
    const mutedTxt = dark ? 'text-gray-400' : 'text-[#6B7280]';

    return (
        <footer className={`border-t ${borderClr} ${dark ? 'bg-zinc-900' : 'bg-white'}`}>
            <div className="max-w-[1400px] mx-auto px-6 lg:px-16 py-10">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-6">
                    <div className="flex items-center gap-2.5">
                        {logoUrl ? (
                            <img src={logoUrl} alt={siteName} className="h-8 w-8 rounded-lg object-contain" />
                        ) : (
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: brandGrad }}>
                                <span className="text-white font-bold text-xs">{siteName[0]}</span>
                            </div>
                        )}
                        <span className={`font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>{siteName}</span>
                        <span className={`text-xs ${mutedTxt}`}>© {new Date().getFullYear()}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-5">
                        {[
                            ['Privacy Policy', '/privacy'],
                            ['Terms of Use', '/terms'],
                            ['Refund Policy', '/refund-cancellation'],
                            ['Contact', '/contact']
                        ].map(([label, href]) => (
                            <Link key={label} href={href} className={`text-xs hover:underline transition-colors ${mutedTxt}`}>
                                {label}
                            </Link>
                        ))}
                    </div>
                </div>
                {(branding?.email || branding?.phone) && (
                    <div className={`flex flex-wrap gap-4 text-xs pt-4 border-t ${borderClr} ${mutedTxt}`}>
                        {branding.email && <span>✉ {branding.email}</span>}
                        {branding.phone && <span>📞 {branding.phone}</span>}
                    </div>
                )}
            </div>
        </footer>
    );
}
