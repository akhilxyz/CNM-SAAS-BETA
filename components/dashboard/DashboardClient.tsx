'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
    UsersRound,
    Database,
    GitBranch,
    LayoutGrid,
    Activity,
    Zap,
    CalendarDays,
    CreditCard,
    Target,
    Workflow,
    ArrowRight,
    HardDrive,
    Send,
    Sparkles
} from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';

interface DashboardClientProps {
    user: any;
    team: any;
    stats: {
        totalContacts: number;
        totalInstances: number;
        totalDripCampaigns: number;
        totalTemplates: number;
        totalCampaigns: number;
        totalAutomations: number;
        recentActivity: any[];
        totalTeamMembers: number;
    };
    plan: any;
    usage: {
        contactPercentage: number;
        userPercentage: number;
        storageUsed: number;
        storageLimit: number;
        storagePercentage: number;
        tokensUsed: number;
        totalTokens: number;
        tokenPercentage: number;
    };
}

const containerVars = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const itemVars: any = {
    hidden: { opacity: 0, y: 20 },
    show: {
        opacity: 1,
        y: 0,
        transition: {
            type: 'spring',
            stiffness: 260,
            damping: 20
        }
    }
};

export function DashboardClient({ user, team, stats, plan, usage }: DashboardClientProps) {
    return (
        <motion.div
            className="flex flex-col h-full bg-zinc-50 dark:bg-zinc-950 p-4 md:p-8 overflow-y-auto"
            initial="hidden"
            animate="show"
            variants={containerVars}
        >
            <motion.div variants={itemVars} className="flex flex-col gap-0.5 mb-4">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                    Welcome back, {user.name?.split(' ')[0]}
                </h1>
                <p className="text-zinc-500 dark:text-zinc-400 text-xs md:text-sm">
                    Here is what's happening with your business today.
                </p>
            </motion.div>

            {/* Quick Actions / Important Links */}
            <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                <Link href="/whatsapp" className="group relative overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 dark:from-emerald-900/80 dark:to-teal-950/80 text-white rounded-3xl p-5 shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 transition-all flex items-center justify-between border border-white/20 dark:border-emerald-500/20">
                    {/* Animated background element */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-1000" />

                    <div className="flex items-center gap-4 relative z-10">
                        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-xl flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] group-hover:scale-110 transition-transform duration-500">
                            <Target className="w-5 h-5 text-white" strokeWidth={2.5} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black tracking-tight leading-tight">Sales Pipeline & Chats</h3>
                            <p className="text-[11px] text-emerald-50/90 font-bold mt-0.5">Manage leads and WhatsApp conversations</p>
                        </div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center group-hover:bg-white/30 transition-all group-hover:translate-x-1 relative z-10 border border-white/10">
                        <ArrowRight className="w-5 h-5" />
                    </div>
                </Link>

                {plan.isFlowBuilderEnabled && (
                    <Link href="/automation" className="group relative overflow-hidden bg-gradient-to-br from-blue-500 to-indigo-600 dark:from-blue-900/80 dark:to-indigo-950/80 text-white rounded-3xl p-5 shadow-lg shadow-blue-500/10 hover:shadow-blue-500/20 transition-all flex items-center justify-between border border-white/20 dark:border-blue-500/20">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-1000" />

                        <div className="flex items-center gap-4 relative z-10">
                            <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-xl flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] group-hover:scale-110 transition-transform duration-500">
                                <Workflow className="w-5 h-5 text-white" strokeWidth={2.5} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black tracking-tight leading-tight">Automations</h3>
                                <p className="text-[11px] text-blue-50/90 font-bold mt-0.5">Visual flow builder insight</p>
                            </div>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center group-hover:bg-white/30 transition-all group-hover:translate-x-1 relative z-10 border border-white/10">
                            <ArrowRight className="w-5 h-5" />
                        </div>
                    </Link>
                )}
            </motion.div>

            {/* Dynamic Widgets Area */}
            <motion.div variants={itemVars} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6 text-white text-zinc-900 dark:text-white">
                <MetricCard small title="Contacts" value={stats.totalContacts} icon={UsersRound} color="orange" insight="Audience" />
                <MetricCard small title="Instances" value={stats.totalInstances} icon={Database} color="emerald" insight="Live" />
                {plan.isDripCampaignsEnabled && (
                    <MetricCard small title="Drips" value={stats.totalDripCampaigns} icon={GitBranch} color="blue" insight="Active" />
                )}
                {plan.isTemplatesEnabled && (
                    <MetricCard small title="Templates" value={stats.totalTemplates} icon={LayoutGrid} color="purple" insight="Approved" />
                )}
                {plan.isCampaignsEnabled && (
                    <MetricCard small title="Campaigns" value={stats.totalCampaigns} icon={Send} color="pink" insight="Sent" />
                )}
                {plan.isFlowBuilderEnabled && (
                    <MetricCard small title="Nodes" value={stats.totalAutomations} icon={Workflow} color="amber" insight="Active" />
                )}
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 pb-8">
                {/* Plan & Resource Usage Section */}
                <motion.div variants={itemVars} className="lg:col-span-2 bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-sm border border-zinc-100 dark:border-zinc-800/50 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white">
                                <CreditCard className="w-4 h-4" strokeWidth={1.5} />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Resource Usage</h2>
                                <p className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{plan.name} Tier</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
                        <UsageBar label="Contacts" current={stats.totalContacts} limit={plan.maxContacts} percentage={usage.contactPercentage} color="orange" icon={UsersRound} />
                        <UsageBar label="Team Members" current={stats.totalTeamMembers} limit={plan.maxUsers} percentage={usage.userPercentage} color="purple" icon={UsersRound} />
                        <UsageBar label="Storage (MB)" current={usage.storageUsed} limit={usage.storageLimit} percentage={usage.storagePercentage} color="emerald" icon={HardDrive} />
                        {(plan.isAiEnabled || plan.isFlowBuilderEnabled) && (
                            <UsageBar label="User Tokens" current={usage.tokensUsed} limit={usage.totalTokens} percentage={usage.tokenPercentage} color="blue" icon={Sparkles} />
                        )}
                    </div>
                </motion.div>

                {/* Latest Activity Section */}
                <motion.div variants={itemVars} className="bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-sm border border-zinc-100 dark:border-zinc-800/50 flex flex-col h-[380px]">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white">
                            <Activity className="w-4 h-4" strokeWidth={1.5} />
                        </div>
                        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Latest Activity</h2>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-2">
                        {stats.recentActivity.length > 0 ? (
                            stats.recentActivity.map((log) => (
                                <div key={log.id} className="group flex gap-3 p-3 rounded-2xl bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 transition-all border border-transparent">
                                    <div className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-700 flex items-center justify-center flex-shrink-0 text-zinc-400 shadow-sm">
                                        <Zap className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">{log.action}</p>
                                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1" suppressHydrationWarning>
                                            <CalendarDays className="w-2.5 h-2.5" />
                                            {new Date(log.timestamp).toLocaleDateString()} • {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-zinc-100 dark:border-zinc-800 rounded-2xl">
                                <CalendarDays className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mb-2" />
                                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">No activity</p>
                            </div>
                        )}
                    </div>
                </motion.div>
            </div>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #e4e4e7; border-radius: 20px; }
                .dark .custom-scrollbar::-webkit-scrollbar-thumb { background: #3f3f46; }
            `}</style>
        </motion.div>
    );
}

function MetricCard({ title, value, icon: Icon, color, insight, small }: any) {
    const colorClasses: Record<string, string> = {
        orange: "bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400",
        emerald: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400",
        blue: "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400",
        purple: "bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400",
        pink: "bg-pink-50 dark:bg-pink-950/30 text-pink-600 dark:text-pink-400",
        amber: "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400",
    };

    return (
        <motion.div
            whileHover={{ y: -2, scale: 1.01 }}
            className={cn(
                "bg-white dark:bg-zinc-900 rounded-2xl p-4 shadow-sm border border-zinc-100 dark:border-zinc-800/50 flex flex-col justify-between transition-all cursor-default",
                small ? "min-h-[120px]" : "min-h-[150px]"
            )}
        >
            <div className="flex justify-between items-start">
                <div className={cn("rounded-lg flex items-center justify-center shadow-sm",
                    small ? "w-8 h-8" : "w-10 h-10",
                    colorClasses[color]
                )}>
                    <Icon className={small ? "w-4 h-4" : "w-5 h-5"} strokeWidth={small ? 2 : 1.5} />
                </div>
                <span className={cn("font-bold uppercase tracking-widest px-2 py-0.5 rounded-full",
                    small ? "text-[8px]" : "text-[10px]",
                    colorClasses[color]
                )}>
                    {insight}
                </span>
            </div>
            <div className={cn("space-y-0.5", small ? "mt-3" : "mt-4")}>
                <h3 className={cn("font-extrabold text-zinc-900 dark:text-white tracking-tight leading-none",
                    small ? "text-xl" : "text-2xl"
                )}>
                    {value.toLocaleString()}
                </h3>
                <p className={cn("font-bold text-zinc-400 uppercase tracking-wide",
                    small ? "text-[9px]" : "text-[10px]"
                )}>{title}</p>
            </div>
        </motion.div>
    );
}

function UsageBar({ label, current, limit, percentage, color, icon: Icon }: any) {
    const colorClasses: Record<string, string> = {
        orange: "bg-orange-600 dark:bg-orange-500 shadow-[0_0_10px_rgba(234,88,12,0.2)]",
        emerald: "bg-emerald-600 dark:bg-emerald-500 shadow-[0_0_10px_rgba(5,150,105,0.2)]",
        blue: "bg-blue-600 dark:bg-blue-500 shadow-[0_0_10px_rgba(37,99,235,0.2)]",
        purple: "bg-purple-600 dark:bg-purple-500 shadow-[0_0_10px_rgba(147,51,234,0.2)]",
    };

    return (
        <div className="space-y-2.5">
            <div className="flex justify-between items-end">
                <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5 text-zinc-400" /> {label}
                    </span>
                    <span className="text-[9px] uppercase font-bold text-zinc-500 tracking-wider">System</span>
                </div>
                <div className="text-right">
                    <span className="text-base font-extrabold text-zinc-900 dark:text-white">{current.toLocaleString()}</span>
                    <span className="text-[10px] font-bold text-zinc-400 ml-1">/ {limit?.toLocaleString() || '∞'}</span>
                </div>
            </div>
            <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className={cn("h-full rounded-full transition-all", colorClasses[color])}
                />
            </div>
        </div>
    );
}
