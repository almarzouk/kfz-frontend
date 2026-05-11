import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  ClipboardList, CalendarDays, Users, Euro, AlertTriangle, Package,
  TrendingUp, ArrowUpRight, Car, Plus, RefreshCw,
  TrendingDown, CheckCircle2, ArrowRight, Banknote,
} from 'lucide-react';
import api from '@/lib/api';
import type { Order, Customer, Part } from '@/types';
import { useAuthStore } from '@/stores/auth-store';

/* ─── Types ─────────────────────────────────────────────── */
interface Stats {
  offene_auftraege: number;
  heutige_termine: number;
  kunden_gesamt: number;
  umsatz_monat: number;
  umsatz_heute: number;
  umsatz_gestern: number;
  umsatz_woche: number;
  umsatz_vorige_woche: number;
  offene_rechnungen_betrag: number;
  ueberfaellige_rechnungen: number;
  niedrige_lagerbestaende: number;
  neue_auftraege_heute: number;
  auftraege_in_bearbeitung: number;
  termine_heute_liste: { id: number; title: string; type: string; status: string; time: string; customer: string }[];
  ueberfaellig_liste: { id: number; invoice_number: string; customer: string; offen: number; due_date: string; tage_ueberfaellig: number }[];
}

interface WeekDay { tag: string; umsatz: number; auftraege: number }
interface MonthData { monat: string; umsatz: number; vorjahr: number; anzahl: number }

/* ─── Helpers ────────────────────────────────────────────── */
const fmt = (n: number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const fmtFull = (n: number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n);

function Delta({ current, prev, suffix = '' }: { current: number; prev: number; suffix?: string }) {
  if (prev === 0 && current === 0) return <span className="text-xs text-muted-foreground">–</span>;
  const pct = prev === 0 ? 100 : Math.round(((current - prev) / prev) * 100);
  const up = current >= prev;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${up ? 'text-emerald-600' : 'text-red-500'}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? '+' : ''}{pct}%{suffix}
    </span>
  );
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  neu:               { label: 'Neu',           color: 'bg-slate-100 text-slate-700' },
  angenommen:        { label: 'Angenommen',     color: 'bg-blue-100 text-blue-700' },
  in_bearbeitung:    { label: 'In Bearbeitung', color: 'bg-orange-100 text-orange-700' },
  wartend_auf_teile: { label: 'Wartend',        color: 'bg-amber-100 text-amber-700' },
  fertig:            { label: 'Fertig',         color: 'bg-emerald-100 text-emerald-700' },
  abholbereit:       { label: 'Abholbereit',    color: 'bg-teal-100 text-teal-700' },
  abgeholt:          { label: 'Abgeholt',       color: 'bg-slate-100 text-slate-600' },
  storniert:         { label: 'Storniert',      color: 'bg-red-100 text-red-700' },
};

const APPT_TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev: 'TÜV',
  beratung: 'Beratung', reifenwechsel: 'Reifenwechsel', sonstiges: 'Sonstiges',
};

const PRIORITY_COLORS: Record<string, string> = {
  niedrig: 'bg-slate-100 text-slate-600',
  normal:  'bg-blue-100 text-blue-700',
  hoch:    'bg-orange-100 text-orange-700',
  dringend:'bg-red-100 text-red-700',
};

