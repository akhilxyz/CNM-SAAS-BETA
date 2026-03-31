import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingFooter } from '@/components/landing/LandingFooter';

export const metadata = {
    title: 'Refund & Cancellation Policy',
    description: 'Read our refund and cancellation policy for WhatsApp API subscription services.',
};

export default async function RefundCancellationPage() {
    const [user, branding] = await Promise.all([
        getUser(),
        db.query.branding.findFirst(),
    ]);

    const siteName = branding?.name || 'CNMFlow';
    const companyEmail = branding?.email || 'kangrahulchul@gmail.com';
    const companyPhone = branding?.phone || '+91 82190 59432';

    const lastUpdated = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const primaryColor = branding?.primaryColor || '#7C3AED';
    const secondaryColor = (branding as any)?.secondaryColor || '#EC4899';

    return (
        <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-zinc-950 transition-colors duration-300">
            <LandingHeader user={user} branding={branding} />

            <main className="flex-grow">
                {/* Hero Section */}
                <div className="relative py-20 overflow-hidden border-b border-gray-100 dark:border-white/5 bg-white dark:bg-zinc-900/50">
                    <div className="absolute inset-0 pointer-events-none opacity-30 dark:opacity-20"
                        style={{
                            background: `radial-gradient(circle at 20% 30%, ${primaryColor}44 0%, transparent 70%), radial-gradient(circle at 80% 70%, ${secondaryColor}33 0%, transparent 70%)`
                        }}
                    />
                    <div className="max-w-4xl mx-auto px-6 relative z-10">
                        <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight text-gray-900 dark:text-white mb-6">
                            Refund & <span style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Cancellation</span>
                        </h1>
                        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                            <span className="flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                Effective: {lastUpdated}
                            </span>
                            <span className="hidden sm:block opacity-30">•</span>
                            <span>Updated: {lastUpdated}</span>
                        </div>
                    </div>
                </div>

                {/* Content Section */}
                <div className="max-w-4xl mx-auto px-6 py-20">
                    <div className="prose prose-lg dark:prose-invert max-w-none space-y-12 text-gray-700 dark:text-gray-300">
                        <section className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-white/5 p-8 rounded-3xl shadow-sm">
                            <p className="leading-relaxed text-lg">
                                At {siteName} (“Company”, “we”, “our”, “us”), we strive to maintain a transparent and customer-friendly subscription process. Please review this Refund & Cancellation Policy carefully before purchasing our WhatsApp API subscription services.
                            </p>
                        </section>

                        <section className="space-y-6">
                            <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">01</span>
                                Subscription Cancellation
                            </h2>
                            <p>You may cancel your subscription at any time. The cancellation will take effect at the end of your current billing cycle.</p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {[
                                    { title: "Effective Date", desc: "Access remains until the end of the paid cycle." },
                                    { title: "Auto-Renewal", desc: "Cancel before renewal to avoid the next charge." },
                                    { title: "Monthly plans", desc: "No partial-month cancellations are processed." },
                                    { title: "Continuous Access", desc: "Services active until current period expires." }
                                ].map((box, i) => (
                                    <div key={i} className="p-5 rounded-2xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5">
                                        <h3 className="font-bold text-sm mb-1 text-gray-900 dark:text-white">{box.title}</h3>
                                        <p className="text-xs opacity-70">{box.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="space-y-6">
                            <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">02</span>
                                Refund Eligibility
                            </h2>
                            <div className="space-y-4">
                                <div className="p-6 rounded-3xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20">
                                    <h3 className="font-bold text-lg mb-2 text-red-900 dark:text-red-300">Monthly Plans</h3>
                                    <p className="text-sm opacity-80">Monthly subscriptions are strictly non-refundable. Early cancellation does not entitle you to a refund for unused time.</p>
                                </div>
                                <div className="p-6 rounded-3xl bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/20">
                                    <h3 className="font-bold text-lg mb-2 text-green-900 dark:text-green-300">Annual Plans</h3>
                                    <p className="text-sm opacity-80">Refund requests must be made within 15 days. Approved refunds are pro-rated for the unused period. After 15 days, fees are non-refundable.</p>
                                </div>
                            </div>

                            <div className="p-6 rounded-3xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/20">
                                <h3 className="font-bold text-lg mb-4 text-blue-900 dark:text-blue-300">Duplicate Transactions</h3>
                                <p className="text-sm opacity-80 mb-4">Verification required for duplicate charges or technical billing errors. Upon proof, full refunds are processed to the original payment method.</p>
                            </div>
                        </section>

                        <section className="space-y-6">
                            <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">03</span>
                                Service Disruptions
                            </h2>
                            <p>Internal technical issues preventing service for &gt;48 consecutive hours may entitle you to service credits or partial refunds.</p>
                            <div className="p-6 rounded-3xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5">
                                <h3 className="font-bold text-sm mb-3">Exclusions:</h3>
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {["Third-party outages (Meta)", "ISP failures", "Force Majeure events", "User-side misconfigurations"].map((ex, i) => (
                                        <li key={i} className="flex items-center gap-2 text-xs opacity-60">
                                            <div className="w-1 h-1 rounded-full bg-gray-400" /> {ex}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </section>

                        <section className="bg-zinc-900 dark:bg-white p-10 rounded-[40px] text-white dark:text-zinc-900">
                            <h2 className="text-3xl font-bold mb-6">Need Support?</h2>
                            <p className="text-lg opacity-80 mb-8">For any cancellation or refund-related inquiries, our billing team is ready to assist you.</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 font-medium">
                                <a href={`mailto:${companyEmail}`} className="flex items-center gap-4 p-5 rounded-3xl border border-white/10 dark:border-zinc-200 hover:bg-white/5 dark:hover:bg-zinc-50 transition-colors">
                                    <div className="text-2xl">✉</div>
                                    <div className="truncate text-sm">{companyEmail}</div>
                                </a>
                                <a href={`tel:${companyPhone.replace(/\s+/g, '')}`} className="flex items-center gap-4 p-5 rounded-3xl border border-white/10 dark:border-zinc-200 hover:bg-white/5 dark:hover:bg-zinc-50 transition-colors">
                                    <div className="text-2xl">📞</div>
                                    <div className="truncate text-sm">{companyPhone}</div>
                                </a>
                            </div>
                            <p className="mt-8 text-xs opacity-50 italic text-center">We value your trust and strive to address all concerns fairly and professionally.</p>
                        </section>
                    </div>
                </div>
            </main>

            <LandingFooter branding={branding} />
        </div>
    );
}
