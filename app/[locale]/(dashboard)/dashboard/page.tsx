import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db/drizzle';
import { dripCampaigns, wabaTemplates, activityLogs, teamMembers, campaigns, automations } from '@/lib/db/schema';
import { getUser, getTeamForUser, getContactCount, getInstanceCount } from '@/lib/db/queries';
import { count, eq, desc } from 'drizzle-orm';
import {
    UsersRound,
    GitBranch,
    Database,
    LayoutGrid,
    Activity,
    Zap,
    CalendarDays,
    CreditCard,
    Target,
    Sparkles,
    Workflow,
    ArrowRight,
    HardDrive,
    Send
} from 'lucide-react';
import { Link } from '@/i18n/routing';
import { DashboardClient } from '@/components/dashboard/DashboardClient';

export default async function DashboardPage() {
    const t = await getTranslations('Dashboard');
    const user = await getUser();
    const team = await getTeamForUser();

    if (!user || !team) {
        return <div>Unauthorized</div>;
    }

    // Fetch all counts in parallel for performance
    const [
        totalContacts,
        totalInstances,
        totalDripCampaigns,
        totalTemplates,
        totalCampaigns,
        totalAutomations,
        recentActivity,
        totalTeamMembers
    ] = await Promise.all([
        getContactCount(team.id),
        getInstanceCount(team.id),
        db.select({ count: count() }).from(dripCampaigns).where(eq(dripCampaigns.teamId, team.id)).then(res => res[0].count).catch(() => 0),
        db.select({ count: count() }).from(wabaTemplates).where(eq(wabaTemplates.teamId, team.id)).then(res => res[0].count).catch(() => 0),
        db.select({ count: count() }).from(campaigns).where(eq(campaigns.teamId, team.id)).then(res => res[0].count).catch(() => 0),
        db.select({ count: count() }).from(automations).where(eq(automations.teamId, team.id)).then(res => res[0].count).catch(() => 0),
        db.select().from(activityLogs).where(eq(activityLogs.userId, user.id)).orderBy(desc(activityLogs.timestamp)).limit(5).catch(() => []),
        db.select({ count: count() }).from(teamMembers).where(eq(teamMembers.teamId, team.id)).then(res => res[0].count).catch(() => 1),
    ]);

    const plan = team.plan || {
        name: 'Free',
        maxContacts: 1000,
        maxUsers: 1,
        maxStorageMb: 50,
        isDripCampaignsEnabled: false,
        isTemplatesEnabled: false,
        isFlowBuilderEnabled: false,
        isAiEnabled: false,
        isCampaignsEnabled: false
    };

    const contactPercentage = Math.min(100, (totalContacts / (plan.maxContacts || 1)) * 100);
    const userPercentage = Math.min(100, (totalTeamMembers / (plan.maxUsers || 1)) * 100);

    // Storage and Token calculations
    const storageLimit = team.storageLimitMb || plan.maxStorageMb || 50;
    const storageUsed = Number(team.storageUsedMb) || 0;
    const storagePercentage = Math.min(100, (storageUsed / storageLimit) * 100);

    const totalTokens = team.totalTokens || 0;
    const tokensUsed = Number(team.tokenUsed) || 0;
    const tokenPercentage = totalTokens > 0 ? Math.min(100, (tokensUsed / totalTokens) * 100) : 0;

    const stats = {
        totalContacts,
        totalInstances,
        totalDripCampaigns,
        totalTemplates,
        totalCampaigns,
        totalAutomations,
        recentActivity,
        totalTeamMembers
    };

    const usage = {
        contactPercentage,
        userPercentage,
        storageUsed,
        storageLimit,
        storagePercentage,
        tokensUsed,
        totalTokens,
        tokenPercentage
    };

    return (
        <DashboardClient 
            user={user}
            team={team}
            stats={stats}
            plan={plan}
            usage={usage}
        />
    );
}
