'use client';

import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { updateBranding } from './branding-actions';
import type { Branding } from '@/lib/db/schema';
import Image from 'next/image';
import {
  Loader2, Save, AppWindow, Mail, Phone, MapPin,
  Image as ImageIcon, Globe, Palette, Eye,
} from 'lucide-react';

const schema = z.object({
  name: z.string().min(2, 'At least 2 characters'),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  primaryColor: z.string().optional().or(z.literal('')),
  logo: z.any(),
  favicon: z.any(),
  loginLogo: z.any(),
});

type FormValues = z.infer<typeof schema>;

const PRESET_COLORS = [
  { label: 'Indigo', hex: '#6366f1' },
  { label: 'Violet', hex: '#8b5cf6' },
  { label: 'Blue', hex: '#3b82f6' },
  { label: 'Cyan', hex: '#06b6d4' },
  { label: 'Emerald', hex: '#10b981' },
  { label: 'Rose', hex: '#f43f5e' },
  { label: 'Orange', hex: '#f97316' },
  { label: 'Amber', hex: '#f59e0b' },
];

type BrandingWithNew = Branding & { loginLogoUrl?: string | null; primaryColor?: string | null; secondaryColor?: string | null };

interface ImageUploadFieldProps {
  label: string;
  description: string;
  currentUrl?: string | null;
  fieldName: string;
  icon: React.FC<{ className?: string }>;
  previewSize?: 'sm' | 'md' | 'lg';
  onChange: (files: FileList | null) => void;
}

