import { redirect } from 'next/navigation';
import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { systemSettings } from '@/lib/db/schema';
import { isSensitiveKey } from '@/lib/settings-cache';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserCircle, ShieldCheck, Webhook } from 'lucide-react';
import PersonalDetailsForm from '@/components/admin/settings/PersonalDetailsForm';
import TwoFactorSection from '@/components/admin/settings/TwoFactorSection';
import IntegrationSettingsForm from '@/components/admin/settings/IntegrationSettingsForm';

// We fetch data directly in the server component to pre-fill the forms
async function getSettingsData() {
    const rows = await db.select().from(systemSettings);
    const dbMap = new Map(rows.map((r) => [r.key, r]));

    const ALL_KEYS = [
        'META_APP_ID',
        'META_APP_SECRET',
        'NEXT_PUBLIC_META_APP_ID',
        'NEXT_PUBLIC_META_CONFIG_ID',
        'GCS_PROJECT_ID',
        'GCS_CLIENT_EMAIL',
        'GCS_PRIVATE_KEY',
        'GCS_BUCKET_NAME',
        'RAZORPAY_KEY_ID',
        'RAZORPAY_KEY_SECRET',
        'RESEND_API_KEY',
    ] as const;

    const result: Record<string, { value: string; isInDb: boolean; isEncrypted: boolean }> = {};

    for (const key of ALL_KEYS) {
        const row = dbMap.get(key);
        const sensitive = isSensitiveKey(key);

        if (row) {
            result[key] = {
                value: sensitive ? '********' : (row.value ?? ''),
                isInDb: true,
                isEncrypted: row.isEncrypted,
            };
        } else {
            const envVal = process.env[key] ?? '';
            result[key] = {
                value: sensitive && envVal ? '********' : envVal,
                isInDb: false,
                isEncrypted: false,
            };
        }
    }

    return result;
}

export default async function SuperAdminSettingsPage() {
    const user = await getUser();

    if (!user || user.role !== 'superadmin') {
        redirect('/dashboard');
    }

    const initialSettings = await getSettingsData();

    const profileData = {
        id: user.id,
        name: user.name ?? '',
        email: user.email,
    };

    const twoFactorData = {
        twoFactorEnabled: user.twoFactorEnabled,
    };

    return (
        <div className="max-w-5xl mx-auto space-y-8">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Super Admin Settings</h1>
                <p className="text-muted-foreground mt-1">
                    Manage your account security and configure system-wide integrations.
                </p>
            </div>

            <Tabs defaultValue="profile" className="space-y-6">
                <TabsList className="bg-muted/50 p-1 border">
                    <TabsTrigger value="profile" className="gap-2 data-[state=active]:bg-background">
                        <UserCircle className="h-4 w-4" />
                        Personal Details
                    </TabsTrigger>
                    <TabsTrigger value="security" className="gap-2 data-[state=active]:bg-background">
                        <ShieldCheck className="h-4 w-4" />
                        Security (2FA)
                    </TabsTrigger>
                    <TabsTrigger value="integrations" className="gap-2 data-[state=active]:bg-background">
                        <Webhook className="h-4 w-4" />
                        Integrations
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="profile" className="space-y-6">
                    <PersonalDetailsForm initialData={profileData} />
                </TabsContent>

                <TabsContent value="security" className="space-y-6">
                    <TwoFactorSection initialData={twoFactorData} />
                </TabsContent>

                <TabsContent value="integrations" className="space-y-6">
                    <IntegrationSettingsForm initialSettings={initialSettings} />
                </TabsContent>
            </Tabs>
        </div>
    );
}
