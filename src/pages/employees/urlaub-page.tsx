import { useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Loader2, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface LeaveRequest {
  id: number;
  employee: { id: number; name: string };
  type: string;
  start_date: string;
  end_date: string;
  status: 'ausstehend' | 'genehmigt' | 'abgelehnt';
  notes: string | null;
}

const STATUS_STYLES: Record<string, string> = {
  ausstehend: 'bg-amber-100 text-amber-700', genehmigt: 'bg-emerald-100 text-emerald-700', abgelehnt: 'bg-red-100 text-red-600',
};
const STATUS_LABELS: Record<string, string> = { ausstehend: 'Ausstehend', genehmigt: 'Genehmigt', abgelehnt: 'Abgelehnt' };
const TYPE_LABELS: Record<string, string> = { urlaub: 'Urlaub', krank: 'Krank', sonderurlaub: 'Sonderurlaub', freizeitausgleich: 'Freizeitausgleich' };

function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }

export default function UrlaubPage() {
  const { user } = useAuthStore();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ type: 'urlaub', start_date: '', end_date: '', notes: '' });
  const isManager = hasPermission(user?.permissions, 'mitarbeiter', 'bearbeiten');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = isManager ? '/leave-requests' : '/leave-requests/me';
      const res = await api.get(endpoint);
      setRequests(res.data.data ?? res.data ?? []);
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, [isManager]);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!form.start_date || !form.end_date) return toast.error('Bitte Datum auswählen.');
    setSubmitting(true);
    try {
      await api.post('/leave-requests/me', form);
      toast.success('Antrag gestellt.');
      setShowForm(false);
      setForm({ type: 'urlaub', start_date: '', end_date: '', notes: '' });
      load();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setSubmitting(false); }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      await api.patch(`/leave-requests/${id}`, { status });
      toast.success('Status geändert.');
      load();
    } catch { toast.error('Fehler.'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Urlaub & Abwesenheit</h1>
        <Button onClick={() => setShowForm(!showForm)}><Plus className="mr-2 h-4 w-4" />Antrag stellen</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Neuer Antrag</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Art</label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div />
              <div>
                <label className="text-xs font-medium">Von</label>
                <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium">Bis</label>
                <Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium">Notizen</label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <Button onClick={submit} disabled={submitting}>{submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Einreichen</Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Abbrechen</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-4">
          {loading ? <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
          : requests.length === 0 ? <div className="text-center py-12 text-muted-foreground">Keine Anträge.</div>
          : (
            <Table>
              <TableHeader>
                <TableRow>
                  {isManager && <TableHead>Mitarbeiter</TableHead>}
                  <TableHead>Art</TableHead>
                  <TableHead>Von</TableHead>
                  <TableHead>Bis</TableHead>
                  <TableHead>Status</TableHead>
                  {isManager && <TableHead className="text-right">Aktionen</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((r) => (
                  <TableRow key={r.id}>
                    {isManager && <TableCell className="font-medium">{r.employee?.name ?? '—'}</TableCell>}
                    <TableCell>{TYPE_LABELS[r.type] ?? r.type}</TableCell>
                    <TableCell>{fmtDate(r.start_date)}</TableCell>
                    <TableCell>{fmtDate(r.end_date)}</TableCell>
                    <TableCell><span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[r.status]}`}>{STATUS_LABELS[r.status] ?? r.status}</span></TableCell>
                    {isManager && (
                      <TableCell className="text-right">
                        {r.status === 'ausstehend' && (
                          <div className="flex gap-1 justify-end">
                            <Button size="icon" variant="ghost" className="text-emerald-600" onClick={() => updateStatus(r.id, 'genehmigt')}><CheckCircle className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="text-red-600" onClick={() => updateStatus(r.id, 'abgelehnt')}><XCircle className="h-4 w-4" /></Button>
                          </div>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
