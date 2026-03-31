'use client';

import { useActionState, startTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { editTeam, ActionState } from '@/app/[locale]/(superadmin)/admin-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Loader2 } from 'lucide-react';
import { Team } from '@/lib/db/schema';

const schema = z.object({
    name: z.string().min(2, 'Team name must be at least 2 characters'),
    planId: z.string().min(1, 'Please select a plan'),
    subscriptionStatus: z.string().min(1, 'Please select a status'),
});

type FormValues = z.infer<typeof schema>;

interface EditTeamFormProps {
    team: any; // Using any for simplicity as fetching full schema type with relations can be tricky, but ideally strict typed.
    // We know what properties we are fetching: id, name, planId, subscriptionStatus
    plans: { id: number; name: string }[];
}

export function EditTeamForm({ team, plans }: EditTeamFormProps) {
    const [state, formAction, isPending] = useActionState(editTeam, {} as ActionState);

    const form = useForm<FormValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            name: team.name,
            planId: team.planId?.toString() || '',
            subscriptionStatus: team.subscriptionStatus || 'active',
        },
    });

    return (
        <div className="max-w-md w-full mx-auto space-y-6">
            {state.error && (
                <div className="text-red-500 text-sm">{state.error}</div>
            )}
            {state.success && (
                <div className="text-green-500 text-sm mb-4">{state.success}</div>
            )}
            <Form {...form}>
                <form action={formAction} className="space-y-4" onSubmit={form.handleSubmit((data) => {
                    const formData = new FormData();
                    formData.append('id', team.id.toString());
                    formData.append('name', data.name);
                    formData.append('planId', data.planId);
                    formData.append('subscriptionStatus', data.subscriptionStatus);
                    startTransition(() => {
                        formAction(formData);
                    });
                })}>
                    <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Team Name</FormLabel>
                                <FormControl>
                                    <Input placeholder="Acme Corp" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="planId"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Plan</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select a plan" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {plans.map((plan) => (
                                            <SelectItem key={plan.id} value={plan.id.toString()}>
                                                {plan.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="subscriptionStatus"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Status</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select status" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="trialing">Trialing</SelectItem>
                                        <SelectItem value="past_due">Past Due</SelectItem>
                                        <SelectItem value="canceled">Canceled</SelectItem>
                                        <SelectItem value="unpaid">Unpaid</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <Button type="submit" className="w-full" disabled={isPending}>
                        {isPending ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
                        Update Team
                    </Button>
                </form>
            </Form>
        </div>
    );
}
