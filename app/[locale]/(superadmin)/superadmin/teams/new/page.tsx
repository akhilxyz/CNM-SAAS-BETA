import { getAllPlans } from '@/lib/db/admin-queries';
import { CreateTeamForm } from './create-team-form';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export default async function CreateTeamPage() {
    const plans = await getAllPlans();

    return (
        <div className="max-w-2xl mx-auto py-8">
            <div className="mb-6">
                <Link href="/superadmin/teams">
                    <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
                        <ArrowLeft className="h-4 w-4" />
                        Back to Teams
                    </Button>
                </Link>
            </div>
            <h1 className="text-2xl font-bold mb-6 text-center">Create New Team</h1>
            <CreateTeamForm plans={plans} />
        </div>
    );
}
