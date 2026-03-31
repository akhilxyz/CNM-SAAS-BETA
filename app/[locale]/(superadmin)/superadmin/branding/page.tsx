import { BrandingForm } from './BrandingForm';
import { db } from '@/lib/db/drizzle';
import { branding } from '@/lib/db/schema';
import { Palette } from 'lucide-react';

export default async function BrandingPage() {
  const brandingData = await db.query.branding.findFirst();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Palette className="h-7 w-7 text-indigo-500" />
          Platform Branding
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          White-label your platform — logos, colors, contact info, and more.
        </p>
      </div>
      <BrandingForm branding={brandingData as any} />
    </div>
  );
}
