import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Building2, Users, TrendingUp, AlertTriangle, PlusCircle,
  RefreshCw, ArrowUpRight, Activity, DollarSign, Zap, BarChart3,
  CheckCircle2, ChevronRight, Megaphone, CreditCard,
  Server, Mail, Wrench, Play, Timer, Target, Shield,
} from 'lucide-react';

interface AdminStats {
  total_tenants: number;
  active_tenants: number;
  trial_tenants: number;
  suspended_tenants: number;
  cancelled_tenants: number;
  new_this_month: number;
  mrr: number;
  arr: number;
  arpu: number;
  total_revenue: number;
  last_month_revenue: number;
  trials_expiring_7d: number;
  conversion_rate: number;
  monthly_signups: { month: string; count: number }[];
  recent_signups: { id: number; name: string; email: string; status: string; created_at: string }[];
  top_tenants: { tenant_id: number; name: string; email: string; status: string; mrr: number; billing_cycle: string }[];
  plan_distribution: { name: string; label: string; count: number }[];
}

const fmt = (n: number, cur = false) =>
  cur
    ? `€${n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
    : n.toLocaleString('de-DE');

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  trial: 'bg-amber-100 text-amber-700 border-amber-200',
  suspended: 'bg-red-100 text-red-700 border-red-200',
  cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
};

const PLAN_COLORS: Record<string, string> = {
  starter: 'bg-slate-400',
  middle: 'bg-blue-500',
  premium: 'bg-violet-600',
  enterprise: 'bg-amber-500',
};

function GrowthPill({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] text-white/90 backdrop-blur-sm border border-white/20">
      <span className="font-semibold">{value}</span>
      <span className="opacity-70">{label}</span>
    </div>
  );
}

function KpiCard({
  label, value, sub, icon: Icon, grad, href,
}: {
  label: string; value: string | number; sub?: React.ReactNode;
  icon: React.ElementType; grad: string; href?: string;
}) {
  const inner = (
    <Card className="group relative overflow-hidden border-border/50 shadow-sm transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 cursor-default">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${grad} shadow-sm`}>
            <Icon className="h-5 w-5 text-white" />
          </div>
          {href && <ArrowUpRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-primary transition-colors" />}
        </div>
        <div className="mt-4">
          <p className="text-2xl font-bold tracking-tight">{value}</p>
          <p className="text-sm text-muted-foreground mt-0.5">{label}</p>
          {sub && <div className="mt-1.5 text-xs text-muted-foreground">{sub}</div>}
        </div>
        <div className={`absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r ${grad} opacity-70 rounded-b-xl`} />
      </CardContent>
    </Card>
  );
  return href ? <Link to={href}>{inner}</Link> : inner;
}

