import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

import { getBranding } from '@/lib/db/queries/branding';

export const metadata = {
    title: 'About Us',
    description: 'Learn more about our company and mission.',
};

export default async function AboutPage() {
    const branding = await getBranding().catch(() => null);

    const siteName = branding?.name || 'CNM Academy';
    const companyEmail = branding?.email || 'kangrahulchul@gmail.com';
    const companyPhone = branding?.phone || '+91 82190 59432';

    return (
        <main className="min-h-screen bg-background py-16 px-4 sm:px-6 lg:px-8 relative">
            <div className="max-w-4xl mx-auto">
                <Link href="/">
                    <Button variant="ghost" className="absolute top-6 left-6 md:top-8 md:left-8 pl-0 hover:bg-transparent hover:text-primary">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
                    </Button>
                </Link>

                <h1 className="text-4xl font-bold tracking-tight text-foreground mb-6">About Us</h1>

                <div className="space-y-8 text-foreground/90 leading-relaxed md:text-lg">
                    <section>
                        <p className="font-medium text-xl text-foreground mb-4">
                            Welcome to {siteName} — your trusted partner in smart business communication.
                        </p>
                        <p>
                            We specialize in providing WhatsApp API subscription services designed to streamline customer engagement, automate messaging workflows, and improve operational efficiency for businesses of all sizes. Whether you are a startup, marketing agency, service provider, or eCommerce brand, our solutions help you scale communication effortlessly.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground mt-10">Who We Are</h2>
                        <p>
                            Based in Himachal Pradesh, India, {siteName} is built by a team of digital innovators passionate about simplifying business automation.
                        </p>
                        <p className="mt-4">
                            We understand that modern businesses require:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 mt-4 mb-4">
                            <li>Faster customer response times</li>
                            <li>Reliable automation systems</li>
                            <li>Scalable messaging solutions</li>
                            <li>Secure data handling</li>
                        </ul>
                        <p>
                            Our platform enables businesses — both in India and globally — to leverage the power of WhatsApp Business API to build stronger customer relationships through real-time communication.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground mt-10">What We Do</h2>
                        <p className="mb-4">We provide:</p>
                        <ul className="list-disc pl-6 space-y-2 mb-4">
                            <li>WhatsApp API subscription access</li>
                            <li>Business messaging automation tools</li>
                            <li>Scalable communication infrastructure</li>
                            <li>Ongoing technical support</li>
                        </ul>
                        <p>
                            Our services are designed to be simple, reliable, and efficient — without requiring complex technical knowledge.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground mt-10">Our Mission</h2>
                        <p className="mb-4">
                            To empower businesses with tools that make communication faster, smarter, and more meaningful — without technical complexity.
                        </p>
                        <p>
                            We aim to remove barriers between businesses and their customers by offering dependable automation solutions that are easy to implement and manage.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground mt-10">Our Commitment</h2>
                        <p className="mb-4">We are committed to delivering:</p>
                        <ul className="list-disc pl-6 space-y-2 mb-4">
                            <li>Transparent subscription and pricing policies</li>
                            <li>Strong data privacy and security standards</li>
                            <li>Quick activation of services</li>
                            <li>Responsive and reliable customer support</li>
                            <li>Continuous service improvement</li>
                        </ul>
                        <p className="font-medium">
                            Customer trust and long-term partnerships are at the core of everything we do.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-foreground mt-10">Founder’s Note</h2>
                        <p className="mb-4">
                            At {siteName}, we believe technology should serve you — not overwhelm you.
                        </p>
                        <p>
                            Our mission is to simplify WhatsApp automation so you can focus on what matters most: growing your business, building customer relationships, and delivering exceptional value.
                        </p>
                    </section>

                    <section className="bg-muted p-8 rounded-2xl mt-12 border">
                        <h2 className="text-2xl font-semibold mb-6 text-foreground">Contact Us</h2>
                        <p className="mb-6">We’re always here to help.</p>
                        <div className="space-y-4 font-medium">
                            <p className="text-lg">{siteName}</p>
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
                </div>
            </div>
        </main>
    );
}