/* ─── Custom Tooltip ──────────────────────────────────────── */
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-background shadow-lg px-3 py-2 text-xs">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name === 'umsatz' || p.name === 'vorjahr' ? fmt(p.value) : p.value + ' Auftr.'}
        </p>
      ))}
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────── */
export default function DashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats]         = useState<Stats | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [recentCustomers, setRecentCustomers] = useState<Customer[]>([]);
  const [lowStockParts, setLowStockParts] = useState<Part[]>([]);
  const [weeklyData, setWeeklyData]   = useState<WeekDay[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthData[]>([]);
  const [chartYear, setChartYear]     = useState(new Date().getFullYear());
  const [loading, setLoading]         = useState(true);
  const [activeChart, setActiveChart] = useState<'weekly' | 'monthly'>('monthly');

  const fetchAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get('/dashboard/stats'),
      api.get('/dashboard/recent-orders'),
      api.get('/dashboard/recent-customers'),
      api.get('/parts', { params: { low_stock: true, per_page: 6 } }),
      api.get('/dashboard/charts/weekly'),
      api.get('/dashboard/charts/revenue', { params: { year: chartYear } }),
    ])
      .then(([s, o, c, p, w, m]) => {
        setStats(s.data.stats);
        setRecentOrders(o.data.data ?? []);
        setRecentCustomers(c.data.data ?? []);
        setLowStockParts(p.data.data ?? []);
        setWeeklyData(w.data.data ?? []);
        setMonthlyData(m.data.data ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [chartYear]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Dashboard wird geladen...</p>
        </div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Umsatz heute',
      value: fmt(stats?.umsatz_heute ?? 0),
      sub: <Delta current={stats?.umsatz_heute ?? 0} prev={stats?.umsatz_gestern ?? 0} suffix=" vs. gestern" />,
      icon: Euro, grad: 'from-teal-500 to-teal-600', link: '/rechnungen',
    },
    {
      label: 'Umsatz diese Woche',
      value: fmt(stats?.umsatz_woche ?? 0),
      sub: <Delta current={stats?.umsatz_woche ?? 0} prev={stats?.umsatz_vorige_woche ?? 0} suffix=" vs. Vorwoche" />,
      icon: TrendingUp, grad: 'from-blue-500 to-blue-600',
    },
    {
      label: 'Umsatz Monat',
      value: fmt(stats?.umsatz_monat ?? 0),
      sub: <span className="text-xs text-muted-foreground">{new Date().toLocaleString('de-DE', { month: 'long' })}</span>,
      icon: Banknote, grad: 'from-violet-500 to-violet-600',
    },
    {
      label: 'Offene Aufträge',
      value: stats?.offene_auftraege ?? 0,
      sub: <span className="text-xs text-orange-600 font-medium">{stats?.auftraege_in_bearbeitung ?? 0} in Bearbeitung</span>,
      icon: ClipboardList, grad: 'from-orange-500 to-orange-600', link: '/auftraege',
    },
    {
      label: 'Heutige Termine',
      value: stats?.heutige_termine ?? 0,
      sub: <span className="text-xs text-muted-foreground">Heute geplant</span>,
      icon: CalendarDays, grad: 'from-emerald-500 to-emerald-600', link: '/termine',
    },
    {
      label: 'Kunden gesamt',
      value: stats?.kunden_gesamt ?? 0,
      sub: <span className="text-xs text-muted-foreground">+{stats?.neue_auftraege_heute ?? 0} neue Auftr. heute</span>,
      icon: Users, grad: 'from-indigo-500 to-indigo-600', link: '/kunden',
    },
    {
      label: 'Überfällige Rechnungen',
      value: stats?.ueberfaellige_rechnungen ?? 0,
      sub: <span className="text-xs text-red-500 font-medium">{fmtFull(stats?.offene_rechnungen_betrag ?? 0)} offen</span>,
      icon: AlertTriangle, grad: 'from-red-500 to-red-600', link: '/rechnungen',
    },
    {
      label: 'Niedriger Bestand',
      value: stats?.niedrige_lagerbestaende ?? 0,
      sub: <span className="text-xs text-amber-600 font-medium">Artikel unter Minimum</span>,
      icon: Package, grad: 'from-amber-500 to-amber-600', link: '/ersatzteile',
    },
  ];

  return (
    <div className="space-y-6">

      {/* ── Welcome Banner ──────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/80 p-6 text-primary-foreground shadow-lg">
        <div className="relative z-10 flex items-start justify-between flex-wrap gap-3">
          <div>
            <p className="text-sm font-medium opacity-80">
              {new Date().toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <h1 className="mt-1 text-2xl font-bold">Willkommen zurück, {user?.name?.split(' ')[0]} 👋</h1>
            <p className="mt-1 text-sm opacity-75">Hier ist der aktuelle Stand Ihrer Werkstatt.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={fetchAll} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
            </Button>
            <Button size="sm" className="gap-1.5 bg-white text-primary hover:bg-white/90" asChild>
              <Link to="/auftraege/neu"><Plus className="h-3.5 w-3.5" /> Neuer Auftrag</Link>
            </Button>
          </div>
        </div>
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/5" />
        <div className="absolute -bottom-6 right-20 h-24 w-24 rounded-full bg-white/5" />
      </div>

      {/* ── KPI Cards ────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const inner = (
            <Card className="group relative overflow-hidden border-border/60 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${card.grad} shadow-sm`}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  {card.link && <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />}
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
          return card.link
            ? <Link key={card.label} to={card.link}>{inner}</Link>
            : <div key={card.label}>{inner}</div>;
        })}
      </div>

      {/* ── Revenue Chart ─────────────────────────────────────── */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-3 pb-2">
          <div>
            <CardTitle className="text-base font-semibold">Umsatzentwicklung</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Monatlich mit Vorjahresvergleich</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border overflow-hidden text-xs">
              <button
                className={`px-3 py-1.5 transition-colors ${activeChart === 'weekly' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                onClick={() => setActiveChart('weekly')}
              >7 Tage</button>
              <button
                className={`px-3 py-1.5 transition-colors ${activeChart === 'monthly' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                onClick={() => setActiveChart('monthly')}
              >12 Monate</button>
            </div>
            {activeChart === 'monthly' && (
              <select
                value={chartYear}
                onChange={e => setChartYear(Number(e.target.value))}
                className="text-xs border rounded-lg px-2 py-1.5 bg-background"
              >
                {[0, 1, 2].map(i => {
                  const y = new Date().getFullYear() - i;
                  return <option key={y} value={y}>{y}</option>;
                })}
              </select>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-2">
          <ResponsiveContainer width="100%" height={260}>
            {activeChart === 'monthly' ? (
              <AreaChart data={monthlyData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradUmsatz" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradVorjahr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="monat" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={v => `${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="vorjahr" name="Vorjahr" stroke="#94a3b8" fill="url(#gradVorjahr)" strokeDasharray="4 2" strokeWidth={1.5} dot={false} />
                <Area type="monotone" dataKey="umsatz" name="umsatz" stroke="hsl(var(--primary))" fill="url(#gradUmsatz)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </AreaChart>
            ) : (
              <BarChart data={weeklyData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="tag" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tickFormatter={v => `${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="umsatz" name="umsatz" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="auftraege" name="auftraege" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* ── Middle Row: Termine heute + Überfällige Rechnungen ── */}
      <div className="grid gap-6 lg:grid-cols-2">

        {/* Termine heute */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-100 p-1.5">
                <CalendarDays className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Termine heute</CardTitle>
                <p className="text-xs text-muted-foreground">{stats?.heutige_termine ?? 0} Termine geplant</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild className="h-8 text-xs">
              <Link to="/termine">Alle <ArrowRight className="h-3 w-3 ml-1" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {(stats?.termine_heute_liste?.length ?? 0) === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-20" />
                Keine Termine für heute
              </div>
            ) : (
              <div className="divide-y">
                {stats!.termine_heute_liste.map(t => (
                  <Link key={t.id} to={`/termine/${t.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">
                      {t.time}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{t.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{t.customer}</p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{APPT_TYPE_LABELS[t.type] ?? t.type}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Überfällige Rechnungen */}
        <Card className="shadow-sm border-red-100 dark:border-red-900/30">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-red-100 p-1.5">
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Überfällige Rechnungen</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {stats?.ueberfaellige_rechnungen ?? 0} offen · {fmtFull(stats?.offene_rechnungen_betrag ?? 0)} gesamt
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild className="h-8 text-xs">
              <Link to="/rechnungen">Alle <ArrowRight className="h-3 w-3 ml-1" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {(stats?.ueberfaellig_liste?.length ?? 0) === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-20" />
                Keine überfälligen Rechnungen
              </div>
            ) : (
              <div className="divide-y">
                {stats!.ueberfaellig_liste.map(inv => (
                  <Link key={inv.id} to={`/rechnungen/${inv.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono font-semibold">{inv.invoice_number}</span>
                        <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full font-medium">
                          +{inv.tage_ueberfaellig}T
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{inv.customer}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-red-600">{fmtFull(inv.offen)}</p>
                      <p className="text-[10px] text-muted-foreground">offen</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Bottom Row: Letzte Aufträge + Neue Kunden ─────────── */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div>
              <CardTitle className="text-base font-semibold">Letzte Aufträge</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Die neuesten 5 Aufträge</p>
            </div>
            <Button variant="outline" size="sm" asChild className="h-8 text-xs">
              <Link to="/auftraege">Alle anzeigen</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="text-xs">Auftrag</TableHead>
                  <TableHead className="text-xs">Kunde</TableHead>
                  <TableHead className="text-xs">Fahrzeug</TableHead>
                  <TableHead className="text-xs">Priorität</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                    Noch keine Aufträge.
                  </TableCell></TableRow>
                ) : recentOrders.map(order => (
                  <TableRow key={order.id} className="hover:bg-muted/20">
                    <TableCell>
                      <Link to={`/auftraege/${order.id}`} className="font-semibold text-sm hover:underline text-primary">
                        {order.order_number}
                      </Link>
                      <p className="text-[11px] text-muted-foreground truncate max-w-[130px]">{order.title}</p>
                    </TableCell>
                    <TableCell className="text-sm">{order.customer?.first_name} {order.customer?.last_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Car className="h-3.5 w-3.5 text-muted-foreground" />
                        {order.vehicle?.license_plate ?? '–'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[order.priority] ?? ''}`}>
                        {order.priority}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_MAP[order.status]?.color ?? ''}`}>
                        {STATUS_MAP[order.status]?.label ?? order.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <div>
              <CardTitle className="text-base font-semibold">Neue Kunden</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Zuletzt hinzugefügt</p>
            </div>
            <Button variant="outline" size="sm" asChild className="h-8 text-xs">
              <Link to="/kunden">Alle anzeigen</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentCustomers.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Noch keine Kunden.</p>
              ) : recentCustomers.map(customer => (
                <Link key={customer.id} to={`/kunden/${customer.id}`}
                  className="flex items-center gap-3 rounded-xl border bg-background p-3 hover:bg-accent hover:shadow-sm transition-all">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                    {customer.first_name?.charAt(0)}{customer.last_name?.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{customer.first_name} {customer.last_name}</p>
                    <p className="text-[11px] text-muted-foreground">{customer.customer_number}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold">{(customer as any).vehicles_count ?? 0}</p>
                    <p className="text-[10px] text-muted-foreground">Fzg.</p>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Low Stock Alert ──────────────────────────────────── */}
      {lowStockParts.length > 0 && (
        <Card className="shadow-sm ring-1 ring-amber-200 bg-amber-50/50 dark:ring-amber-800/40 dark:bg-amber-950/20">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                <Package className="h-4 w-4 text-amber-600" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold text-amber-800 dark:text-amber-300">
                  Niedriger Bestand ({lowStockParts.length})
                </CardTitle>
                <p className="text-xs text-amber-700/70">Ersatzteile unter Mindestbestand</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild className="h-8 text-xs border-amber-300 text-amber-700 hover:bg-amber-100">
              <Link to="/ersatzteile">Alle anzeigen</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {lowStockParts.map(part => (
                <Link key={part.id} to={`/ersatzteile/${part.id}`}
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-white px-3.5 py-2.5 hover:shadow-sm transition-all dark:border-amber-800/40 dark:bg-amber-950/30">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{part.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{part.article_number}</p>
                  </div>
                  <div className="ml-3 shrink-0 text-right">
                    <p className="text-sm font-bold text-red-600">{part.stock_quantity}</p>
                    <p className="text-[10px] text-muted-foreground">Min: {part.min_stock_quantity ?? 0}</p>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
