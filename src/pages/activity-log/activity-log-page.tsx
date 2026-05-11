import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Search, RefreshCw, Activity, ClipboardList, FileText,
  ShoppingCart, Users, Car, Package, Loader2, ChevronDown, ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface ActivityEntry {
  id: number;
  log_name: string;
  description: string;
  subject_type: string;
  subject_id: number | null;
  causer_name: string;
  causer_id: number | null;
  properties: { old?: Record<string, unknown>; attributes?: Record<string, unknown> };
  created_at: string;
}

const SUBJECT_ICONS: Record<string, React.ElementType> = {
  Order: ShoppingCart,
  Invoice: FileText,
  Customer: Users,
  Vehicle: Car,
  Part: Package,
  Quotation: ClipboardList,
};

const SUBJECT_COLORS: Record<string, string> = {
  Order:      'bg-blue-100 text-blue-800',
  Invoice:    'bg-violet-100 text-violet-800',
  Customer:   'bg-emerald-100 text-emerald-800',
  Vehicle:    'bg-orange-100 text-orange-800',
  Part:       'bg-cyan-100 text-cyan-800',
  Quotation:  'bg-amber-100 text-amber-800',
};

const SUBJECT_TYPE_OPTIONS = ['Order', 'Invoice', 'Customer', 'Vehicle', 'Part', 'Quotation', 'Subscription', 'Employee'];

function fmtDateTime(s: string) {
  return new Date(s).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
}

function PropertiesDiff({ properties }: { properties: ActivityEntry['properties'] }) {
  const [open, setOpen] = useState(false);
  const { old: oldVal, attributes: newVal } = properties;

  if (!oldVal && !newVal) return null;

  const keys = Array.from(new Set([
    ...Object.keys(oldVal ?? {}),
    ...Object.keys(newVal ?? {}),
  ]));

  if (keys.length === 0) return null;

  return (
    <div className="mt-1">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        Änderungen anzeigen
      </button>
      {open && (
        <div className="mt-2 rounded border bg-muted/50 p-2 text-xs font-mono space-y-1">
          {keys.map((k) => {
            const before = oldVal?.[k as keyof typeof oldVal];
            const after = newVal?.[k as keyof typeof newVal];
            return (
              <div key={k} className="flex gap-2 items-start">
                <span className="text-muted-foreground shrink-0 w-28 truncate">{k}:</span>
                {before !== undefined && (
                  <span className="line-through text-red-500">{String(before)}</span>
                )}
                {before !== undefined && after !== undefined && (
                  <span className="text-muted-foreground">→</span>
                )}
                {after !== undefined && (
                  <span className="text-emerald-600">{String(after)}</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ActivityLogPage() {
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('alle');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 50 };
      if (search) params.search = search;
      if (typeFilter !== 'alle') params.subject_type = typeFilter;
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await api.get('/activity-log', { params });
      setActivities(res.data.data ?? []);
      setLastPage(res.data.last_page ?? 1);
      setTotal(res.data.total ?? 0);
    } catch {
      toast.error('Fehler beim Laden des Aktivitätslogs.');
    } finally {
      setLoading(false);
    }
  }, [page, search, typeFilter, from, to]);

  useEffect(() => { fetchActivities(); }, [fetchActivities]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6 text-violet-600" />
            Aktivitätslog
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{total} Einträge gesamt</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchActivities} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
          Aktualisieren
        </Button>
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Suche in Ereignissen..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v ?? 'alle'); setPage(1); }}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Alle Typen" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="alle">Alle Typen</SelectItem>
              {SUBJECT_TYPE_OPTIONS.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={from}
              onChange={(e) => { setFrom(e.target.value); setPage(1); }}
              className="w-36"
              title="Von"
            />
            <span className="text-muted-foreground text-sm">–</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => { setTo(e.target.value); setPage(1); }}
              className="w-36"
              title="Bis"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : activities.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Keine Aktivitäten gefunden.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">Zeitpunkt</TableHead>
                  <TableHead className="w-32">Benutzer</TableHead>
                  <TableHead className="w-28">Bereich</TableHead>
                  <TableHead>Ereignis</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activities.map((a) => {
                  const Icon = SUBJECT_ICONS[a.subject_type] ?? Activity;
                  const colorClass = SUBJECT_COLORS[a.subject_type] ?? 'bg-slate-100 text-slate-700';

                  return (
                    <TableRow key={a.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {fmtDateTime(a.created_at)}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        {a.causer_name}
                      </TableCell>
                      <TableCell>
                        {a.subject_type && (
                          <Badge className={`text-xs flex items-center gap-1 w-fit ${colorClass}`} variant="outline">
                            <Icon className="h-3 w-3" />
                            {a.subject_type}
                            {a.subject_id && ` #${a.subject_id}`}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{a.description}</p>
                        <PropertiesDiff properties={a.properties} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {lastPage > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
            Zurück
          </Button>
          <span className="flex items-center px-3 text-sm text-muted-foreground">
            Seite {page} / {lastPage}
          </span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage(p => p + 1)}>
            Weiter
          </Button>
        </div>
      )}
    </div>
  );
}
