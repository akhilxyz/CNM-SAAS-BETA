'use server';

import { db } from '@/lib/db/drizzle';
import { branding } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { uploadBrandingToGCS } from '@/lib/gcs';

async function ensureColumns() {
  // Ensure new columns exist (safe to run multiple times)
  try {
    await db.execute(sql`ALTER TABLE branding ADD COLUMN IF NOT EXISTS login_logo_url TEXT`);
    await db.execute(sql`ALTER TABLE branding ADD COLUMN IF NOT EXISTS primary_color VARCHAR(20) DEFAULT '#6366f1'`);
    await db.execute(sql`ALTER TABLE branding ADD COLUMN IF NOT EXISTS secondary_color VARCHAR(20) DEFAULT '#EC4899'`);
  } catch (_) { }
}

export async function updateBranding(formData: FormData) {
  await ensureColumns();

  const name = formData.get('name') as string;
  const logo = formData.get('logo') as File | null;
  const favicon = formData.get('favicon') as File | null;
  const loginLogo = formData.get('loginLogo') as File | null;
  const email = (formData.get('email') as string) || null;
  const phone = (formData.get('phone') as string) || null;
  const address = (formData.get('address') as string) || null;
  const primaryColor = (formData.get('primaryColor') as string) || '#6366f1';
  const secondaryColor = (formData.get('secondaryColor') as string) || '#EC4899';

  try {
    const saveFile = async (file: File) => {
      if (!file || !file.size) return null;
      const buffer = Buffer.from(await file.arrayBuffer());
      return await uploadBrandingToGCS(buffer, file.name, file.type);
    };

    const logoUrl = await saveFile(logo!);
    const faviconUrl = await saveFile(favicon!);
    const loginLogoUrl = await saveFile(loginLogo!);

    const currentBranding = await db.query.branding.findFirst();

    if (currentBranding) {
      await db
        .update(branding)
        .set({
          name,
          logoUrl: logoUrl || currentBranding.logoUrl,
          faviconUrl: faviconUrl || currentBranding.faviconUrl,
          loginLogoUrl: loginLogoUrl || currentBranding.loginLogoUrl,
          primaryColor,
          secondaryColor,
          email,
          phone,
          address,
          updatedAt: new Date(),
        })
        .where(eq(branding.id, currentBranding.id));
    } else {
      await db.insert(branding).values({
        name,
        logoUrl: logoUrl || null,
        faviconUrl: faviconUrl || null,
        loginLogoUrl: loginLogoUrl || null,
        primaryColor,
        secondaryColor,
        email,
        phone,
        address,
      });
    }

    revalidatePath('/superadmin/branding');
    revalidatePath('/');

    return { success: true };
  } catch (error) {
    console.error(error);
    return { success: false, message: 'Failed to update branding.' };
  }
}