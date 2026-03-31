import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingFooter } from '@/components/landing/LandingFooter';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Read our privacy policy and data handling practices.',
};

export default async function PrivacyPage() {
  const [user, branding] = await Promise.all([
    getUser(),
    db.query.branding.findFirst(),
  ]);

  const siteName = branding?.name || 'CNMFlow';
  const companyEmail = branding?.email || 'kangrahulchul@gmail.com';
  const companyPhone = branding?.phone || '+91 82190 59432';
  const companyAddress = branding?.address || 'India';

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
              Privacy <span style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Policy</span>
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-gray-500 dark:text-gray-400">
              <span className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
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
                At {siteName} (“Company”, “we”, “our”, “us”), your privacy is important to us. This Privacy Policy explains how we collect, use, disclose, and protect your information when you use our WhatsApp API subscription services, website, and related services (collectively, the “Services”).
              </p>
              <div className="mt-6 flex items-start gap-3 p-4 rounded-2xl bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800/30">
                <div className="w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-[10px] text-white">i</span>
                </div>
                <p className="text-sm font-semibold text-purple-900 dark:text-purple-300">
                  By accessing or using our Services, you agree to the terms of this Privacy Policy.
                </p>
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">01</span>
                Information We Collect
              </h2>
              <p>We may collect the following categories of information to provide and improve our services.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { title: "Personal Information", items: ["Full name", "Email address", "Phone number", "Billing address"] },
                  { title: "Business Information", items: ["Company name", "Contact details", "WhatsApp Number", "Usage behavior"] }
                ].map((cat, idx) => (
                  <div key={idx} className="p-6 rounded-3xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5">
                    <h3 className="font-bold text-lg mb-4 text-gray-900 dark:text-white">{cat.title}</h3>
                    <ul className="space-y-3">
                      {cat.items.map((item, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm">
                          <div className="w-1.5 h-1.5 rounded-full bg-purple-500/50" /> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="p-6 rounded-3xl bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/20">
                <h3 className="font-bold text-lg mb-2 text-blue-900 dark:text-blue-300">Payment Information</h3>
                <p className="text-sm leading-relaxed text-blue-800/80 dark:text-blue-400/80">
                  Payments are processed securely via trusted third-party payment gateways (e.g., Razorpay, Stripe). We do not store your debit/credit card details or banking credentials.
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5">
                <h3 className="font-bold text-lg mb-4 text-gray-900 dark:text-white">Usage & Technical Data</h3>
                <div className="flex flex-wrap gap-2">
                  {["API usage logs", "Message history", "IP address", "Browser/device data", "Diagnostics"].map((tag, i) => (
                    <span key={i} className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-800 text-[12px] font-medium border border-gray-100 dark:border-white/10 shadow-sm">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">02</span>
                How We Use Information
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  "Activate & manage subscriptions",
                  "Process payments & invoices",
                  "Provide technical support",
                  "Monitor service performance",
                  "Service communications",
                  "Product improvements",
                  "Compliance & legal safety"
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-white/5 shadow-sm">
                    <div className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center shrink-0">
                      <span className="text-[10px] text-green-600 dark:text-green-400">✓</span>
                    </div>
                    <span className="text-sm font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-6">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-sm font-black">03</span>
                Security & Retention
              </h2>
              <p>We implement technical and organizational safeguards including SSL encryption and secure infrastructure.</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { title: "Encryption", desc: "End-to-end SSL data protection." },
                  { title: "Storage", desc: "Secure enterprise infrastructure." },
                  { title: "Retention", desc: "Kept only as long as active." }
                ].map((card, i) => (
                  <div key={i} className="p-6 rounded-3xl bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-white/5 text-center">
                    <h3 className="font-bold mb-2 text-gray-900 dark:text-white">{card.title}</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{card.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-zinc-900 dark:bg-white p-10 rounded-[40px] text-white dark:text-zinc-900">
              <h2 className="text-3xl font-bold mb-6">Questions?</h2>
              <p className="text-lg opacity-80 mb-8">Feel free to reach out to our dedicated support team for any privacy-related inquiries.</p>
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