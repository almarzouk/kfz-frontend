import { useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Clock, LogIn, LogOut, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface TimeEntry {
  id: number;
  employee: { id: number; name: string };
  clock_in: string;
  clock_out: string | null;
  break_minutes: number;
  duration_minutes: number | null;
  notes: string | null;
}

interface TimeOverviewEntry {
  employee: { id: number; name: string };
  status: 'in' | 'out';
  last_clock_in: string | null;
  today_minutes: number;
}

function fmtTime(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }
function fmtDuration(min?: number | null) { if (!min) return '—'; const h = Math.floor(min / 60); const m = min % 60; return `${h}h ${m}min`; }

export default function ZeiterfassungPage() {
  const { user } = useAuthStore();
  const [overview, setOverview] = useState<TimeOverviewEntry[]>([]);
  const [myEntries, setMyEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [clockingIn, setClockingIn] = useState(false);
  const [clockingOut, setClockingOut] = useState(false);
  const [myStatus, setMyStatus] = useState<'in' | 'out'>('out');
  const isManager = hasPermission(user?.permissions, 'mitarbeiter', 'lesen');

  const loadMy = useCallback(async () => {
    try {
      const res = await api.get('/time-me');
      setMyEntries(res.data.data ?? res.data ?? []);
      const entries = res.data.data ?? res.data ?? [];
      if (entries.length > 0 && entries[0].clock_out === null) setMyStatus('in');
      else setMyStatus('out');
    } catch { /* ignore */ }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await loadMy();
      if (isManager) {
        const res = await api.get('/time-overview');
        setOverview(res.data ?? []);
      }
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, [loadMy, isManager]);

  useEffect(() => { load(); }, [load]);

  const clockIn = async () => {
    setClockingIn(true);
    try {
      await api.post('/time-me/clock-in', {});
      toast.success('Eingestempelt!');
      setMyStatus('in');
      await loadMy();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setClockingIn(false); }
  };

  const clockOut = async () => {
    setClockingOut(true);
    try {
      await api.post('/time-me/clock-out', {});
      toast.success('Ausgestempelt!');
      setMyStatus('out');
      await loadMy();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setClockingOut(false); }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Zeiterfassung</h1>

      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4" />Meine Zeit</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-6">
            <div className={`px-3 py-1 rounded-full text-sm font-medium ${myStatus === 'in' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
              {myStatus === 'in' ? 'Eingestempelt' : 'Ausgestempelt'}
            </div>
            {myStatus === 'out' ? (
              <Button onClick={clockIn} disabled={clockingIn}>
                {clockingIn ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}Einstempeln
              </Button>
            ) : (
              <Button variant="outline" onClick={clockOut} disabled={clockingOut}>
                {clockingOut ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}Ausstempeln
              </Button>
            )}
          </div>
          {loading ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>
          : myEntries.length === 0 ? <p className="text-muted-foreground text-sm">Keine Einträge heute.</p>
          : (
            <Table>
              <TableHeader><TableRow><TableHead>Datum</TableHead><TableHead>Einstempeln</TableHead><TableHead>Ausstempeln</TableHead><TableHead>Pause</TableHead><TableHead>Dauer</TableHead></TableRow></TableHeader>
              <TableBody>
                {myEntries.slice(0, 10).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{fmtDate(e.clock_in)}</TableCell>
                    <TableCell>{fmtTime(e.clock_in)}</TableCell>
                    <TableCell>{e.clock_out ? fmtTime(e.clock_out) : <span className="text-emerald-600 font-medium">Aktiv</span>}</TableCell>
                    <TableCell>{e.break_minutes ? `${e.break_minutes} min` : '—'}</TableCell>
                    <TableCell>{fmtDuration(e.duration_minutes)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isManager && overview.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Übersicht Mitarbeiter (Heute)</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Mitarbeiter</TableHead><TableHead>Status</TableHead><TableHead>Einstempeln</TableHead><TableHead>Heute Gesamt</TableHead></TableRow></TableHeader>
              <TableBody>
                {overview.map((o) => (
                  <TableRow key={o.employee.id}>
                    <TableCell className="font-medium">{o.employee.name}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-1 rounded-full ${o.status === 'in' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                        {o.status === 'in' ? 'Eingestempelt' : 'Ausgestempelt'}
                      </span>
                    </TableCell>
                    <TableCell>{fmtTime(o.last_clock_in)}</TableCell>
                    <TableCell>{fmtDuration(o.today_minutes)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