function ImageUploadField({ label, description, currentUrl, fieldName, icon: Icon, previewSize = 'md', onChange }: ImageUploadFieldProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const sizeMap = { sm: 32, md: 80, lg: 120 };
  const size = sizeMap[previewSize];
  const displayUrl = preview || currentUrl;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <Label className="font-medium">{label}</Label>
      </div>
      <div className="rounded-xl border border-dashed border-border p-4 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all">
        {displayUrl ? (
          <div className="flex items-center gap-4">
            <div className="relative rounded-lg overflow-hidden border bg-muted/30" style={{ width: size, height: size }}>
              <Image src={displayUrl} alt={label} fill className="object-contain p-1" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{preview ? 'New file selected' : 'Current file'}</p>
              <p className="text-xs text-muted-foreground">{description}</p>
              <button
                type="button"
                className="mt-2 text-xs text-indigo-500 hover:underline"
                onClick={() => inputRef.current?.click()}
              >
                Replace image →
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-2 w-full py-3"
          >
            <div className="rounded-full bg-muted p-3">
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
            </div>
            <span className="text-sm text-muted-foreground">{description}</span>
            <span className="text-xs text-indigo-500">Click to upload</span>
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          name={fieldName}
          onChange={e => {
            const files = e.target.files;
            if (files && files[0]) {
              setPreview(URL.createObjectURL(files[0]));
              onChange(files);
            }
          }}
        />
      </div>
    </div>
  );
}

export function BrandingForm({ branding }: { branding: BrandingWithNew | null | undefined }) {
  const [isPending, setIsPending] = useState(false);
  const [color, setColor] = useState(branding?.primaryColor || '#6366f1');
  const [secondaryColor, setSecondaryColor] = useState(branding?.secondaryColor || '#EC4899');

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: branding?.name || '',
      email: branding?.email || '',
      phone: branding?.phone || '',
      address: branding?.address || '',
      primaryColor: branding?.primaryColor || '#6366f1',
    },
  });

  async function onSubmit(data: FormValues) {
    setIsPending(true);
    try {
      const fd = new FormData();
      fd.append('name', data.name);
      fd.append('primaryColor', color);
      fd.append('secondaryColor', secondaryColor);
      if (data.email) fd.append('email', data.email);
      if (data.phone) fd.append('phone', data.phone);
      if (data.address) fd.append('address', data.address);
      if (data.logo && data.logo[0]) fd.append('logo', data.logo[0]);
      if (data.favicon && data.favicon[0]) fd.append('favicon', data.favicon[0]);
      if (data.loginLogo && data.loginLogo[0]) fd.append('loginLogo', data.loginLogo[0]);

      const result = await updateBranding(fd);
      if (result.success) {
        toast.success('Branding updated successfully');
      } else {
        toast.error(result.message || 'Failed to update branding');
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Identity + Contact */}
        <div className="lg:col-span-2 space-y-5">

          {/* Identity */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <AppWindow className="h-4 w-4" /> Platform Identity
              </CardTitle>
              <CardDescription>Displayed throughout the application and on the login page.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">App / Platform Name</Label>
                <Input id="name" placeholder="e.g. WhatsSaaS, ChatPro…" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Support Contact */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Mail className="h-4 w-4" /> Support & Contact
              </CardTitle>
              <CardDescription>Shown on terms of service, footer, and support pages.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" /> Support Email
                  </Label>
                  <Input id="email" type="email" placeholder="support@yourapp.com" {...register('email')} />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Support Phone
                  </Label>
                  <Input id="phone" placeholder="+1 234 567 8900" {...register('phone')} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address" className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" /> Company Address
                </Label>
                <Input id="address" placeholder="123 Business Ave, City, Country" {...register('address')} />
              </div>
            </CardContent>
          </Card>

          {/* Media uploads */}
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <ImageIcon className="h-4 w-4" /> Logos & Favicon
              </CardTitle>
              <CardDescription>Upload your brand images. PNG, SVG or WebP recommended.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-3">
              <ImageUploadField
                label="App Logo"
                description="Shown in sidebar & emails"
                currentUrl={branding?.logoUrl}
                fieldName="logo"
                icon={Globe}
                previewSize="lg"
                onChange={files => setValue('logo', files)}
              />
              <ImageUploadField
                label="Login Page Logo"
                description="Shown on the sign-in page"
                currentUrl={branding?.loginLogoUrl}
                fieldName="loginLogo"
                icon={Eye}
                previewSize="lg"
                onChange={files => setValue('loginLogo', files)}
              />
              <ImageUploadField
                label="Favicon"
                description="Browser tab icon (32×32)"
                currentUrl={branding?.faviconUrl}
                fieldName="favicon"
                icon={AppWindow}
                previewSize="sm"
                onChange={files => setValue('favicon', files)}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right: Theme Color */}
        <div className="space-y-5">
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Palette className="h-4 w-4" /> Primary Color Theme
              </CardTitle>
              <CardDescription>Controls accent colors, buttons, and badges throughout the app.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Live preview swatch */}
              <div
                className="rounded-xl h-24 w-full flex items-center justify-center font-semibold text-white text-lg shadow-md transition-all duration-300"
                style={{ background: `linear-gradient(135deg, ${color}, ${secondaryColor})` }}
              >
                {branding?.name || 'Platform'}
              </div>

              {/* Primary color presets */}
              <div>
                <p className="text-xs text-muted-foreground mb-2 font-medium">Primary Color Presets</p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map(p => (
                    <button
                      key={p.hex}
                      type="button"
                      title={p.label}
                      onClick={() => setColor(p.hex)}
                      className={`h-8 w-8 rounded-full border-2 transition-all hover:scale-110 ${color === p.hex ? 'border-foreground scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: p.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Primary custom hex */}
              <div className="space-y-1.5">
                <Label className="text-xs">Primary Hex Color</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={color}
                    onChange={e => setColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-md border bg-transparent p-0.5"
                  />
                  <Input
                    value={color}
                    onChange={e => setColor(e.target.value)}
                    placeholder="#6366f1"
                    className="font-mono"
                  />
                </div>
              </div>

              {/* Secondary color presets */}
              <div>
                <p className="text-xs text-muted-foreground mb-2 font-medium">Secondary Color Presets</p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map(p => (
                    <button
                      key={p.hex}
                      type="button"
                      title={p.label}
                      onClick={() => setSecondaryColor(p.hex)}
                      className={`h-8 w-8 rounded-full border-2 transition-all hover:scale-110 ${secondaryColor === p.hex ? 'border-foreground scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: p.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Secondary custom hex */}
              <div className="space-y-1.5">
                <Label className="text-xs">Secondary Hex Color</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={e => setSecondaryColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-md border bg-transparent p-0.5"
                  />
                  <Input
                    value={secondaryColor}
                    onChange={e => setSecondaryColor(e.target.value)}
                    placeholder="#EC4899"
                    className="font-mono"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Preview card */}
          <Card className="border-border/50 overflow-hidden">
            <div className="h-2" style={{ background: `linear-gradient(135deg, ${color}, ${secondaryColor})` }} />
            <CardContent className="pt-4 space-y-2">
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Preview</p>
              <div className="space-y-2">
                <button
                  type="button"
                  className="w-full rounded-lg py-2 text-sm font-medium text-white transition-all hover:opacity-90"
                  style={{ background: `linear-gradient(135deg, ${color}, ${secondaryColor})` }}
                >
                  Primary Button
                </button>
                <div className="flex gap-2">
                  <span
                    className="rounded-full px-2.5 py-1 text-xs font-medium text-white"
                    style={{ backgroundColor: color }}
                  >
                    Badge
                  </span>
                  <span
                    className="rounded-full border px-2.5 py-1 text-xs font-medium"
                    style={{ borderColor: color, color }}
                  >
                    Outline
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Submit */}
      <div className="flex justify-end">
        <Button type="submit" disabled={isPending} size="lg" className="gap-2 min-w-40">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Branding
        </Button>
      </div>
    </form>
  );
}
