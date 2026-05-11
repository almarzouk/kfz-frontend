import { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  ArrowLeft, Clock, Calendar, UserCheck, UserX, LogIn, LogOut,
  Plus, Trash2, Coffee, Palmtree, Stethoscope, Loader2, CheckCircle, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface Employee {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  employee_profile?: {
    employee_number: string;
    position?: string;
    vacation_days_per_year: number;
  };
  work_schedules?: { day_of_week: number; start_time: string; end_time: string; is_working: boolean }[];
}

interface TimeEntry {
  id: number;
  clock_in: string;
  clock_out?: string;
  break_minutes: number;
  total_minutes?: number;
  description?: string;
  type: string;
}

interface Absence {
  id: number;
  type: string;
  start_date: string;
  end_date: string;
  days_count: number;
  approved: boolean;
  notes?: string;
}

const DAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

const ABSENCE_ICONS: Record<string, React.ReactNode> = {
  urlaub: <Palmtree className="h-3.5 w-3.5" />,
  krank: <Stethoscope className="h-3.5 w-3.5" />,
  feiertag: <Calendar className="h-3.5 w-3.5" />,
  sonderurlaub: <Calendar className="h-3.5 w-3.5" />,
  sonstiges: <Calendar className="h-3.5 w-3.5" />,
};
const ABSENCE_COLORS: Record<string, string> = {
  urlaub: 'bg-blue-100 text-blue-800',
  krank: 'bg-red-100 text-red-800',
  feiertag: 'bg-green-100 text-green-800',
  sonderurlaub: 'bg-purple-100 text-purple-800',
  sonstiges: 'bg-gray-100 text-gray-700',
};

function fmtMinutes(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function fmtTime(dt: string) {
  return new Date(dt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}
function fmtDate(dt: string) {
  return new Date(dt).toLocaleDateString('de-DE');
}

export default function EmployeeDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [vacationUsed, setVacationUsed] = useState(0);
  const [hoursThisMonth, setHoursThisMonth] = useState(0);
  const [isClockedIn, setIsClockedIn] = useState(false);
  const [openEntry, setOpenEntry] = useState<TimeEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [clockingIn, setClockinIn] = useState(false);
  const [clockingOut, setClockingOut] = useState(false);
  const [breakMin, setBreakMin] = useState(30);
  const [showAbsenceForm, setShowAbsenceForm] = useState(false);
  const [absence, setAbsence] = useState({ type: 'urlaub', start_date: '', end_date: '', notes: '' });
  const [savingAbsence, setSavingAbsence] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const canEditEmployee = hasPermission(user?.permissions, 'mitarbeiter', 'bearbeiten');
  const canDeleteTime = hasPermission(user?.permissions, 'zeiterfassung', 'loeschen');
  const canManageAbsences =
    hasPermission(user?.permissions, 'mitarbeiter', 'abwesenheiten_verwalten') ||
    hasPermission(user?.permissions, 'urlaub', 'bearbeiten');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [detR, timeR] = await Promise.all([
        api.get(`/employees/${id}`),
        api.get(`/employees/${id}/time`, { params: { month: currentMonth, year: currentYear, per_page: 50 } }),
      ]);
      setEmployee(detR.data.employee);
      setAbsences(detR.data.absences ?? []);
      setVacationUsed(detR.data.vacation_used ?? 0);
      setHoursThisMonth(detR.data.hours_this_month ?? 0);
      setIsClockedIn(detR.data.is_clocked_in ?? false);
      setOpenEntry(detR.data.last_entry && !detR.data.last_entry.clock_out ? detR.data.last_entry : null);
      setEntries(timeR.data.entries.data ?? []);
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }, [id, currentMonth, currentYear]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const clockIn = async () => {
    setClockinIn(true);
    try {
      await api.post(`/employees/${id}/time/clock-in`, {});
      toast.success('Eingestempelt!');
      loadDetail();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    } finally {
      setClockinIn(false);
    }
  };

  const clockOut = async () => {
    setClockingOut(true);
    try {
      await api.post(`/employees/${id}/time/clock-out`, { break_minutes: breakMin });
      toast.success('Ausgestempelt!');
      loadDetail();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    } finally {
      setClockingOut(false);
    }
  };

  const deleteEntry = async (entryId: number) => {
    if (!canDeleteTime) return;
    try {
      await api.delete(`/employees/${id}/time/${entryId}`);
      toast.success('Eintrag gelöscht.');
      loadDetail();
    } catch {
      toast.error('Fehler.');
    }
  };

  const saveAbsence = async () => {
    if (!canManageAbsences) return;
    if (!absence.start_date || !absence.end_date) {
      toast.error('Bitte Datum angeben.');
      return;
    }
    setSavingAbsence(true);
    try {
      await api.post(`/employees/${id}/absences`, absence);
      toast.success('Abwesenheit gespeichert.');
      setShowAbsenceForm(false);
      setAbsence({ type: 'urlaub', start_date: '', end_date: '', notes: '' });
      loadDetail();
    } catch {
      toast.error('Fehler.');
    } finally {
      setSavingAbsence(false);
    }
  };

  const approveAbsence = async (absenceId: number) => {
    if (!canManageAbsences) return;
    try {
      await api.put(`/employees/${id}/absences/${absenceId}/approve`, {});
      toast.success('Genehmigt.');
      loadDetail();
    } catch {
      toast.error('Fehler.');
    }
  };

  const deleteAbsence = async (absenceId: number) => {
    if (!canManageAbsences) return;
    try {
      await api.delete(`/employees/${id}/absences/${absenceId}`);
      toast.success('Abwesenheit gelöscht.');
      loadDetail();
    } catch {
      toast.error('Fehler.');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }
  if (!employee) return null;

  const vacationTotal = employee.employee_profile?.vacation_days_per_year ?? 28;
  const vacationPct = Math.min(100, Math.round((vacationUsed / vacationTotal) * 100));

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/mitarbeiter"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{employee.name}</h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>{employee.employee_profile?.employee_number}</span>
            {employee.employee_profile?.position && (
              <><span>·</span><span className="capitalize">{employee.employee_profile.position}</span></>
            )}
          </div>
        </div>
        <div className="ml-auto flex gap-2">
          {canEditEmployee && (
            <Button asChild variant="outline" size="sm">
              <Link to={`/mitarbeiter/${id}/bearbeiten`}>Bearbeiten</Link>
            </Button>
          )}
          {employee.is_active
            ? <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs text-green-800 font-medium"><UserCheck className="h-3.5 w-3.5" />Aktiv</span>
            : <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs text-red-800 font-medium"><UserX className="h-3.5 w-3.5" />Inaktiv</span>}
        </div>
      </div>

      {/* Kennzahlen */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Stunden diesen Monat</p>
            <p className="text-2xl font-bold text-primary">{hoursThisMonth}h</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Urlaub (dieses Jahr)</p>
            <p className="text-2xl font-bold">{vacationUsed} / {vacationTotal} Tage</p>
            <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
              <div className={`h-full rounded-full transition-all ${vacationPct > 80 ? 'bg-red-500' : 'bg-primary'}`} style={{ width: `${vacationPct}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Wochenplan</p>
            <div className="flex gap-1 mt-1">
              {DAY_NAMES.map((d, i) => {
                const ws = employee.work_schedules?.find((w) => w.day_of_week === i);
                return (
                  <span key={i} className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-medium ${ws?.is_working ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {d}
                  </span>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stechuhr */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-5 w-5 text-primary" /> Stechuhr
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            {isClockedIn ? (
              <>
                <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400 font-medium">
                  <div className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse" />
                  Eingestempelt seit {openEntry ? fmtTime(openEntry.clock_in) : '–'}
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <div className="flex items-center gap-1.5">
                    <Label className="text-xs whitespace-nowrap">Pause (Min.)</Label>
                    <Input type="number" className="h-8 w-20" value={breakMin}
                      onChange={(e) => setBreakMin(Number(e.target.value))} min={0} />
                  </div>
                  <Button onClick={clockOut} disabled={clockingOut} variant="outline" className="gap-1.5">
                    {clockingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                    Ausstempeln
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span className="text-sm text-muted-foreground">Nicht eingestempelt</span>
                <Button onClick={clockIn} disabled={clockingIn} className="ml-auto gap-1.5">
                  {clockingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  Einstempeln
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Zeiterfassung */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base">Zeiterfassung</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-8 w-8"
              onClick={() => { if (currentMonth === 1) { setCurrentMonth(12); setCurrentYear((y) => y - 1); } else setCurrentMonth((m) => m - 1); }}>
              ‹
            </Button>
            <span className="text-sm min-w-28 text-center font-medium">
              {new Date(currentYear, currentMonth - 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}
            </span>
            <Button variant="outline" size="icon" className="h-8 w-8"
              onClick={() => { if (currentMonth === 12) { setCurrentMonth(1); setCurrentYear((y) => y + 1); } else setCurrentMonth((m) => m + 1); }}>
              ›
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {entries.length === 0 ? (
            <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">Keine Einträge für diesen Monat</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Datum</TableHead>
                  <TableHead>Von</TableHead>
                  <TableHead>Bis</TableHead>
                  <TableHead>Pause</TableHead>
                  <TableHead>Netto</TableHead>
                  <TableHead>Notiz</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="text-sm">{fmtDate(e.clock_in)}</TableCell>
                    <TableCell className="font-mono text-sm">{fmtTime(e.clock_in)}</TableCell>
                    <TableCell className="font-mono text-sm">{e.clock_out ? fmtTime(e.clock_out) : <span className="text-green-600 font-medium">aktiv</span>}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{e.break_minutes}m</TableCell>
                    <TableCell className="font-semibold text-sm">{e.total_minutes ? fmtMinutes(e.total_minutes) : '–'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-32 truncate">{e.description ?? '–'}</TableCell>
                    <TableCell>
                      {canDeleteTime && (
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteEntry(e.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Abwesenheiten */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Coffee className="h-4 w-4 text-primary" /> Abwesenheiten
          </CardTitle>
          {canManageAbsences && (
            <Button size="sm" variant="outline" onClick={() => setShowAbsenceForm(true)}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Eintragen
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {absences.length === 0 ? (
            <div className="flex items-center justify-center h-20 text-sm text-muted-foreground">Keine Abwesenheiten dieses Jahr</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Typ</TableHead>
                  <TableHead>Von</TableHead>
                  <TableHead>Bis</TableHead>
                  <TableHead>Tage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {absences.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${ABSENCE_COLORS[a.type] ?? 'bg-gray-100 text-gray-700'}`}>
                        {ABSENCE_ICONS[a.type]}
                        {a.type}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{new Date(a.start_date).toLocaleDateString('de-DE')}</TableCell>
                    <TableCell className="text-sm">{new Date(a.end_date).toLocaleDateString('de-DE')}</TableCell>
                    <TableCell className="font-semibold text-sm">{a.days_count}</TableCell>
                    <TableCell>
                      {a.approved
                        ? <span className="inline-flex items-center gap-1 text-xs text-green-700"><CheckCircle className="h-3.5 w-3.5" />Genehmigt</span>
                        : <span className="inline-flex items-center gap-1 text-xs text-amber-600"><XCircle className="h-3.5 w-3.5" />Ausstehend</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {!a.approved && canManageAbsences && (
                          <Button variant="ghost" size="sm" className="text-xs text-green-700 h-7"
                            onClick={() => approveAbsence(a.id)}>Genehmigen</Button>
                        )}
                        {canManageAbsences && (
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                            onClick={() => deleteAbsence(a.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Abwesenheit Dialog */}
      <Dialog open={canManageAbsences && showAbsenceForm} onOpenChange={setShowAbsenceForm}>
        <DialogContent>
          <DialogHeader><DialogTitle>Abwesenheit eintragen</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Typ</Label>
              <Select value={absence.type} onValueChange={(v) => setAbsence((a) => ({ ...a, type: v ?? '' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="urlaub">Urlaub</SelectItem>
                  <SelectItem value="krank">Krank</SelectItem>
                  <SelectItem value="feiertag">Feiertag</SelectItem>
                  <SelectItem value="sonderurlaub">Sonderurlaub</SelectItem>
                  <SelectItem value="sonstiges">Sonstiges</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Von</Label>
                <Input type="date" value={absence.start_date}
                  onChange={(e) => setAbsence((a) => ({ ...a, start_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Bis</Label>
                <Input type="date" value={absence.end_date}
                  onChange={(e) => setAbsence((a) => ({ ...a, end_date: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notiz</Label>
              <Input value={absence.notes}
                onChange={(e) => setAbsence((a) => ({ ...a, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAbsenceForm(false)}>Abbrechen</Button>
            <Button onClick={saveAbsence} disabled={savingAbsence}>
              {savingAbsence ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Speichern
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
