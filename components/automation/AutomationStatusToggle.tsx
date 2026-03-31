'use client';

import React, { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { toggleAutomationStatus } from '@/app/[locale]/(dashboard)/automation/actions';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

interface AutomationStatusToggleProps {
  id: number;
  initialActive: boolean;
}

export function AutomationStatusToggle({ id, initialActive }: AutomationStatusToggleProps) {
  const t = useTranslations('Automation');
  const [isActive, setIsActive] = useState(initialActive);
  const [isLoading, setIsLoading] = useState(false);

  const handleToggle = async (checked: boolean) => {
    setIsActive(checked);
    setIsLoading(true);

    try {
      const res = await toggleAutomationStatus(id, checked);
      if (!res.success) {
        throw new Error(res.error || t('failed_to_update_status_toast'));
      }
      toast.success(checked ? t('automation_activated_toast') : t('automation_paused_toast'));
    } catch (error: any) {
      setIsActive(!checked);
      toast.error(error.message || t('failed_to_update_status_toast'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <Switch
        checked={isActive}
        onCheckedChange={handleToggle}
        disabled={isLoading}
      />
    </div>
  );
}