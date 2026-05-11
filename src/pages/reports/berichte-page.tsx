import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { TrendingUp, TrendingDown, Euro, ClipboardList, Users, Package, AlertTriangle, Car, FileText, FileSpreadsheet, Loader2, Receipt, Download } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { canViewFinancials } from '@/stores/role-view-store';

// ─── Typen ────────────────────────────────────────────────────────────────────
type Tab = 'umsatz' | 'auftraege' | 'kunden' | 'fahrzeuge' | 'teile' | 'mitarbeiter' | 'steuer';

// ─── Hilfsfunktionen ──────────────────────────────────────────────────────────
const fmt = (v: number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(v);
const fmtNum = (v: number) => new Intl.NumberFormat('de-DE').format(v);

function StatCard({ title, value, sub, icon: Icon, trend, color = 'blue' }: {
  title: string; value: string; sub?: string;
  icon: React.ElementType; trend?: number; color?: string;
}) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600', green: 'bg-green-50 text-green-600',
    orange: 'bg-orange-50 text-orange-600', red: 'bg-red-50 text-red-600',
    purple: 'bg-purple-50 text-purple-600',
  };
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{title}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
            {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
          </div>
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${colors[color]}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        {trend != null && (
          <div className={`mt-3 flex items-center gap-1 text-xs ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
            {trend >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {trend >= 0 ? '+' : ''}{trend.toFixed(1)}% ggü. Vorjahr
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

// ─── Tab-Komponenten ──────────────────────────────────────────────────────────

function UmsatzTab({ year }: { year: number }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/reports/umsatz?year=${year}`).then(r => setData(r.data));
  }, [year]);
  if (!data) return <Skeleton />;

  // trend calculated from summary in main component
  return (
    <div className="space-y-6">
      {/* KPI-Karten */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard title="Jahresumsatz (Brutto)" value={fmt(data.totals?.brutto ?? 0)} icon={Euro} color="blue" />
        <StatCard title="Jahresumsatz (Netto)" value={fmt(data.totals?.netto ?? 0)} icon={TrendingUp} color="green" />
        <StatCard title="Zahlungseingänge" value={fmt(data.totals?.eingegangen ?? 0)} icon={TrendingUp} color="purple" />
        <StatCard
          title="Offene Forderungen"
          value={fmt(data.offene?.offen ?? 0)}
          sub={`${data.offene?.count ?? 0} Rechnungen`}
          icon={AlertTriangle}
          color="orange"
        />
      </div>

      {/* Monatlicher Umsatz Balkendiagramm */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Monatlicher Umsatz {year}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.months} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k€`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: any) => fmt(v)} />
              <Legend />
              <Bar dataKey="brutto" name="Brutto" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="netto" name="Netto" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Zahlungsmethoden */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Zahlungsmethoden</CardTitle>
          </CardHeader>
          <CardContent>
            {data.zahlungsmethods?.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={data.zahlungsmethods}
                    dataKey="total"
                    nameKey="payment_method"
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    label={(props: any) =>
                      `${props.payment_method} ${((props.percent ?? 0) * 100).toFixed(0)}%`
                    }
                  >
                    {data.zahlungsmethods.map((_: any, i: number) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: any) => fmt(v)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">Keine Zahlungsdaten vorhanden</p>
            )}
          </CardContent>
        </Card>

        {/* Monatsübersicht Tabelle */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Monatsübersicht</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[220px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left font-medium">Monat</th>
                    <th className="px-4 py-2 text-right font-medium">Brutto</th>
                    <th className="px-4 py-2 text-right font-medium">Re.</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months?.map((m: any) => (
                    <tr key={m.month} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-1.5 font-medium">{m.month}</td>
                      <td className="px-4 py-1.5 text-right">{m.brutto > 0 ? fmt(m.brutto) : '—'}</td>
                      <td className="px-4 py-1.5 text-right text-muted-foreground">{m.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AuftraegeTab({ year }: { year: number }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/reports/auftraege?year=${year}`).then(r => setData(r.data));
  }, [year]);
  if (!data) return <Skeleton />;

  return (
    <div className="space-y-6">
      {/* KPI */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard title="Aufträge gesamt" value={fmtNum(data.avg_value?.total ?? 0)} icon={ClipboardList} color="blue" />
        <StatCard title="Ø Auftragswert" value={fmt(data.avg_value?.avg ?? 0)} icon={Euro} color="green" />
        <StatCard title="Gesamtvolumen" value={fmt(data.avg_value?.sum ?? 0)} icon={TrendingUp} color="purple" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Status Donut */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Status-Verteilung</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.by_status}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={80}
                  paddingAngle={3}
                  label={(props: any) => `${props.label}: ${props.count}`}
                  labelLine={false}
                >
                  {data.by_status?.map((r: any) => (
                    <Cell key={r.status} fill={r.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Auftragstypen */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Auftragstypen</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.by_type} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="label" type="category" tick={{ fontSize: 11 }} width={90} />
                <Tooltip />
                <Bar dataKey="count" name="Anzahl" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                  {data.by_type?.map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Monatlich */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Auftragsvolumen pro Monat {year}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={data.monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k€`} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="count" name="Aufträge" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="total" name="Umsatz €" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top-Mechaniker */}
      {data.top_mechaniker?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top-Mechaniker nach Aufträgen</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2 text-left font-medium">#</th>
                  <th className="px-4 py-2 text-left font-medium">Mitarbeiter</th>
                  <th className="px-4 py-2 text-right font-medium">Aufträge</th>
                  <th className="px-4 py-2 text-right font-medium">Arbeitslohn</th>
                </tr>
              </thead>
              <tbody>
                {data.top_mechaniker.map((m: any, i: number) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 text-muted-foreground">{i + 1}</td>
                    <td className="px-4 py-2 font-medium">{m.name}</td>
                    <td className="px-4 py-2 text-right">{m.count}</td>
                    <td className="px-4 py-2 text-right">{fmt(m.total ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function KundenTab({ year }: { year: number }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/reports/kunden?year=${year}`).then(r => setData(r.data));
  }, [year]);
  if (!data) return <Skeleton />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Kunden gesamt" value={fmtNum(data.stats?.total ?? 0)} icon={Users} color="blue" />
        <StatCard title="Neukunden dieses Jahr" value={fmtNum(data.stats?.this_year ?? 0)} icon={TrendingUp} color="green" />
        <StatCard title="Neukunden diesen Monat" value={fmtNum(data.stats?.this_month ?? 0)} icon={Users} color="orange" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Neukunden pro Monat */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Neukunden pro Monat {year}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Neukunden" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Kundentypen */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Kundentypen</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.by_type}
                  dataKey="count"
                  nameKey="type"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={(props: any) => `${props.type === 'privat' ? 'Privat' : 'Firma'}: ${props.count}`}
                >
                  {data.by_type?.map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top-Kunden */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top-Kunden nach Umsatz</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left font-medium">#</th>
                <th className="px-4 py-2 text-left font-medium">Kunde</th>
                <th className="px-4 py-2 text-center font-medium">Typ</th>
                <th className="px-4 py-2 text-right font-medium">Rechnungen</th>
                <th className="px-4 py-2 text-right font-medium">Umsatz</th>
              </tr>
            </thead>
            <tbody>
              {data.top?.map((k: any, i: number) => (
                <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-2 text-muted-foreground">{i + 1}</td>
                  <td className="px-4 py-2 font-medium">{k.name}</td>
                  <td className="px-4 py-2 text-center">
                    <Badge variant={k.type === 'geschaeftlich' ? 'default' : 'outline'} className="text-xs">
                      {k.type === 'geschaeftlich' ? 'Firma' : 'Privat'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-right">{k.count}</td>
                  <td className="px-4 py-2 text-right font-semibold">{fmt(k.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function FahrzeugeTab({ year }: { year: number }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/reports/fahrzeuge?year=${year}`).then(r => setData(r.data));
  }, [year]);
  if (!data) return <Skeleton />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Top-Marken Balken */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top-Marken (Auftragsanzahl)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.marken_by_orders?.slice(0, 8)} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="brand" type="category" tick={{ fontSize: 11 }} width={75} />
                <Tooltip formatter={(v: any, name: any) => name === 'total' ? fmt(v) : v} />
                <Bar dataKey="count" name="Aufträge" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                  {data.marken_by_orders?.map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Motortypen Donut */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Motortypen</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={data.by_engine}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {data.by_engine?.map((r: any) => (
                    <Cell key={r.engine} fill={r.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* TÜV-Fälligkeiten */}
      {data.tuev_faellig?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              TÜV-Fälligkeit nächste 3 Monate
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2 text-left font-medium">Fahrzeug</th>
                  <th className="px-4 py-2 text-left font-medium">Kennzeichen</th>
                  <th className="px-4 py-2 text-left font-medium">TÜV-Datum</th>
                  <th className="px-4 py-2 text-left font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.tuev_faellig.map((v: any) => {
                  const days = Math.ceil((new Date(v.tuev_date).getTime() - Date.now()) / 86400000);
                  return (
                    <tr key={v.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-2 font-medium">{v.brand} {v.model}</td>
                      <td className="px-4 py-2 font-mono text-xs">{v.license_plate}</td>
                      <td className="px-4 py-2">{new Date(v.tuev_date).toLocaleDateString('de-DE')}</td>
                      <td className="px-4 py-2">
                        <Badge variant={days <= 30 ? 'destructive' : 'secondary'} className="text-xs">
                          {days <= 0 ? 'abgelaufen' : `in ${days} Tagen`}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Baujahre */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Fahrzeuge nach Baujahr</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data.by_year}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="year" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" name="Fahrzeuge" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function TeileTab({ year }: { year: number }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/reports/teile?year=${year}`).then(r => setData(r.data));
  }, [year]);
  if (!data) return <Skeleton />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Gesamtlagerwert (VK)" value={fmt(data.total_value?.total ?? 0)} icon={Package} color="blue" />
        <StatCard title="Einstandswert (EK)" value={fmt(data.total_value?.cost ?? 0)} icon={Euro} color="green" />
        <StatCard
          title="Mindestbestand unterschritten"
          value={String(data.low_stock?.length ?? 0)}
          icon={AlertTriangle}
          color={(data.low_stock?.length ?? 0) > 0 ? 'red' : 'green'}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Meistverwendet */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Meistverwendete Teile</CardTitle>
          </CardHeader>
          <CardContent>
            {data.top_teile?.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={data.top_teile?.slice(0, 8)} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={110} />
                  <Tooltip />
                  <Bar dataKey="used_qty" name="Verwendet" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">Keine Daten vorhanden</p>
            )}
          </CardContent>
        </Card>

        {/* Lager nach Kategorie */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Lagerwert nach Kategorie</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={data.by_category}
                  dataKey="value"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label={(props: any) =>
                    `${props.category.split(' ')[0]} ${((props.percent ?? 0) * 100).toFixed(0)}%`
                  }
                >
                  {data.by_category?.map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: any) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Mindestbestand unterschritten */}
      {data.low_stock?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-red-600">
              <AlertTriangle className="h-4 w-4" />
              Mindestbestand unterschritten — Nachbestellung erforderlich
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2 text-left font-medium">Artikel</th>
                  <th className="px-4 py-2 text-left font-medium">Art.-Nr.</th>
                  <th className="px-4 py-2 text-right font-medium">Bestand</th>
                  <th className="px-4 py-2 text-right font-medium">Mindest</th>
                  <th className="px-4 py-2 text-right font-medium">VK-Preis</th>
                </tr>
              </thead>
              <tbody>
                {data.low_stock.map((p: any) => (
                  <tr key={p.id} className="border-b last:border-0 hover:bg-red-50">
                    <td className="px-4 py-2 font-medium">{p.name}</td>
                    <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{p.article_number}</td>
                    <td className="px-4 py-2 text-right font-semibold text-red-600">{p.stock_quantity}</td>
                    <td className="px-4 py-2 text-right text-muted-foreground">{p.min_stock_quantity}</td>
                    <td className="px-4 py-2 text-right">{fmt(p.selling_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function MitarbeiterTab({ year }: { year: number }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    api.get(`/reports/mitarbeiter?year=${year}`).then(r => setData(r.data));
  }, [year]);
  if (!data) return <Skeleton />;

  return (
    <div className="space-y-6">
      {/* Stunden pro Mitarbeiter */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Arbeitsstunden pro Mitarbeiter {year}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.stunden?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.stunden}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${v}h`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => `${v} Stunden`} />
                <Bar dataKey="hours" name="Stunden" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                  {data.stunden?.map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">Keine Zeiterfassungsdaten vorhanden</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Aufträge pro Mechaniker */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Aufträge pro Mitarbeiter</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2 text-left font-medium">Name</th>
                  <th className="px-4 py-2 text-right font-medium">Aufträge</th>
                  <th className="px-4 py-2 text-right font-medium">Lohn</th>
                </tr>
              </thead>
              <tbody>
                {data.auftraege?.length > 0 ? data.auftraege.map((m: any, i: number) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{m.name}</td>
                    <td className="px-4 py-2 text-right">{m.count}</td>
                    <td className="px-4 py-2 text-right">{fmt(m.labor)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">Keine Daten</td></tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Abwesenheiten */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Abwesenheiten {year}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2 text-left font-medium">Name</th>
                  <th className="px-4 py-2 text-center font-medium">Typ</th>
                  <th className="px-4 py-2 text-right font-medium">Tage</th>
                </tr>
              </thead>
              <tbody>
                {data.abwesenheiten?.length > 0 ? data.abwesenheiten.map((a: any, i: number) => (
                  <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{a.name}</td>
                    <td className="px-4 py-2 text-center">
                      <Badge variant="outline" className="text-xs capitalize">{a.type}</Badge>
                    </td>
                    <td className="px-4 py-2 text-right">{a.days}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">Keine Abwesenheiten</td></tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {/* Monatliche Arbeitsstunden Linie */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Monatliche Gesamtstunden {year}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data.monthly_hours}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${v}h`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: any) => `${v} h`} />
              <Line type="monotone" dataKey="hours" name="Stunden" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => (
        <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

// ─── CSV Export Hilfsfunktion ──────────────────────────────────────────────────
// ─── Steuerberichte Tab ───────────────────────────────────────────────────────
function SteuerTab({ year }: { year: number }) {
  const [mwst, setMwst]       = useState<any>(null);
  const [pnl, setPnl]         = useState<any>(null);
  const [loadingMwst, setLoadingMwst] = useState(true);
  const [loadingPnl, setLoadingPnl]   = useState(true);
  const [exportMonth, setExportMonth] = useState('');
  const [exporting, setExporting]     = useState(false);

  useEffect(() => {
    setLoadingMwst(true);
    setLoadingPnl(true);
    api.get(`/reports/mwst?year=${year}`).then(r => setMwst(r.data)).finally(() => setLoadingMwst(false));
    api.get(`/reports/pnl?year=${year}`).then(r => setPnl(r.data)).finally(() => setLoadingPnl(false));
  }, [year]);

  const handleDatevExport = async () => {
    setExporting(true);
    try {
      const params = exportMonth ? `?year=${year}&month=${exportMonth}` : `?year=${year}`;
      const res = await api.get(`/reports/datev-export${params}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = exportMonth ? `DATEV_${year}_${exportMonth}.csv` : `DATEV_${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Fehler beim DATEV-Export.');
    } finally { setExporting(false); }
  };

  const fmtCur = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €';

  const MONTHS_SHORT = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];

  return (
    <div className="space-y-6">

      {/* DATEV Export */}
      <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Download className="h-4 w-4 text-blue-600" />
            DATEV Export (für Steuerberater)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">Exportiert Rechnungsdaten als DATEV-kompatibles CSV</p>
            <select
              value={exportMonth}
              onChange={e => setExportMonth(e.target.value)}
              className="rounded-lg border bg-background px-3 py-1.5 text-sm"
            >
              <option value="">Ganzes Jahr {year}</option>
              {MONTHS_SHORT.map((m, i) => (
                <option key={i+1} value={String(i+1)}>{m} {year}</option>
              ))}
            </select>
            <button
              onClick={handleDatevExport}
              disabled={exporting}
              className="flex items-center gap-2 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              DATEV CSV herunterladen
            </button>
          </div>
        </CardContent>
      </Card>

      {/* MwSt Übersicht */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Umsatzsteuer-Übersicht {year}</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingMwst ? (
            <div className="flex items-center justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="space-y-4">
              {/* KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Gesamtumsatz (Netto)', value: fmtCur(mwst?.totals?.netto ?? 0), color: 'text-blue-600' },
                  { label: 'Umsatzsteuer gesamt', value: fmtCur(mwst?.totals?.mwst ?? 0), color: 'text-amber-600' },
                  { label: 'Gesamtumsatz (Brutto)', value: fmtCur(mwst?.totals?.brutto ?? 0), color: 'text-emerald-600' },
                  { label: 'Rechnungen', value: String(mwst?.totals?.count ?? 0), color: 'text-slate-600' },
                ].map(s => (
                  <div key={s.label} className="rounded-lg bg-muted/40 p-3 text-center">
                    <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Quarterly */}
              <div className="grid grid-cols-4 gap-3">
                {(mwst?.quarterly ?? []).map((q: any) => (
                  <div key={q.quartal} className="rounded-lg border p-3">
                    <p className="text-xs font-bold text-muted-foreground mb-2">{q.quartal}</p>
                    <p className="text-sm font-semibold">{fmtCur(q.brutto)}</p>
                    <p className="text-xs text-amber-600">MwSt: {fmtCur(q.mwst)}</p>
                    <p className="text-xs text-muted-foreground">Netto: {fmtCur(q.netto)}</p>
                  </div>
                ))}
              </div>

              {/* Monthly Chart */}
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={mwst?.months ?? []} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="monat_short" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={v => `${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: any) => fmtCur(v)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="netto" name="Netto" fill="#3b82f6" radius={[3,3,0,0]} stackId="a" />
                  <Bar dataKey="mwst" name="MwSt (19%)" fill="#f59e0b" radius={[3,3,0,0]} stackId="a" />
                </BarChart>
              </ResponsiveContainer>

              {/* Monthly Table */}
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/30 text-xs">
                      <th className="text-left px-3 py-2 font-semibold">Monat</th>
                      <th className="text-right px-3 py-2 font-semibold">Netto</th>
                      <th className="text-right px-3 py-2 font-semibold">MwSt (19%)</th>
                      <th className="text-right px-3 py-2 font-semibold">Brutto</th>
                      <th className="text-right px-3 py-2 font-semibold">Rechnungen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(mwst?.months ?? []).map((m: any, i: number) => (
                      <tr key={i} className="border-t hover:bg-muted/20">
                        <td className="px-3 py-2 font-medium">{m.monat}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{fmtCur(m.netto)}</td>
                        <td className="px-3 py-2 text-right text-amber-600 font-medium">{fmtCur(m.mwst)}</td>
                        <td className="px-3 py-2 text-right font-semibold">{fmtCur(m.brutto)}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{m.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* P&L */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Gewinn- und Verlustrechnung {year}</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingPnl ? (
            <div className="flex items-center justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                  <p className="text-xs text-emerald-700 font-medium">Einnahmen (Netto)</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">{fmtCur(pnl?.einnahmen_total ?? 0)}</p>
                </div>
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-center">
                  <p className="text-xs text-red-700 font-medium">Ausgaben (Einkauf)</p>
                  <p className="text-2xl font-bold text-red-700 mt-1">{fmtCur(pnl?.ausgaben_total ?? 0)}</p>
                </div>
                <div className={`rounded-xl border p-4 text-center ${(pnl?.gewinn_verlust ?? 0) >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'}`}>
                  <p className="text-xs font-medium text-muted-foreground">Gewinn / Verlust</p>
                  <p className={`text-2xl font-bold mt-1 ${(pnl?.gewinn_verlust ?? 0) >= 0 ? 'text-blue-700' : 'text-red-700'}`}>
                    {fmtCur(pnl?.gewinn_verlust ?? 0)}
                  </p>
                </div>
              </div>

              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={pnl?.monthly ?? []} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="monat" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={v => `${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: any) => fmtCur(v)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="einnahmen" name="Einnahmen" fill="#10b981" radius={[3,3,0,0]} />
                  <Bar dataKey="ausgaben" name="Ausgaben" fill="#ef4444" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Hauptseite ───────────────────────────────────────────────────────────────
export default function BerichtePage() {
  const [activeTab, setActiveTab] = useState<Tab>('auftraege');
  const [year, setYear] = useState(new Date().getFullYear());
  const [summary, setSummary] = useState<any>(null);
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null);
  const { user } = useAuthStore();
  const showFinancials = canViewFinancials(user?.roles?.[0]);

  const fetchSummary = useCallback(() => {
    api.get(`/reports/summary?year=${year}`).then(r => setSummary(r.data));
  }, [year]);

  useEffect(() => { fetchSummary(); }, [fetchSummary]);

  const LABELS: Record<string, string> = {
    umsatz: 'Umsatzbericht', auftraege: 'Auftragsbericht',
    kunden: 'Kundenbericht', fahrzeuge: 'Fahrzeugbericht',
    teile: 'Teilebericht', mitarbeiter: 'Mitarbeiterbericht',
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      const res = await api.get(`/reports/${activeTab}/export-pdf?year=${year}`, { responseType: 'blob' });
      triggerDownload(res.data, `${LABELS[activeTab] ?? activeTab}_${year}.pdf`);
    } catch {
      toast.error('Fehler beim PDF-Export.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportCsv = async () => {
    setExporting('csv');
    try {
      const res = await api.get(`/reports/${activeTab}/export-csv?year=${year}`, { responseType: 'blob' });
      triggerDownload(res.data, `${LABELS[activeTab] ?? activeTab}_${year}.csv`);
    } catch {
      toast.error('Fehler beim CSV-Export.');
    } finally {
      setExporting(null);
    }
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    ...(showFinancials ? [{ id: 'umsatz' as Tab, label: 'Umsatz', icon: Euro }] : []),
    { id: 'auftraege',    label: 'Aufträge',      icon: ClipboardList },
    { id: 'kunden',       label: 'Kunden',        icon: Users },
    { id: 'fahrzeuge',    label: 'Fahrzeuge',     icon: Car },
    { id: 'teile',        label: 'Ersatzteile',   icon: Package },
    { id: 'mitarbeiter',  label: 'Mitarbeiter',   icon: Users },
    ...(showFinancials ? [{ id: 'steuer' as Tab, label: 'Steuer & DATEV', icon: Receipt }] : []),
  ];

  const trend = summary?.umsatz_prev > 0
    ? ((summary.umsatz - summary.umsatz_prev) / summary.umsatz_prev) * 100
    : null;

  return (
    <div className="space-y-6">
      {/* Header + Jahr-Auswahl */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Berichte & Auswertungen</h1>
          <p className="text-sm text-muted-foreground">Übersicht aller Kennzahlen und Statistiken</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={year}
            onChange={e => setYear(Number(e.target.value))}
            className="rounded-lg border bg-background px-3 py-1.5 text-sm focus:outline-none"
          >
            {[2024, 2025, 2026, 2027].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <div className="flex items-center gap-1">
            <button
              onClick={handleExportCsv}
              disabled={exporting !== null}
              className="flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent transition-colors disabled:opacity-60"
              title="Als CSV exportieren"
            >
              {exporting === 'csv'
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <FileSpreadsheet className="h-4 w-4 text-green-600" />}
              CSV
            </button>
            <button
              onClick={handleExportPdf}
              disabled={exporting !== null}
              className="flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent transition-colors disabled:opacity-60"
              title="Als PDF exportieren"
            >
              {exporting === 'pdf'
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <FileText className="h-4 w-4 text-red-500" />}
              PDF
            </button>
          </div>
        </div>
      </div>

      {/* Schnellübersicht KPIs */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ...(showFinancials ? [{ title: 'Jahresumsatz', value: fmt(summary.umsatz), icon: Euro, color: 'blue', trend: trend ?? undefined }] : []),
            { title: 'Aufträge', value: fmtNum(summary.auftraege_total), icon: ClipboardList, color: 'green' },
            { title: 'Neukunden', value: fmtNum(summary.neue_kunden), icon: Users, color: 'purple' },
            { title: 'Offene Re.', value: fmtNum(summary.offene_rechnungen), icon: AlertTriangle, color: summary.offene_rechnungen > 0 ? 'orange' : 'green' },
            { title: 'Mindestbestand', value: fmtNum(summary.low_stock_parts), icon: Package, color: summary.low_stock_parts > 0 ? 'red' : 'green' },
          ].map((s, i) => (
            <StatCard key={i} {...s} />
          ))}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1 rounded-xl border bg-muted/30 p-1">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-background shadow-sm text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Inhalt */}
      <div>
        {activeTab === 'umsatz'       && <UmsatzTab      year={year} />}
        {activeTab === 'auftraege'    && <AuftraegeTab   year={year} />}
        {activeTab === 'kunden'       && <KundenTab      year={year} />}
        {activeTab === 'fahrzeuge'    && <FahrzeugeTab   year={year} />}
        {activeTab === 'teile'        && <TeileTab       year={year} />}
        {activeTab === 'mitarbeiter'  && <MitarbeiterTab year={year} />}
        {activeTab === 'steuer'       && <SteuerTab      year={year} />}
      </div>
    </div>
  );
}
