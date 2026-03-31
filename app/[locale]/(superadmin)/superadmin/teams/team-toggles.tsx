'use client';

import { Switch } from '@/components/ui/switch';
import { updateTeam } from '../../admin-actions';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

interface TeamTogglesProps {
    id: number;
    initialPopupAds: boolean;
    initialBlock: boolean;
}

export function TeamToggles({ id, initialPopupAds, initialBlock }: TeamTogglesProps) {
    const router = useRouter();

    const handleToggle = async (field: 'popupAds' | 'block', value: boolean) => {
        // Optimistic update locally could be done here if needed, but for now relying on revalidatePath
        const result = await updateTeam(id, { [field]: value });

        if (result.error) {
            toast.error(result.error);
        } else {
            toast.success(`${field === 'popupAds' ? 'Popup Ads' : 'Block status'} updated`);
        }
    };

    return (
        <div className="flex gap-4">
            <div className="flex items-center gap-2">
                <Switch
                    checked={initialPopupAds}
                    onCheckedChange={(checked) => handleToggle('popupAds', checked)}
                />
                <span className="text-sm text-muted-foreground whitespace-nowrap">Ads</span>
            </div>
            <div className="flex items-center gap-2">
                <Switch
                    checked={initialBlock}
                    onCheckedChange={(checked) => handleToggle('block', checked)}
                    className="data-[state=checked]:bg-destructive"
                />
                <span className="text-sm text-muted-foreground whitespace-nowrap">Block</span>
            </div>
        </div>
    );
}
