'use client';

import { createContext, useContext } from 'react';
import { Branding } from '@/lib/db/schema';
import { ColorInjector } from '@/components/admin/ColorInjector';

type BrandingWithColor = Branding & {
  loginLogoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
};

interface BrandingContextType {
  branding: BrandingWithColor | null | undefined;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

export function BrandingProvider({
  children,
  branding,
}: {
  children: React.ReactNode;
  branding: BrandingWithColor | null | undefined;
}) {
  return (
    <BrandingContext.Provider value={{ branding }}>
      {/* Inject both primary and secondary colors as CSS variables site-wide */}
      <ColorInjector primaryColor={branding?.primaryColor} secondaryColor={branding?.secondaryColor} />
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (context === undefined) {
    throw new Error('useBranding must be used within a BrandingProvider');
  }
  return context;
}
