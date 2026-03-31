import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { storagePlans, tokenPlans, plans, branding } from '@/lib/db/schema';
import { eq, asc } from 'drizzle-orm';
import LandingClient from './landing-client';

export default async function Page() {
    const [user, brandingData, subscriptionPlans, storageP, tokenP] = await Promise.all([
        getUser(),
        db.query.branding.findFirst(),
        db.select().from(plans).orderBy(asc(plans.amount)),
        db.select().from(storagePlans).where(eq(storagePlans.isActive, true)).orderBy(asc(storagePlans.price)),
        db.select().from(tokenPlans).where(eq(tokenPlans.isActive, true)).orderBy(asc(tokenPlans.price)),
    ]);

    return (
        <LandingClient
            user={user}
            branding={brandingData}
            subscriptionPlans={subscriptionPlans}
            storagePlans={storageP}
            tokenPlans={tokenP}
        />
    );
}
