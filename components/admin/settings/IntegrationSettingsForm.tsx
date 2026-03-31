'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Loader2, Save, PenLine, Lock } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

// Helper component for sensitive fields
function SensitiveField({
    id,
    label,
    value,
    isEncrypted,
    onChange,
    multiline = false,
}: {
    id: string;
    label: string;
    value: string;
    isEncrypted: boolean;
    onChange: (val: string) => void;
    multiline?: boolean;
}) {
    const isMasked = value === '********';

    function handleEdit() {
        onChange(''); // clear field so user can type new value
    }

    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center">
                <Label htmlFor={id} className="flex flex-col">
                    <span>{label}</span>
                    {isEncrypted && (
                        <span className="text-[10px] text-muted-foreground flex items-center mt-0.5 gap-1">
                            <Lock className="h-3 w-3 inline text-emerald-500" />
                            Encrypted in DB
                        </span>
                    )}
                </Label>
            </div>
            <div className="relative">
                {multiline ? (
                    <Textarea
                        id={id}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        disabled={isMasked}
                        className={`font-mono text-sm min-h-[100px] ${isMasked ? 'bg-muted/50 text-muted-foreground' : ''}`}
                        placeholder={`Enter ${label}...`}
                    />
                ) : (
                    <Input
                        id={id}
                        type="text"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        disabled={isMasked}
                        className={`font-mono text-sm ${isMasked ? 'bg-muted/50 text-muted-foreground' : ''}`}
                        placeholder={`Enter ${label}...`}
                    />
                )}
                {isMasked && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="absolute top-2 right-2 h-7 px-2 text-xs"
                        onClick={handleEdit}
                    >
                        <PenLine className="h-3 w-3 mr-1" />
                        Edit
                    </Button>
                )}
            </div>
        </div>
    );
}

// Group definitions
const INTEGRATIONS = [
    {
        id: 'meta',
        title: 'Meta / WhatsApp Cloud API',
        desc: 'Configure Meta App keys used for Embedded Signup.',
        fields: [
            { id: 'META_APP_ID', label: 'Meta App ID', type: 'text' },
            { id: 'META_APP_SECRET', label: 'Meta App Secret', type: 'password' },
            { id: 'NEXT_PUBLIC_META_APP_ID', label: 'Next Public Meta App ID', type: 'text' },
            { id: 'NEXT_PUBLIC_META_CONFIG_ID', label: 'Next Public Meta Config ID', type: 'text' },
        ],
    },
    {
        id: 'gcs',
        title: 'Google Cloud Storage (GCS)',
        desc: 'Storage keys for media uploading.',
        fields: [
            { id: 'GCS_PROJECT_ID', label: 'GCS Project ID', type: 'text' },
            { id: 'GCS_CLIENT_EMAIL', label: 'GCS Client Email', type: 'text' },
            { id: 'GCS_PRIVATE_KEY', label: 'GCS Private Key', type: 'password', multiline: true },
            { id: 'GCS_BUCKET_NAME', label: 'GCS Bucket Name', type: 'text' },
        ],
    },
    {
        id: 'razorpay',
        title: 'Razorpay Payments',
        desc: 'Indian region payment gateway settings.',
        fields: [
            { id: 'RAZORPAY_KEY_ID', label: 'Razorpay Key ID', type: 'text' },
            { id: 'RAZORPAY_KEY_SECRET', label: 'Razorpay Key Secret', type: 'password' },
        ],
    },
    {
        id: 'resend',
        title: 'Resend Email Service',
        desc: 'Email sending API key.',
        fields: [{ id: 'RESEND_API_KEY', label: 'Resend API Key', type: 'password' }],
    },
];

type SettingsMap = Record<string, { value: string; isInDb: boolean; isEncrypted: boolean }>;

export default function IntegrationSettingsForm({ initialSettings }: { initialSettings: SettingsMap }) {
    const [loading, setLoading] = useState(false);

    // Flatten the map into a simple state object holding current values
    const [values, setValues] = useState<Record<string, string>>(() => {
        const init: Record<string, string> = {};
        Object.keys(initialSettings).forEach((key) => {
            init[key] = initialSettings[key].value;
        });
        return init;
    });

    function handleUpdate(key: string, val: string) {
        setValues((prev) => ({ ...prev, [key]: val }));
    }

    async function handleSave(groupKeys: string[]) {
        setLoading(true);
        try {
            // Build payload containing ONLY the keys for this group
            const payload: Record<string, string> = {};
            groupKeys.forEach((k) => {
                payload[k] = values[k];
            });

            const res = await fetch('/api/superadmin/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ settings: payload }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to save settings');

            toast.success('Integration parameters updated. Services are automatically refreshed.');

            // Update local state to mask sensitive keys again if they were updated
            // We can do a quick GET to fetch fresh masked states
            const refreshRes = await fetch('/api/superadmin/settings');
            if (refreshRes.ok) {
                const freshData = await refreshRes.json();
                const freshValues: Record<string, string> = {};
                Object.keys(freshData.settings).forEach((k) => {
                    freshValues[k] = freshData.settings[k].value;
                });
                setValues(freshValues);
            }
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>System Integrations</CardTitle>
                <CardDescription>
                    Configure external service API keys. These settings override environment variables and are loaded dynamically
                    into internal services.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Accordion type="single" collapsible className="w-full">
                    {INTEGRATIONS.map((group) => (
                        <AccordionItem key={group.id} value={group.id} className="border bg-muted/20 rounded-lg mb-4 px-4 overflow-hidden">
                            <AccordionTrigger className="hover:no-underline py-4">
                                <div className="flex flex-col text-left">
                                    <span className="font-semibold text-base">{group.title}</span>
                                    <span className="text-sm font-normal text-muted-foreground mt-1">{group.desc}</span>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent className="pt-2 pb-6 space-y-6">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {group.fields.map((field) => {
                                        const isSensitive = field.type === 'password';
                                        if (isSensitive) {
                                            return (
                                                <div key={field.id} className={field.multiline ? 'sm:col-span-2' : ''}>
                                                    <SensitiveField
                                                        id={field.id}
                                                        label={field.label}
                                                        value={values[field.id] || ''}
                                                        isEncrypted={true}
                                                        multiline={field.multiline}
                                                        onChange={(val) => handleUpdate(field.id, val)}
                                                    />
                                                </div>
                                            );
                                        }
                                        return (
                                            <div key={field.id} className="space-y-2">
                                                <Label htmlFor={field.id}>{field.label}</Label>
                                                <Input
                                                    id={field.id}
                                                    type="text"
                                                    value={values[field.id] || ''}
                                                    className="font-mono text-sm"
                                                    onChange={(e) => handleUpdate(field.id, e.target.value)}
                                                    placeholder={`Enter ${field.label}...`}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="flex justify-end pt-2 border-t">
                                    <Button
                                        onClick={() => handleSave(group.fields.map((f) => f.id))}
                                        disabled={loading}
                                        variant="default"
                                        size="sm"
                                    >
                                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                        Save {group.title} Config
                                    </Button>
                                </div>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </CardContent>
        </Card>
    );
}
