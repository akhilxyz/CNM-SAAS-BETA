import { headers } from 'next/headers';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

import { getBranding } from '@/lib/db/queries/branding';

export const metadata = {
    title: 'Shipping & Delivery Policy',
    description: 'Read our shipping and delivery policy for digital services.',
};

export default async function ShippingDeliveryPage() {
    const branding = await getBranding().catch(() => null);

    const siteName = branding?.name || 'CNM Academy';
    const companyEmail = branding?.email || 'kangrahulchul@gmail.com';
    const companyPhone = branding?.phone || '+91 82190 59432';
    const companyAddress = branding?.address || 'India';

    const lastUpdated = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    return (
        <main className="min-h-screen bg-background py-16 px-4 sm:px-6 lg:px-8 relative">
            <div className="max-w-4xl mx-auto">
                <Link href="/">
                    <Button variant="ghost" className="absolute top-6 left-6 md:top-8 md:left-8 pl-0 hover:bg-transparent hover:text-primary">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
                    </Button>
                </Link>

                <h1 className="text-4xl font-bold tracking-tight text-foreground mb-2">Shipping & Delivery Policy</h1>
                <div className="text-muted-foreground mb-10 flex flex-col sm:flex-row sm:gap-4 text-sm">
                    <p>Effective Date: {lastUpdated}</p>
                    <p className="hidden sm:block">•</p>
                    <p>Last Updated: {lastUpdated}</p>
                </div>

                <div className="space-y-8 text-foreground/90 leading-relaxed md:text-lg">
                    <section>
                        <p>
                            At {siteName} (“Company”, “we”, “our”, “us”), we provide digital services, specifically WhatsApp API subscription services. As our offerings are digital in nature, no physical products are shipped.
                        </p>
                        <p className="mt-4 font-medium">
                            This Shipping & Delivery Policy explains how our digital services are delivered and activated.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">1. Nature of Service</h2>
                        <ul className="list-disc pl-6 space-y-2 mt-4">
                            <li><strong>Service Type:</strong> WhatsApp API Subscription (Digital Service)</li>
                            <li><strong>Product Category:</strong> SaaS (Software as a Service)</li>
                            <li><strong>Physical Shipping:</strong> Not applicable</li>
                        </ul>
                        <p className="mt-4 font-medium">
                            All services are delivered electronically.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">2. Service Activation & Delivery</h2>

                        <h3 className="text-xl font-medium mt-6 mb-2">2.1 Activation Timeline</h3>
                        <ul className="list-disc pl-6 space-y-2 mt-2">
                            <li>Your subscription will typically be activated within 24 hours of successful payment confirmation.</li>
                            <li>In certain cases (such as additional verification requirements), activation may take slightly longer.</li>
                        </ul>

                        <h3 className="text-xl font-medium mt-6 mb-2">2.2 Delivery Method</h3>
                        <p className="mt-2">Upon activation, you will receive:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-2">
                            <li>API credentials and/or access details</li>
                            <li>Setup instructions (if applicable)</li>
                            <li>Confirmation of subscription</li>
                        </ul>

                        <p className="mt-4">Delivery will be made via:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-2">
                            <li>Registered Email Address</li>
                            <li>WhatsApp (if applicable)</li>
                        </ul>
                        <p className="mt-4 font-medium">
                            Please ensure your contact information is accurate at the time of purchase.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">3. Subscription Commencement</h2>
                        <ul className="list-disc pl-6 space-y-2 mt-4">
                            <li>Services begin immediately upon successful payment confirmation.</li>
                            <li>Billing cycle (Monthly or Annual) is determined by the plan selected at checkout.</li>
                            <li>Access to the Services is subject to compliance with our Terms of Service.</li>
                            <li>You will receive a confirmation notification once your subscription is active.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">4. Customer Responsibility</h2>
                        <p>You are responsible for:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-4">
                            <li>Providing accurate email and phone number details</li>
                            <li>Checking spam/junk folders for activation emails</li>
                            <li>Ensuring your WhatsApp Business account complies with platform policies</li>
                        </ul>
                        <p className="mt-4 font-medium">
                            Failure to provide correct information may delay activation.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">5. Failed, Delayed, or Duplicate Payments</h2>
                        <p>If you experience:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-4">
                            <li>Multiple charges</li>
                            <li>Payment failure but amount deducted</li>
                            <li>Billing discrepancies</li>
                        </ul>
                        <p className="mt-4 font-medium">
                            Please contact us immediately. Duplicate payments will be reviewed and refunded upon verification in accordance with our Refund Policy.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">6. Service Disruption & Downtime</h2>
                        <p>While we strive to ensure uninterrupted service, temporary interruptions may occur due to:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-4">
                            <li>Third-party platform issues (e.g., WhatsApp/Meta outages)</li>
                            <li>Network disruptions</li>
                            <li>Scheduled maintenance</li>
                            <li>Force majeure events</li>
                        </ul>
                        <p className="mt-4">
                            If the Service is unavailable for more than 48 consecutive hours due to an internal technical issue, you may be eligible for:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 mt-2">
                            <li>Service credit, or</li>
                            <li>Partial refund (at our discretion)</li>
                        </ul>
                        <p className="mt-4 font-medium">
                            Compensation does not apply to outages caused by third-party platforms beyond our control.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground">7. No Physical Shipping</h2>
                        <p>Since our Services are digital:</p>
                        <ul className="list-disc pl-6 space-y-2 mt-4">
                            <li>No shipping fees apply</li>
                            <li>No courier tracking details are provided</li>
                            <li>No physical documents are dispatched</li>
                        </ul>
                        <p className="mt-4 font-medium">
                            All communication and delivery occur electronically.
                        </p>
                    </section>

                    <section className="bg-muted p-8 rounded-2xl mt-12 border">
                        <h2 className="text-2xl font-semibold mb-6 text-foreground">8. Contact Information</h2>
                        <p className="mb-6">For activation issues, billing concerns, or delivery-related queries:</p>
                        <div className="space-y-4 font-medium">
                            <p className="text-lg">{siteName}</p>
                            <p className="flex items-center gap-2 text-muted-foreground">
                                <span className="text-xl">📍</span>
                                {companyAddress}
                            </p>
                            <p className="flex items-center gap-2">
                                <span className="text-xl">📧</span>
                                <a href={`mailto:${companyEmail}`} className="hover:text-primary transition-colors hover:underline underline-offset-4">
                                    {companyEmail}
                                </a>
                            </p>
                            <p className="flex items-center gap-2">
                                <span className="text-xl">📞</span>
                                <a href={`tel:${companyPhone.replace(/\s+/g, '')}`} className="hover:text-primary transition-colors hover:underline underline-offset-4">
                                    {companyPhone}
                                </a>
                            </p>
                        </div>
                    </section>

                    <p className="text-center text-muted-foreground italic mt-12 mb-8">
                        By purchasing our Services, you acknowledge and agree to this Shipping & Delivery Policy.
                    </p>
                </div>
            </div>
        </main>
    );
}
