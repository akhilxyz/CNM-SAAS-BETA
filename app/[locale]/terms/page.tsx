import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingFooter } from '@/components/landing/LandingFooter';

export const metadata = {
  title: 'Terms of Service',
  description: 'Read our terms and conditions for using our services.',
};

export default async function TermsPage() {
  const [user, branding] = await Promise.all([
    getUser(),
    db.query.branding.findFirst(),
  ]);

  const siteName = branding?.name || 'CNMFlow';
  const companyEmail = branding?.email || 'kangrahulchul@gmail.com';
  const companyPhone = branding?.phone || '+91 82190 59432';
  const companyAddress = branding?.address || 'India';

  const primaryColor = branding?.primaryColor || '#7C3AED';
  const secondaryColor = (branding as any)?.secondaryColor || '#EC4899';
  const lastUpdated = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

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
              Terms of <span style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Service</span>
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-gray-500 dark:text-gray-400">
              <span className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                Last Updated: {lastUpdated}
              </span>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="max-w-4xl mx-auto px-6 py-20">
          <div className="prose prose-lg dark:prose-invert max-w-none space-y-12 text-gray-700 dark:text-gray-300">
            <section className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-white/5 p-8 rounded-3xl shadow-sm">
              <p className="leading-relaxed text-lg">
                Welcome to {siteName} (“Company”, “we”, “our”, “us”). These Terms of Service (“Terms”) govern your access to and use of our WhatsApp API subscription services, website, and related services (collectively, the “Services”).
              </p>
              <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800/30">
                <div className="w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-[10px] text-white">!</span>
                </div>
                <p className="text-sm font-semibold text-purple-900 dark:text-purple-300">
                  By purchasing, subscribing to, or using our Services, you agree to be bound by these Terms.
                </p>
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">01</span>
                Acceptance & Eligibility
              </h2>
              <p>By accessing or using our Services, you confirm that you are at least 18 years old and have the legal authority to enter into this agreement.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {["Legal Capacity", "Compliance", "Acceptance of Updates", "Age Verification"].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-4 rounded-2xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5">
                    <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                    <span className="text-sm font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">02</span>
                Service Description
              </h2>
              <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-white/5 shadow-sm space-y-4">
                <p>{siteName} provides WhatsApp Business API access on a subscription basis. We lead facilitation; WhatsApp services are subject to Meta's policies.</p>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2 text-sm italic opacity-70">
                    - Service availability depends on third-party providers (Meta/WhatsApp).
                  </li>
                  <li className="flex items-start gap-2 text-sm italic opacity-70">
                    - We do not guarantee uninterrupted or error-free operation.
                  </li>
                </ul>
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">03</span>
                Acceptable Use
              </h2>
              <p className="font-medium text-red-600 dark:text-red-400">Strictly prohibited activities include:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  "Spam / Junk Messaging",
                  "Fraudulent Activity",
                  "Harmful Content",
                  "Meta Policy Violations",
                  "IP Infringement"
                ].map((tag, i) => (
                  <span key={i} className="px-4 py-2 rounded-2xl bg-red-50 dark:bg-red-900/10 text-red-700 dark:text-red-300 text-[13px] font-bold border border-red-100 dark:border-red-900/20 shadow-sm">
                    {tag}
                  </span>
                ))}
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">04</span>
                Billing & Payments
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 rounded-3xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/20">
                  <h3 className="font-bold text-lg mb-4 text-blue-900 dark:text-blue-300">Subscriptions</h3>
                  <p className="text-sm opacity-80">Fees must be paid in advance. Monthly plans are non-refundable; annual plans have a 15-day pro-rated window.</p>
                </div>
                <div className="p-6 rounded-3xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5">
                  <h3 className="font-bold text-lg mb-4 text-gray-900 dark:text-white">Responsibility</h3>
                  <p className="text-sm opacity-80">You are responsible for maintaining valid billing info and ensuring sufficient funds for renewals.</p>
                </div>
              </div>
            </section>

            <section className="bg-zinc-900 dark:bg-white p-10 rounded-[40px] text-white dark:text-zinc-900">
              <h2 className="text-3xl font-bold mb-6">Need Clarification?</h2>
              <p className="text-lg opacity-80 mb-8">Our legal and support teams are here to help you understand your rights and obligations.</p>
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
            </section>
          </div>
        </div>
      </main>

      <LandingFooter branding={branding} />
    </div>
  );
}