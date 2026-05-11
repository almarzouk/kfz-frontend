import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, ChevronLeft, ChevronRight, RefreshCw, FileText } from 'lucide-react';

interface LogRow {
  id: number;
  log_name: string;
  description: string;
  subject_type: string | null;
  subject_id: number | null;
  causer_id: number | null;
  causer_name: string | null;
  causer_email: string | null;
  tenant_name: string | null;
  tenant_id: number | null;
  properties: string;
  created_at: string;
}

const LOG_COLORS: Record<string, string> = {
  default:    'bg-slate-100 text-slate-700',
  auth:       'bg-blue-100 text-blue-700',
  appointment:'bg-purple-100 text-purple-700',
  order:      'bg-amber-100 text-amber-700',
  invoice:    'bg-green-100 text-green-700',
  user:       'bg-pink-100 text-pink-700',
  tenant:     'bg-orange-100 text-orange-700',
};

function subjectLabel(type: string | null): string {
  if (!type) return '—';
  return type.split('\\').pop() ?? type;
}

export default function AdminActivityLogsPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [logName, setLogName] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params: Record<string, string | number> = { page };
    if (search) params.search = search;
    if (logName) params.log_name = logName;
    api.get('/super-admin/activity-logs', { params })
      .then(r => {
        setLogs(r.data.data ?? []);
        setMeta({ current_page: r.data.current_page, last_page: r.data.last_page, total: r.data.total });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page, search, logName]);

  useEffect(() => { load(); }, [load]);

  const fmt = (d: string) => new Date(d).toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <div className="p-6 space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-700 to-gray-800 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <FileText className="h-4 w-4 text-white/80" />
              <span className="text-xs text-white/70">Plattform-Überwachung</span>
            </div>
            <h1 className="text-2xl font-black">Aktivitätsprotokoll</h1>
            <p className="text-sm text-white/60 mt-0.5">{meta.total.toLocaleString()} Ereignisse gesamt</p>
          </div>
          <Button size="sm" variant="ghost" onClick={load}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8 w-64"
            placeholder="Protokolle durchsuchen..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <Select value={logName || 'all'} onValueChange={v => { setLogName(!v || v === 'all' ? '' : v); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Alle Typen" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle Typen</SelectItem>
            <SelectItem value="default">Standard</SelectItem>
            <SelectItem value="auth">Authentifizierung</SelectItem>
            <SelectItem value="appointment">Termin</SelectItem>
            <SelectItem value="order">Auftrag</SelectItem>
            <SelectItem value="invoice">Rechnung</SelectItem>
            <SelectItem value="user">Benutzer</SelectItem>
            <SelectItem value="tenant">Werkstatt</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Zeit</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Typ</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Beschreibung</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Benutzer</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Werkstatt</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Modell</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading ? (
                  <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">Laden...</td></tr>
                ) : logs.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">Keine Protokolle gefunden.</td></tr>
                ) : logs.map(log => (
                  <tr key={log.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{fmt(log.created_at)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${LOG_COLORS[log.log_name] ?? LOG_COLORS.default}`}>
                        {log.log_name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 max-w-xs truncate">{log.description}</td>
                    <td className="px-4 py-2.5">
                      {log.causer_name ? (
                        <div>
                          <p className="font-medium text-xs">{log.causer_name}</p>
                          <p className="text-xs text-muted-foreground">{log.causer_email}</p>
                        </div>
                      ) : <span className="text-muted-foreground text-xs">System</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {log.tenant_name ?? <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {subjectLabel(log.subject_type)}
                      {log.subject_id ? ` #${log.subject_id}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Seite {meta.current_page} von {meta.last_page}
        </p>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" disabled={meta.current_page <= 1} onClick={() => setPage(p => p - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" disabled={meta.current_page >= meta.last_page} onClick={() => setPage(p => p + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
