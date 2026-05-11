import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  TrendingUp, Euro, AlertTriangle, BarChart3, Banknote,
  CalendarClock, Users, RefreshCw, TrendingDown, ArrowUpRight,
} from 'lucide-react';

interface MonthRevenue { month: string; revenue: number }
interface PlanRevenue  { label: string; count: number; mrr: number }
interface ExpiringSub  {
  id: number;
  tenant: { name: string };
  saas_plan: { label: string };
  billing_cycle: string;
  ends_at: string;
  status: string;
}
interface RevenueData {
  monthly_revenue: MonthRevenue[];
  per_plan: PlanRevenue[];
  expiring_soon: ExpiringSub[];
  summary?: {
    current_mrr: number;
    arr: number;
    active_subscriptions: number;
    trial_subscriptions: number;
  };
}

function fmtEur(val: number) {
  return val.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

function daysUntil(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function Delta({ current, prev }: { current: number; prev: number }) {
  if (current === 0 && prev === 0) return <span className="text-xs text-muted-foreground">-</span>;
  const pct = prev === 0 ? 100 : ((current - prev) / prev) * 100;
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${up ? 'text-emerald-600' : 'text-red-500'}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? '+' : ''}{pct.toFixed(1)}%
    </span>
  );
}

export default function AdminRevenuePage() {
  const [data, setData]     = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get('/super-admin/revenue')
      .then((r) => setData(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <div className="p-8 text-center text-muted-foreground">Laden...</div>;
  if (!data)   return null;

  const maxRevenue = Math.max(...data.monthly_revenue.map((m) => m.revenue), 1);
  const totalMrr   = data.summary?.current_mrr ?? data.per_plan.reduce((s, p) => s + p.mrr, 0);
  const totalArr   = data.summary?.arr ?? totalMrr * 12;
  const totalSubs  = data.summary?.active_subscriptions ?? data.per_plan.reduce((s, p) => s + p.count, 0);
  const trialSubs  = data.summary?.trial_subscriptions ?? 0;
  const lastMonth  = data.monthly_revenue[data.monthly_revenue.length - 1]?.revenue ?? 0;
  const prevMonth  = data.monthly_revenue[data.monthly_revenue.length - 2]?.revenue ?? 0;
  const thisYearRevenue = data.monthly_revenue.reduce((s, m) => s + m.revenue, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/80 p-6 text-primary-foreground shadow-lg">
        <div className="relative z-10 flex items-start justify-between flex-wrap gap-3">
          <div>
            <p className="text-sm font-medium opacity-80">
              {new Date().toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <h1 className="mt-1 text-2xl font-bold">Umsatz-Übersicht</h1>
            <p className="mt-1 text-sm opacity-75">Plattformweite Einnahmen und Abonnementstatus.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={load} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/5" />
        <div className="absolute -bottom-6 right-20 h-24 w-24 rounded-full bg-white/5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'MRR',
            value: fmtEur(totalMrr),
            sub: <span className="text-xs text-muted-foreground">ARR: {fmtEur(totalArr)}</span>,
            icon: Banknote,
            grad: 'from-teal-500 to-teal-600',
          },
          {
            label: 'Umsatz letzter Monat',
            value: fmtEur(lastMonth),
            sub: <Delta current={lastMonth} prev={prevMonth} />,
            icon: TrendingUp,
            grad: 'from-blue-500 to-blue-600',
          },
          {
            label: 'Aktive Abos',
            value: totalSubs,
            sub: <span className="text-xs text-muted-foreground">Trial: {trialSubs}</span>,
            icon: Users,
            grad: 'from-indigo-500 to-indigo-600',
          },
          {
            label: 'Ablauf <= 30 Tage',
            value: data.expiring_soon.length,
            sub: <span className="text-xs text-muted-foreground">über alle Tenants</span>,
            icon: CalendarClock,
            grad: 'from-amber-500 to-amber-600',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="group relative overflow-hidden border-border/60 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${card.grad} shadow-sm`}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold tracking-tight">{card.value}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{card.label}</p>
                  <div className="mt-1">{card.sub}</div>
                </div>
                <div className={`absolute bottom-0 left-0 h-0.5 w-full bg-gradient-to-r ${card.grad} opacity-60`} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" /> Monatlicher Umsatz (letzte 12 Monate)
          </CardTitle>
          <p className="text-xs text-muted-foreground">Jahresumsatz: {fmtEur(thisYearRevenue)}</p>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-2 h-48">
            {data.monthly_revenue.map((m) => {
              const heightPct = maxRevenue > 0 ? (m.revenue / maxRevenue) * 100 : 0;
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1 group">
                  <div className="w-full relative flex flex-col justify-end" style={{ height: '160px' }}>
                    <div
                      className="w-full rounded-t bg-primary/80 group-hover:bg-primary transition-colors"
                      style={{ height: `${Math.max(heightPct, 2)}%` }}
                      title={fmtEur(m.revenue)}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground truncate max-w-[40px] text-center leading-tight">
                    {m.month.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2 mt-1">
            {data.monthly_revenue.map((m) => (
              <div key={m.month} className="flex-1 text-center">
                <span className="text-[10px] text-muted-foreground">
                  {m.revenue > 0 ? fmtEur(m.revenue) : '—'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Euro className="h-4 w-4 text-primary" /> Umsatz pro Plan
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.per_plan.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Keine aktiven Abonnements.</p>
            ) : (
              <div className="space-y-3">
                {data.per_plan.map((p) => (
                  <div key={p.label} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <p className="font-medium text-sm capitalize">{p.label}</p>
                      <p className="text-xs text-muted-foreground">{p.count} Abonnements</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm">{fmtEur(p.mrr)}</p>
                      <p className="text-xs text-muted-foreground">/ Monat</p>
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 font-bold text-sm">
                  <span>Gesamt MRR</span>
                  <span>{fmtEur(totalMrr)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Bald ablaufende Abos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.expiring_soon.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Keine Abos laufen bald ab.</p>
            ) : (
              <div className="space-y-2">
                {data.expiring_soon.map((sub) => {
                  const days = daysUntil(sub.ends_at);
                  return (
                    <div key={sub.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div>
                        <p className="font-medium text-sm">{sub.tenant?.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {sub.saas_plan?.label} · {sub.billing_cycle}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge
                          className={`text-xs ${days <= 7 ? 'bg-red-100 text-red-700' : days <= 14 ? 'bg-amber-100 text-amber-700' : 'bg-yellow-100 text-yellow-700'}`}
                          variant="secondary"
                        >
                          {days <= 0 ? 'Abgelaufen' : `in ${days}d`}
                        </Badge>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {new Date(sub.ends_at).toLocaleDateString('de-DE')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
