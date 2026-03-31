import { getAllPlans, getTeamById } from '@/lib/db/admin-queries';
import { EditTeamForm } from './edit-team-form';
import { notFound } from 'next/navigation';

export default async function EditTeamPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const teamId = parseInt(id);

    if (isNaN(teamId)) {
        notFound();
    }

    const [team, plans] = await Promise.all([
        getTeamById(teamId),
        getAllPlans()
    ]);

    if (!team) {
        notFound();
    }

    return (
        <div className="max-w-2xl mx-auto py-8">
            <h1 className="text-2xl font-bold mb-6 text-center">Edit Team: {team.name}</h1>
            <EditTeamForm team={team} plans={plans} />
        </div>
    );
}