const CustomBar = (props: Record<string, unknown>) => {
  const { x, y, width, height } = props as { x: number; y: number; width: number; height: number };
  return (
    <g>
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.7} />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={width} height={height} fill="url(#barGrad)" rx={4} ry={4} />
    </g>
  );
};

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) => {
  if (active && payload?.length) {
    return (
      <div className="rounded-xl border bg-background/95 px-3 py-2 shadow-xl backdrop-blur-sm text-sm">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-indigo-500 font-medium">{payload[0].value} Registrierungen</p>
      </div>
    );
  }
  return null;
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get('/super-admin/stats')
      .then((r) => setStats(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-12">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm">Lade Dashboard...</p>
        </div>
      </div>
    );
  }
  if (!stats) return null;

  const hasAlerts = stats.trials_expiring_7d > 0 || stats.suspended_tenants > 0;

  return (
    <div className="p-6 space-y-6">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 p-7 text-white shadow-xl">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="absolute -bottom-12 right-40 h-40 w-40 rounded-full bg-violet-500/10 blur-2xl" />
        <div className="absolute left-1/3 top-0 h-32 w-32 rounded-full bg-blue-500/5 blur-2xl" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="flex h-2 w-2 rounded-full bg-emerald-400 shadow-lg shadow-emerald-400/50 animate-pulse" />
                <span className="text-xs text-white/60 font-medium">Platform Online</span>
                <span className="text-white/30 text-xs">·</span>
                <span className="text-xs text-white/50">
                  {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
              </div>
              <h1 className="text-3xl font-black tracking-tight">Super Admin Control Center</h1>
              <p className="mt-1 text-sm text-white/60">Platform overview · Tenants, Revenue &amp; Growth</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <GrowthPill value={fmt(stats.total_tenants)} label="Workshops" />
                <GrowthPill value={fmt(stats.mrr, true)} label="MRR" />
                <GrowthPill value={`${stats.conversion_rate}%`} label="Conversion" />
                <GrowthPill value={`+${stats.new_this_month}`} label="Diesen Monat" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={load}
                className="gap-1.5 border border-white/20 text-white hover:bg-white/10 hover:text-white">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
              <Button size="sm" className="gap-1.5 bg-indigo-500 hover:bg-indigo-400 text-white border-0" asChild>
                <Link to="/admin/tenants"><PlusCircle className="h-3.5 w-3.5" /> Neuer Workshop</Link>
              </Button>
              <Button size="sm" className="gap-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/20" asChild>
                <Link to="/admin/announcements"><Megaphone className="h-3.5 w-3.5" /> Ankündigung</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Alerts ───────────────────────────────────────────────────── */}
      {hasAlerts && (
        <div className="flex flex-wrap gap-3">
          {stats.trials_expiring_7d > 0 && (
            <Link to="/admin/tenants?status=trial"
              className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 hover:bg-amber-100 transition-colors">
              <Timer className="h-4 w-4 text-amber-500 shrink-0" />
              <span><strong>{stats.trials_expiring_7d}</strong> Trial{stats.trials_expiring_7d > 1 ? 's' : ''} läuft in 7 Tagen ab</span>
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Link>
          )}
          {stats.suspended_tenants > 0 && (
            <Link to="/admin/tenants?status=suspended"
              className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 hover:bg-red-100 transition-colors">
              <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
              <span><strong>{stats.suspended_tenants}</strong> Accounts gesperrt</span>
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Link>
          )}
        </div>
      )}

      {/* ── KPI Cards ────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Workshops" value={fmt(stats.total_tenants)}
          sub={`+${stats.new_this_month} diesen Monat`}
          icon={Building2} grad="from-blue-500 to-blue-600" href="/admin/tenants" />
        <KpiCard label="Aktive Tenants" value={fmt(stats.active_tenants)}
          sub={`Trial: ${stats.trial_tenants}`}
          icon={CheckCircle2} grad="from-emerald-500 to-emerald-600" href="/admin/tenants?status=active" />
        <KpiCard label="MRR" value={fmt(stats.mrr, true)}
          sub="Monthly Recurring Revenue"
          icon={TrendingUp} grad="from-violet-500 to-violet-600" href="/admin/revenue" />
        <KpiCard label="ARR" value={fmt(stats.arr, true)}
          sub="Annual Recurring Revenue"
          icon={BarChart3} grad="from-indigo-500 to-indigo-600" href="/admin/revenue" />
        <KpiCard label="Gesamtumsatz" value={fmt(stats.total_revenue, true)}
          sub="Alle bezahlten Rechnungen"
          icon={DollarSign} grad="from-teal-500 to-teal-600" href="/admin/revenue" />
        <KpiCard label="ARPU" value={fmt(stats.arpu, true)}
          sub="Ø Revenue per User/Monat"
          icon={Target} grad="from-rose-500 to-rose-600" />
        <KpiCard label="Letzter Monat" value={fmt(stats.last_month_revenue, true)}
          sub="Abgerechnete Einnahmen"
          icon={CreditCard} grad="from-amber-500 to-amber-600" href="/admin/revenue" />
        <KpiCard label="Conversion Rate" value={`${stats.conversion_rate}%`}
          sub="Trial → Paid"
          icon={Zap} grad="from-sky-500 to-sky-600" />
      </div>

      {/* ── Charts + Top Tenants ─────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3 border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Neue Workshops</CardTitle>
              <Badge variant="secondary" className="text-xs font-normal">Letzte 6 Monate</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.monthly_signups} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--accent))', radius: 4 }} />
                <Bar dataKey="count" shape={<CustomBar />} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Top Workshops</CardTitle>
              <Badge variant="secondary" className="text-xs font-normal">nach MRR</Badge>
            </div>
          </CardHeader>
          <CardContent className="px-4">
            {stats.top_tenants.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8">Keine Daten</p>
            ) : (
              <div className="space-y-3">
                {stats.top_tenants.map((t, i) => (
                  <Link key={t.tenant_id} to={`/admin/tenants/${t.tenant_id}`} className="flex items-center gap-3 group">
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold
                      ${i === 0 ? 'bg-amber-400 text-white' : i === 1 ? 'bg-slate-400 text-white' : i === 2 ? 'bg-orange-400 text-white' : 'bg-muted text-muted-foreground'}`}>
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium group-hover:text-primary transition-colors">{t.name}</p>
                      <p className="text-xs text-muted-foreground">{t.billing_cycle === 'yearly' ? 'Jährlich' : 'Monatlich'}</p>
                    </div>
                    <span className="text-sm font-bold text-emerald-600 shrink-0">€{t.mrr}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Plan Distribution + Recent Signups ───────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">Plan-Verteilung</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.plan_distribution.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Keine Abonnements</p>
            ) : (() => {
              const total = stats.plan_distribution.reduce((s, p) => s + p.count, 0);
              return stats.plan_distribution.map((p) => {
                const pct = total > 0 ? Math.round((p.count / total) * 100) : 0;
                const color = PLAN_COLORS[p.name] ?? 'bg-primary';
                return (
                  <div key={p.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{p.label}</span>
                      <span className="text-muted-foreground">{p.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              });
            })()}
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Neue Registrierungen</CardTitle>
              <Link to="/admin/tenants" className="text-xs text-primary hover:underline">Alle anzeigen</Link>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            {stats.recent_signups.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Keine neuen Tenants</p>
            ) : stats.recent_signups.map((t) => (
              <Link key={t.id} to={`/admin/tenants/${t.id}`}
                className="flex items-center gap-3 py-2.5 group -mx-1 px-1 rounded-lg hover:bg-accent/50 transition-colors">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
                  {t.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium group-hover:text-primary transition-colors">{t.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{t.email}</p>
                </div>
                <div className="shrink-0 text-right">
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${STATUS_COLORS[t.status] ?? ''}`}>
                    {t.status}
                  </Badge>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {new Date(t.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: 'short' })}
                  </p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* ── Quick Actions ─────────────────────────────────────────────── */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Schnellzugriff</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {([
            { label: 'Workshops',      sub: 'Verwalten',  icon: Building2, href: '/admin/tenants' },
            { label: 'SaaS Pläne',     sub: 'Bearbeiten', icon: CreditCard, href: '/admin/plans' },
            { label: 'Revenue',        sub: 'Umsatz',     icon: TrendingUp, href: '/admin/revenue' },
            { label: 'Analytics',      sub: 'Charts',     icon: BarChart3,  href: '/admin/analytics' },
            { label: 'Abonnements',    sub: 'Verwalten',  icon: Play,       href: '/admin/subscriptions' },
            { label: 'Ankündigungen',  sub: 'Senden',     icon: Megaphone,  href: '/admin/announcements' },
            { label: 'Nachrichten',    sub: 'Posteingang', icon: Mail,       href: '/admin/messages' },
            { label: 'Benutzer',       sub: 'Plattform',  icon: Users,      href: '/admin/users' },
            { label: 'Aktivitätslog',  sub: 'Protokoll',  icon: Activity,   href: '/admin/activity-logs' },
            { label: 'System',         sub: 'Übersicht',  icon: Server,     href: '/admin/system' },
            { label: 'Operations',     sub: 'Backup/RBAC',icon: Wrench,     href: '/admin/operations' },
            { label: 'Sicherheit',     sub: 'Schutz',     icon: Shield,     href: '/admin/operations' },
          ] as const).map((item) => (
            <Link key={`${item.href}${item.label}`} to={item.href}>
              <Card className="border border-amber-100 bg-amber-50 text-amber-700 transition-all duration-150 hover:bg-amber-100 hover:shadow-md hover:-translate-y-0.5 cursor-pointer">
                <CardContent className="p-3 flex flex-col items-start gap-2">
                  <item.icon className="h-5 w-5" />
                  <div>
                    <p className="text-sm font-semibold leading-tight">{item.label}</p>
                    <p className="text-[11px] opacity-60">{item.sub}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
