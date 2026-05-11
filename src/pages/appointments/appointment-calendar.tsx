import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Clock,
  User,
  Car,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Appointment } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const TYPE_COLORS: Record<string, string> = {
  inspektion:   'bg-blue-100 border-blue-300 text-blue-800',
  reparatur:    'bg-orange-100 border-orange-300 text-orange-800',
  tuev:         'bg-red-100 border-red-300 text-red-800',
  beratung:     'bg-violet-100 border-violet-300 text-violet-800',
  reifenwechsel:'bg-emerald-100 border-emerald-300 text-emerald-800',
  sonstiges:    'bg-slate-100 border-slate-300 text-slate-800',
};

const TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev: 'TÜV',
  beratung: 'Beratung', reifenwechsel: 'Reifenwechsel', sonstiges: 'Sonstiges',
};

const STATUS_STYLES: Record<string, string> = {
  geplant:          'bg-blue-100 text-blue-700',
  bestaetigt:       'bg-emerald-100 text-emerald-700',
  erschienen:       'bg-emerald-200 text-emerald-800',
  nicht_erschienen: 'bg-red-100 text-red-700',
  storniert:        'bg-slate-100 text-slate-500 line-through',
};

const STATUS_LABELS: Record<string, string> = {
  geplant: 'Geplant', bestaetigt: 'Bestätigt', erschienen: 'Erschienen',
  nicht_erschienen: 'Nicht erschienen', storniert: 'Storniert',
};

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const HOURS = Array.from({ length: 12 }, (_, i) => i + 7); // 07:00–18:00

/** Returns YYYY-MM-DD in LOCAL timezone (avoids UTC offset issues) */
function toLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function fmt(date: Date, locale = 'de-DE', opts: Intl.DateTimeFormatOptions = {}) {
  return date.toLocaleDateString(locale, opts);
}

function fmtTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

type ViewMode = 'week' | 'list';

