import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Bell, CheckCircle, Loader2, Car, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface Reminder {
  id: number;
  type: 'tuev' | 'au' | 'reifenwechsel' | 'rechnung' | 'sonstiges';
  title: string;
  due_date: string;
  is_sent: boolean;
  customer?: { id: number; first_name: string; last_name: string } | null;
  vehicle?: { id: number; license_plate: string; brand: string; model: string } | null;
}

const TYPE_LABELS: Record<string, string> = { tuev: 'TÜV', au: 'AU', reifenwechsel: 'Reifenwechsel', rechnung: 'Rechnung', sonstiges: 'Sonstiges' };
const TYPE_ICONS: Record<string, React.ReactNode> = { rechnung: <Receipt className="h-3 w-3" />, tuev: <Car className="h-3 w-3" />, au: <Car className="h-3 w-3" /> };

function fmtDate(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s);
  const diff = Math.ceil((d.getTime() - Date.now()) / 86400000);
  const label = d.toLocaleDateString('de-DE');
  if (diff < 0) return <span className="text-red-600 font-medium">{label} (fällig)</span>;
  if (diff <= 7) return <span className="text-amber-600 font-medium">{label} (in {diff}d)</span>;
  return label;
}

import React from 'react';

export default function ReminderListPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('alle');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 20 };
      if (typeFilter !== 'alle') params.type = typeFilter;
      const res = await api.get('/reminders', { params });
      setReminders(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, [page, typeFilter]);

  useEffect(() => { load(); }, [load]);

  const markSent = async (id: number) => {
    try {
      await api.patch(`/reminders/${id}`, { is_sent: true });
      setReminders((prev) => prev.map((r) => r.id === id ? { ...r, is_sent: true } : r));
    } catch { toast.error('Fehler.'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Bell className="h-6 w-6 text-amber-500" />
        <div>
          <h1 className="text-2xl font-bold">Erinnerungen</h1>
          <p className="text-sm text-muted-foreground">{total} Erinnerungen</p>
        </div>
      </div>
      <Card>
        <CardContent className="pt-4">
          <div className="mb-4">
            <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Typen</SelectItem>
                {Object.entries(TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {loading ? <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
          : reminders.length === 0 ? <div className="text-center py-12 text-muted-foreground">Keine Erinnerungen.</div>
          : (
            <Table>
              <TableHeader><TableRow><TableHead>Typ</TableHead><TableHead>Titel</TableHead><TableHead>Kunde</TableHead><TableHead>Fahrzeug</TableHead><TableHead>Fällig</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aktion</TableHead></TableRow></TableHeader>
              <TableBody>
                {reminders.map((r) => (
                  <TableRow key={r.id} className={r.is_sent ? 'opacity-50' : ''}>
                    <TableCell>
                      <span className="flex items-center gap-1 text-xs">{TYPE_ICONS[r.type]}{TYPE_LABELS[r.type] ?? r.type}</span>
                    </TableCell>
                    <TableCell className="font-medium">{r.title}</TableCell>
                    <TableCell>{r.customer ? <Link to={`/kunden/${r.customer.id}`} className="hover:underline text-primary">{r.customer.first_name} {r.customer.last_name}</Link> : '—'}</TableCell>
                    <TableCell>{r.vehicle ? <Link to={`/fahrzeuge/${r.vehicle.id}`} className="hover:underline text-primary">{r.vehicle.license_plate}</Link> : '—'}</TableCell>
                    <TableCell>{fmtDate(r.due_date)}</TableCell>
                    <TableCell>{r.sent ? <span className="text-xs text-muted-foreground">Gesendet</span> : <span className="text-xs text-amber-600 font-medium">Ausständig</span>}</TableCell>
                    <TableCell className="text-right">
                      {!r.is_sent && (
                        <Button size="sm" variant="ghost" onClick={() => markSent(r.id)} title="Als gesendet markieren">
                          <CheckCircle className="h-4 w-4 text-emerald-500" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {lastPage > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
              <span className="text-sm text-muted-foreground flex items-center">Seite {page} / {lastPage}</span>
              <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
