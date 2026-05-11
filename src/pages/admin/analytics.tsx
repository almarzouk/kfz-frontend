import { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  BarChart3, TrendingUp, RefreshCw, Users, DollarSign, Target, Zap,
} from 'lucide-react';

interface RevenueData {
  month: string;
  revenue: number;
  invoices: number;
}

interface Stats {
  mrr: number;
  arr: number;
  arpu: number;
  total_revenue: number;
  conversion_rate: number;
  active_tenants: number;
  trial_tenants: number;
  total_tenants: number;
  monthly_signups: { month: string; count: number }[];
  plan_distribution: { name: string; label: string; count: number }[];
}

const PLAN_PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

const CustomTooltip = ({ active, payload, label, prefix = '' }: {
  active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; prefix?: string;
}) => {
  if (active && payload?.length) {
    return (
      <div className="rounded-xl border bg-background/95 px-3 py-2 shadow-xl backdrop-blur-sm text-sm min-w-[140px]">
        <p className="font-semibold text-foreground mb-1">{label}</p>
        {payload.map((p) => (
          <div key={p.name} className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            <span className="text-muted-foreground text-xs">{p.name}:</span>
            <span className="font-medium text-xs">{prefix}{p.value.toLocaleString('de-DE')}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const fmt = (n: number, cur = false) =>
  cur
    ? `€${n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
    : n.toLocaleString('de-DE');

export default function AdminAnalyticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [revenue, setRevenue] = useState<RevenueData[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [statsRes, revRes] = await Promise.all([
        api.get('/super-admin/stats'),
        api.get('/super-admin/revenue'),
      ]);
      setStats(statsRes.data);
      // Build revenue chart data from monthly_revenue array
      const monthly: RevenueData[] = (revRes.data.monthly_revenue ?? []).map((m: { month: string; revenue: number; invoices: number }) => ({
        month: new Date(m.month + '-01').toLocaleDateString('de-DE', { month: 'short', year: '2-digit' }),
        revenue: m.revenue,
        invoices: m.invoices,
      }));
      setRevenue(monthly);
    } catch { /* empty */ }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-12">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm">Lade Analytics...</p>
        </div>
      </div>
    );
  }
  if (!stats) return null;

  const tenantPieData = [
    { name: 'Aktiv', value: stats.active_tenants },
    { name: 'Trial', value: stats.trial_tenants },
    { name: 'Sonstige', value: Math.max(0, stats.total_tenants - stats.active_tenants - stats.trial_tenants) },
  ].filter(d => d.value > 0);
  const TENANT_PIE_COLORS = ['#10b981', '#f59e0b', '#94a3b8'];

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="absolute -bottom-8 left-1/4 h-32 w-32 rounded-full bg-white/5 blur-xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="h-5 w-5 text-white/80" />
              <span className="text-sm font-medium text-white/80">Platform Analytics</span>
            </div>
            <h1 className="text-2xl font-black">Analytics &amp; Metriken</h1>
            <p className="mt-1 text-sm text-white/60">Revenue-Trends, Wachstum und Plan-Verteilung</p>
          </div>
          <Button size="sm" variant="ghost" onClick={load}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'MRR',           value: fmt(stats.mrr, true),          icon: TrendingUp,  color: 'text-violet-600 bg-violet-50' },
          { label: 'ARR',           value: fmt(stats.arr, true),          icon: BarChart3,   color: 'text-indigo-600 bg-indigo-50' },
          { label: 'ARPU',          value: fmt(stats.arpu, true),         icon: Target,      color: 'text-rose-600 bg-rose-50' },
          { label: 'Gesamtumsatz',  value: fmt(stats.total_revenue, true),icon: DollarSign,  color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Conversion',    value: `${stats.conversion_rate}%`,   icon: Zap,         color: 'text-sky-600 bg-sky-50' },
          { label: 'Aktive Kunden', value: fmt(stats.active_tenants),     icon: Users,       color: 'text-teal-600 bg-teal-50' },
        ].map((k) => (
          <Card key={k.label} className="border-border/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${k.color}`}>
                <k.icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-lg font-bold leading-tight">{k.value}</p>
                <p className="text-[11px] text-muted-foreground">{k.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Revenue Chart */}
      {revenue.length > 0 && (
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Monatlicher Umsatz</CardTitle>
              <Badge variant="secondary" className="text-xs font-normal">Letzte {revenue.length} Monate</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={revenue} margin={{ top: 8, right: 8, bottom: 4, left: -10 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => `€${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<CustomTooltip prefix="€" />} />
                <Area dataKey="revenue" name="Umsatz (€)" stroke="#6366f1" strokeWidth={2.5}
                  fill="url(#revGrad)" dot={{ r: 3, fill: '#6366f1' }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Signups + Plan Distribution */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Monthly Signups */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Workshop-Wachstum</CardTitle>
              <Badge variant="secondary" className="text-xs font-normal">Neue Registrierungen</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats.monthly_signups} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" name="Registrierungen" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Plan Distribution Pie */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Plan-Verteilung</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            {stats.plan_distribution.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center w-full py-8">Keine Abonnements</p>
            ) : (
              <>
                <ResponsiveContainer width="50%" height={180}>
                  <PieChart>
                    <Pie data={stats.plan_distribution} dataKey="count" nameKey="label"
                      cx="50%" cy="50%" outerRadius={75} innerRadius={40}
                      paddingAngle={3} stroke="none">
                      {stats.plan_distribution.map((_, i) => (
                        <Cell key={i} fill={PLAN_PIE_COLORS[i % PLAN_PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2">
                  {stats.plan_distribution.map((p, i) => (
                    <div key={p.name} className="flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full shrink-0"
                        style={{ background: PLAN_PIE_COLORS[i % PLAN_PIE_COLORS.length] }} />
                      <span className="text-sm">{p.label}</span>
                      <Badge variant="secondary" className="text-xs ml-auto">{p.count}</Badge>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tenant Status Pie + Revenue vs Invoices */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Tenant Status */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Tenant-Status</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <ResponsiveContainer width="45%" height={160}>
              <PieChart>
                <Pie data={tenantPieData} dataKey="value" nameKey="name"
                  cx="50%" cy="50%" outerRadius={70} innerRadius={35}
                  paddingAngle={3} stroke="none">
                  {tenantPieData.map((_, i) => (
                    <Cell key={i} fill={TENANT_PIE_COLORS[i % TENANT_PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2.5">
              {tenantPieData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full shrink-0"
                    style={{ background: TENANT_PIE_COLORS[i % TENANT_PIE_COLORS.length] }} />
                  <span className="text-sm">{d.name}</span>
                  <span className="ml-auto text-sm font-bold">{d.value}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 border-t pt-2">
                <span className="text-xs text-muted-foreground">Gesamt</span>
                <span className="ml-auto text-sm font-bold">{stats.total_tenants}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Revenue vs Invoice count */}
        {revenue.length > 0 && (
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Rechnungen vs. Umsatz</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={revenue.slice(-6)} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" dataKey="revenue" name="Umsatz (€)" stroke="#6366f1" strokeWidth={2} dot={{ r: 2 }} />
                  <Line yAxisId="right" dataKey="invoices" name="Rechnungen" stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="4 2" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