export default function AppointmentsPage() {
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const [currentWeek, setCurrentWeek] = useState(() => {
    // Support ?date=YYYY-MM-DD to jump to the correct week (e.g. from notifications)
    const dateParam = searchParams.get('date');
    return startOfWeek(dateParam ? new Date(dateParam) : new Date());
  });
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewMode>('week');
  const [statusFilter, setStatusFilter] = useState('alle');
  const [workload, setWorkload] = useState<Record<string, number>>({});
  const canCreate = hasPermission(user?.permissions, 'termine', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'termine', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'termine', 'loeschen');

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));
  const weekFrom = toLocalDate(currentWeek) + ' 00:00:00';
  const weekTo = toLocalDate(addDays(currentWeek, 6)) + ' 23:59:59';

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { all: 'true', from: weekFrom, to: weekTo };
      if (statusFilter !== 'alle') params.status = statusFilter;
      const res = await api.get('/appointments', { params });
      setAppointments(res.data.data ?? []);
    } catch {
      toast.error('Fehler beim Laden der Termine.');
    } finally {
      setLoading(false);
    }
  }, [weekFrom, weekTo, statusFilter]);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  useEffect(() => {
    const from = toLocalDate(currentWeek);
    const to = toLocalDate(addDays(currentWeek, 6));
    api.get('/appointments/workload', { params: { date_from: from, date_to: to } })
      .then((res) => setWorkload(res.data.data ?? {}))
      .catch(() => {});
  }, [currentWeek]);

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    if (!confirm('Termin wirklich löschen?')) return;
    try {
      await api.delete(`/appointments/${id}`);
      toast.success('Termin gelöscht.');
      fetchAppointments();
    } catch {
      toast.error('Fehler beim Löschen.');
    }
  };

  const getAppointmentsForDay = (day: Date) => {
    const dayStr = toLocalDate(day);
    return appointments.filter((a) => toLocalDate(new Date(a.start_datetime)) === dayStr);
  };

  const isToday = (day: Date) => {
    const today = new Date();
    return toLocalDate(day) === toLocalDate(today);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Terminkalender</h1>
          <p className="text-sm text-muted-foreground">
            {fmt(currentWeek, 'de-DE', { day: 'numeric', month: 'long' })} –{' '}
            {fmt(addDays(currentWeek, 6), 'de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={(v) => { if (!v) return; setStatusFilter(v); }}>
            <SelectTrigger className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alle">Alle Status</SelectItem>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex rounded-lg border overflow-hidden">
            <button
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${view === 'week' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              onClick={() => setView('week')}
            >
              Woche
            </button>
            <button
              className={`px-3 py-1.5 text-sm font-medium transition-colors ${view === 'list' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              onClick={() => setView('list')}
            >
              Liste
            </button>
          </div>
          <Button variant="outline" size="icon" onClick={() => setCurrentWeek(startOfWeek(new Date()))}>
            <CalendarDays className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => setCurrentWeek((w) => addDays(w, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => setCurrentWeek((w) => addDays(w, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {canCreate && (
            <Button asChild>
              <Link to="/termine/neu">
                <Plus className="mr-2 h-4 w-4" />
                Neuer Termin
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Week View */}
      {view === 'week' && (
        <div className="rounded-xl border bg-background shadow-sm overflow-hidden">
          {/* Day Headers */}
          <div className="grid grid-cols-8 border-b bg-muted/30">
            <div className="col-span-1 border-r px-3 py-3">
              <span className="text-xs font-semibold text-muted-foreground">Uhrzeit</span>
            </div>
            {weekDays.map((day, i) => (
              <div
                key={i}
                className={`border-r last:border-r-0 px-2 py-3 text-center ${isToday(day) ? 'bg-primary/10' : ''}`}
              >
                <p className={`text-xs font-semibold uppercase tracking-wide ${isToday(day) ? 'text-primary' : 'text-muted-foreground'}`}>
                  {WEEKDAYS[i]}
                </p>
                <p className={`text-lg font-bold mt-0.5 ${isToday(day) ? 'text-primary' : ''}`}>
                  {day.getDate()}
                </p>
                {(() => {
                  const cnt = workload[toLocalDate(day)] ?? getAppointmentsForDay(day).length;
                  if (cnt === 0) return null;
                  const dotColor = cnt >= 6 ? 'bg-red-500' : cnt >= 4 ? 'bg-amber-500' : 'bg-emerald-500';
                  return (
                    <div className="flex justify-center items-center gap-0.5 mt-1">
                      {[...Array(Math.min(cnt, 5))].map((_, k) => (
                        <span key={k} className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                      ))}
                      {cnt > 5 && <span className={`text-[9px] font-bold ${cnt >= 6 ? 'text-red-500' : 'text-amber-500'}`}>+</span>}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>

          {/* Time Grid */}
          <div className="overflow-y-auto max-h-[600px]">
            {HOURS.map((hour) => (
              <div key={hour} className="grid grid-cols-8 border-b last:border-b-0 min-h-[72px]">
                <div className="col-span-1 border-r px-3 py-2">
                  <span className="text-xs text-muted-foreground font-mono">
                    {String(hour).padStart(2, '0')}:00
                  </span>
                </div>
                {weekDays.map((day, di) => {
                  const dayAppts = getAppointmentsForDay(day).filter((a) => {
                    const h = new Date(a.start_datetime).getHours();
                    return h === hour;
                  });
                  return (
                    <div key={di} className={`border-r last:border-r-0 px-1 py-1 space-y-1 ${isToday(day) ? 'bg-primary/5' : 'hover:bg-muted/20'}`}>
                      {dayAppts.map((appt) => (
                        <Link
                          key={appt.id}
                          to={`/termine/${appt.id}`}
                          className={`block rounded-lg border px-2 py-1.5 text-xs font-medium transition-opacity hover:opacity-80 ${TYPE_COLORS[appt.type] ?? 'bg-slate-100 border-slate-300 text-slate-800'} ${appt.status === 'storniert' ? 'opacity-50' : ''}`}
                        >
                          <p className="font-semibold truncate">{fmtTime(appt.start_datetime)}</p>
                          <p className="truncate">{appt.title}</p>
                          {appt.customer && (
                            <p className="truncate opacity-75">{appt.customer.first_name} {appt.customer.last_name}</p>
                          )}
                        </Link>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List View */}
      {view === 'list' && (
        <div className="space-y-3">
          {loading ? (
            <p className="text-center py-10 text-muted-foreground">Laden...</p>
          ) : appointments.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                Keine Termine in dieser Woche gefunden.
              </CardContent>
            </Card>
          ) : (
            weekDays.map((day) => {
              const dayAppts = getAppointmentsForDay(day);
              if (dayAppts.length === 0) return null;
              return (
                <div key={toLocalDate(day)}>
                  <div className={`flex items-center gap-2 mb-2 ${isToday(day) ? 'text-primary' : 'text-foreground'}`}>
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold ${isToday(day) ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                      {day.getDate()}
                    </div>
                    <span className="text-sm font-semibold">
                      {fmt(day, 'de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
                    </span>
                  </div>
                  <div className="space-y-2 pl-9">
                    {dayAppts.map((appt) => (
                      <Card key={appt.id} className="border-0 shadow-sm ring-1 ring-border/50">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className={`mt-0.5 rounded-lg px-2 py-1 text-xs font-semibold border ${TYPE_COLORS[appt.type]}`}>
                                {TYPE_LABELS[appt.type]}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{appt.title}</p>
                                <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {fmtTime(appt.start_datetime)} – {fmtTime(appt.end_datetime)}
                                  </span>
                                  {appt.customer && (
                                    <span className="flex items-center gap-1">
                                      <User className="h-3 w-3" />
                                      {appt.customer.first_name} {appt.customer.last_name}
                                    </span>
                                  )}
                                  {appt.vehicle && (
                                    <span className="flex items-center gap-1">
                                      <Car className="h-3 w-3" />
                                      {appt.vehicle.license_plate}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLES[appt.status]}`}>
                                {STATUS_LABELS[appt.status]}
                              </span>
                              <Button variant="ghost" size="sm" asChild>
                                <Link to={`/termine/${appt.id}`}>Details</Link>
                              </Button>
                              {canEdit && (
                                <Button variant="ghost" size="sm" asChild>
                                  <Link to={`/termine/${appt.id}/bearbeiten`}>Bearbeiten</Link>
                                </Button>
                              )}
                              {canDelete && (
                                <button
                                  onClick={() => handleDelete(appt.id)}
                                  className="text-xs text-destructive hover:underline"
                                >
                                  Löschen
                                </button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {Object.entries(TYPE_LABELS).map(([key, label]) => (
          <div key={key} className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${TYPE_COLORS[key]}`}>
            <span className="h-2 w-2 rounded-full bg-current opacity-60" />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}
