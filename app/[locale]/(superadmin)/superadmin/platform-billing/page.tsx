import { getUser } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import { getPlatformBillingData } from './platform-billing-actions';
import CloudBillingDashboard from './CloudBillingDashboard';

export default async function PlatformBillingPage() {
    const user = await getUser();

    if (!user || user.role !== 'superadmin') {
        redirect('/dashboard');
    }

    const billingData = await getPlatformBillingData();
    
    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Platform Infrastructure Billing</h1>
                <p className="text-muted-foreground mt-1">
                    Monitor your internal cloud costs for database, storage, and compute.
                </p>
            </div>

            <CloudBillingDashboard 
                initialData={billingData} 
            />
        </div>
    );
}
