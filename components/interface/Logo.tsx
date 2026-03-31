'use client';

import { MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBranding } from '@/providers/branding-provider';

interface LogoProps {
  className?: string;
  showName?: boolean;
}

export default function Logo({ className, showName = true }: LogoProps) {
  const { branding } = useBranding();

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {branding?.logoUrl ? (
        <img
          src={branding.logoUrl.startsWith('/uploads') ? `${process.env.NEXT_PUBLIC_APP_URL || 'https://cnmacademy.in'}${branding.logoUrl}` : branding.logoUrl}
          alt={branding.name || 'Logo'}
          width={32}
          height={32}
          className="rounded-lg object-contain shrink-0"
        />
      ) : (
        <div
          className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 shadow-sm"
          style={{
            background: `linear-gradient(135deg, var(--brand-primary, #6366f1), var(--brand-secondary, #ec4899))`
          }}
        >
          <MessageCircle className="text-white h-5 w-5" />
        </div>
      )}
      {showName && (
        <span
          className="font-extrabold text-xl whitespace-nowrap bg-clip-text text-transparent transform opacity-100 transition-opacity"
          style={{
            backgroundImage: `linear-gradient(to right, var(--brand-primary, #6366f1), var(--brand-secondary, #ec4899))`
          }}
        >
          {branding?.name || 'CNM'}
        </span>
      )}
    </div>
  );
}