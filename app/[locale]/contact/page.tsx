'use client';

import { Mail, MapPin, MessageSquare, Send, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useActionState, useEffect } from 'react';
import { sendContactMessage } from './actions';
import { toast } from 'sonner';
import { useBranding } from '@/providers/branding-provider';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { motion } from 'framer-motion';

export default function ContactPage() {
  const { branding } = useBranding();
  const siteName = branding?.name || 'CNMFlow';
  const primaryColor = branding?.primaryColor || '#7C3AED';
  const secondaryColor = branding?.secondaryColor || '#EC4899';

  const [state, formAction, isPending] = useActionState(sendContactMessage, {});

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state]);

  const cardStyle = "bg-white/70 dark:bg-zinc-900/70 backdrop-blur-xl border border-gray-100 dark:border-white/5 shadow-2xl rounded-[3rem]";

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-zinc-950 transition-colors duration-300">
      <LandingHeader branding={branding} />

      <main className="flex-grow relative overflow-hidden flex items-center justify-center py-20 px-6">
        {/* Abstract Background Orbs */}
        <div className="absolute top-0 -left-20 w-96 h-96 bg-purple-500/10 dark:bg-purple-500/5 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 -right-20 w-96 h-96 bg-pink-500/10 dark:bg-pink-500/5 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-5 gap-12 relative z-10">

          {/* Left: Info Panel */}
          <div className="lg:col-span-2 flex flex-col justify-center space-y-10">
            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="text-5xl md:text-6xl font-black tracking-tight text-gray-900 dark:text-white mb-6">
                Let's <span style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Talk.</span>
              </h1>
              <p className="text-xl text-gray-600 dark:text-gray-400 leading-relaxed font-medium">
                Ready to automate your workflows? Our experts are here to help you design the perfect agentic experience.
              </p>
            </motion.div>

            <div className="space-y-6">
              {[
                { icon: Mail, title: "Email Us", val: branding?.email || "support@cnmflow.com", color: "text-blue-500" },
                { icon: MessageSquare, title: "Live Chat", val: "Available Mon-Fri, 9am - 6pm", color: "text-green-500" },
                { icon: MapPin, title: "Office", val: branding?.address || "Global HQ, Palo Alto", color: "text-orange-500" }
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }}
                  className="flex items-center gap-5 p-4 rounded-3xl bg-white/40 dark:bg-white/5 border border-white/40 dark:border-white/5 shadow-sm"
                >
                  <div className={`w-12 h-12 rounded-2xl bg-white dark:bg-zinc-800 shadow-md flex items-center justify-center shrink-0 ${item.color}`}>
                    <item.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-0.5">{item.title}</h3>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{item.val}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right: Form Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className={`lg:col-span-3 p-8 md:p-12 ${cardStyle}`}
          >
            <form action={formAction} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider opacity-60 ml-1">First Name</Label>
                  <Input name="firstName" placeholder="John" required disabled={isPending} className="h-14 rounded-2xl bg-gray-50 dark:bg-zinc-950 border-gray-100 dark:border-zinc-800" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider opacity-60 ml-1">Last Name</Label>
                  <Input name="lastName" placeholder="Doe" required disabled={isPending} className="h-14 rounded-2xl bg-gray-50 dark:bg-zinc-950 border-gray-100 dark:border-zinc-800" />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider opacity-60 ml-1">Email Address</Label>
                <Input name="email" type="email" placeholder="john@example.com" required disabled={isPending} className="h-14 rounded-2xl bg-gray-50 dark:bg-zinc-950 border-gray-100 dark:border-zinc-800" />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider opacity-60 ml-1">Message</Label>
                <Textarea
                  name="message"
                  placeholder="How can we help you scale?"
                  className="min-h-[160px] rounded-[2rem] bg-gray-50 dark:bg-zinc-950 border-gray-100 dark:border-zinc-800 p-6 resize-none"
                  required
                  disabled={isPending}
                />
              </div>

              <motion.button
                type="submit"
                disabled={isPending}
                whileHover={{ scale: 1.02, boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)' }}
                whileTap={{ scale: 0.98 }}
                className="w-full h-16 rounded-[2rem] text-white font-black text-lg shadow-xl flex items-center justify-center gap-3 transition-all disabled:opacity-50"
                style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})` }}
              >
                {isPending ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <>
                    Send Message <Send className="w-5 h-5" />
                  </>
                )}
              </motion.button>
            </form>
          </motion.div>

        </div>
      </main>

      <LandingFooter branding={branding} />
    </div>
  );
}