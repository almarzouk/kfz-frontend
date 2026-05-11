import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Timer, Play, Square, Plus, Trash2, Loader2, CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

interface TimeEntry {
  id: number;
  phase: string;
  description: string | null;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number | null;
  user: { id: number; name: string };
}

interface Props {
  orderId: number;
  canEdit: boolean;
}

const PHASES: { value: string; label: string; color: string }[] = [
  { value: 'diagnose',   label: 'Diagnose',   color: 'text-indigo-600 bg-indigo-50' },
  { value: 'reparatur',  label: 'Reparatur',  color: 'text-orange-600 bg-orange-50' },
  { value: 'montage',    label: 'Montage',    color: 'text-blue-600 bg-blue-50' },
  { value: 'test',       label: 'Abschlusstest', color: 'text-emerald-600 bg-emerald-50' },
  { value: 'sonstiges',  label: 'Sonstiges',  color: 'text-slate-600 bg-slate-50' },
];

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} Min.`;
  return `${h}h ${m > 0 ? m + 'Min.' : ''}`.trim();
}

function LiveTimer({ startedAt }: { startedAt: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = new Date(startedAt).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  return (
    <span className="font-mono text-sm font-semibold text-orange-600">
      {h > 0 ? `${String(h).padStart(2,'0')}:` : ''}
      {String(m).padStart(2,'0')}:{String(s).padStart(2,'0')}
    </span>
  );
}

export default function OrderTimeTracker({ orderId, canEdit }: Props) {
  const [entries, setEntries]             = useState<TimeEntry[]>([]);
  const [totalMinutes, setTotalMinutes]   = useState(0);
  const [estimatedMinutes, setEstimated]  = useState<number | null>(null);
  const [loading, setLoading]             = useState(true);
  const [running, setRunning]             = useState<TimeEntry | null>(null);

  const [showStart, setShowStart]         = useState(false);
  const [showManual, setShowManual]       = useState(false);
  const [startPhase, setStartPhase]       = useState('reparatur');
  const [startDesc, setStartDesc]         = useState('');
  const [manualPhase, setManualPhase]     = useState('reparatur');
  const [manualDesc, setManualDesc]       = useState('');
  const [manualDate, setManualDate]       = useState(new Date().toISOString().slice(0,16));
  const [manualDur, setManualDur]         = useState('60');
  const [editEst, setEditEst]             = useState(false);
  const [estInput, setEstInput]           = useState('');
  const [saving, setSaving]               = useState(false);
  const [stopping, setStopping]           = useState(false);

  const load = useCallback(() => {
    api.get(`/orders/${orderId}/time-entries`)
      .then(res => {
        setEntries(res.data.entries ?? []);
        setTotalMinutes(res.data.total_minutes ?? 0);
        setEstimated(res.data.estimated_minutes ?? null);
        const open = (res.data.entries ?? []).find((e: TimeEntry) => !e.ended_at);
        setRunning(open ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  const handleStart = async () => {
    setSaving(true);
    try {
      await api.post(`/orders/${orderId}/time-entries/start`, {
        phase: startPhase, description: startDesc || null,
      });
      toast.success('Timer gestartet.');
      setShowStart(false);
      setStartDesc('');
      load();
    } catch {
      toast.error('Fehler beim Starten.');
    } finally { setSaving(false); }
  };

  const handleStop = async (entry: TimeEntry) => {
    setStopping(true);
    try {
      await api.post(`/orders/${orderId}/time-entries/${entry.id}/stop`);
      toast.success('Timer gestoppt.');
      load();
    } catch {
      toast.error('Fehler beim Stoppen.');
    } finally { setStopping(false); }
  };

  const handleManual = async () => {
    setSaving(true);
    try {
      await api.post(`/orders/${orderId}/time-entries`, {
        phase: manualPhase, description: manualDesc || null,
        started_at: manualDate, duration_minutes: Number(manualDur),
      });
      toast.success('Zeiteintrag hinzugefügt.');
      setShowManual(false);
      setManualDesc(''); setManualDur('60');
      load();
    } catch {
      toast.error('Fehler beim Speichern.');
    } finally { setSaving(false); }
  };

  const handleDelete = async (entryId: number) => {
    if (!confirm('Eintrag löschen?')) return;
    try {
      await api.delete(`/orders/${orderId}/time-entries/${entryId}`);
      toast.success('Gelöscht.');
      load();
    } catch { toast.error('Fehler.'); }
  };

  const handleSaveEstimate = async () => {
    const val = parseInt(estInput);
    if (isNaN(val) || val < 0) return;
    try {
      await api.put(`/orders/${orderId}/estimated-minutes`, { estimated_minutes: val });
      setEstimated(val);
      setEditEst(false);
      toast.success('Schätzung gespeichert.');
    } catch { toast.error('Fehler.'); }
  };

  const phaseColor = (p: string) => PHASES.find(x => x.value === p)?.color ?? 'text-slate-600 bg-slate-50';
  const phaseLabel = (p: string) => PHASES.find(x => x.value === p)?.label ?? p;

  const efficiency = estimatedMinutes && totalMinutes > 0
    ? Math.round((estimatedMinutes / totalMinutes) * 100)
    : null;

  if (loading) return (
    <Card>
      <CardContent className="py-10 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </CardContent>
    </Card>
  );

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Timer className="h-4 w-4" />
              Zeiterfassung
            </CardTitle>
            {canEdit && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setShowManual(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Manuell
                </Button>
                {running ? (
                  <Button size="sm" variant="destructive" onClick={() => handleStop(running)} disabled={stopping}>
                    {stopping ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Square className="h-3.5 w-3.5 mr-1" />}
                    Stoppen
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setShowStart(true)}>
                    <Play className="h-3.5 w-3.5 mr-1" /> Timer starten
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">

          {/* Summary Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-muted/50 p-3 text-center">
              <p className="text-xl font-bold">{formatDuration(totalMinutes)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Erfasst</p>
            </div>
            <div className="rounded-lg bg-muted/50 p-3 text-center">
              {editEst ? (
                <div className="flex gap-1 items-center">
                  <Input
                    type="number" min={0} value={estInput}
                    onChange={e => setEstInput(e.target.value)}
                    className="h-7 text-center text-xs p-1"
                    placeholder="Min."
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveEstimate(); }}
                  />
                  <Button size="sm" className="h-7 px-2" onClick={handleSaveEstimate}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <button className="w-full" onClick={() => { setEstInput(String(estimatedMinutes ?? '')); setEditEst(true); }}>
                  <p className="text-xl font-bold">
                    {estimatedMinutes ? formatDuration(estimatedMinutes) : <span className="text-muted-foreground text-sm">–</span>}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Schätzung</p>
                </button>
              )}
            </div>
            <div className={cn('rounded-lg p-3 text-center', efficiency === null ? 'bg-muted/50' : efficiency >= 100 ? 'bg-red-50' : 'bg-emerald-50')}>
              <p className={cn('text-xl font-bold', efficiency === null ? '' : efficiency >= 100 ? 'text-red-600' : 'text-emerald-600')}>
                {efficiency !== null ? `${efficiency}%` : '–'}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Effizienz</p>
            </div>
          </div>

          {/* Running Entry */}
          {running && (
            <div className="flex items-center gap-3 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3">
              <div className="h-2.5 w-2.5 rounded-full bg-orange-500 animate-pulse" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-orange-800">Timer läuft — {phaseLabel(running.phase)}</p>
                {running.description && <p className="text-xs text-orange-700 truncate">{running.description}</p>}
              </div>
              <LiveTimer startedAt={running.started_at} />
            </div>
          )}

          {/* Efficiency bar */}
          {estimatedMinutes && totalMinutes > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Fortschritt</span>
                <span>{Math.min(100, Math.round((totalMinutes / estimatedMinutes) * 100))}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all', totalMinutes > estimatedMinutes ? 'bg-red-500' : 'bg-emerald-500')}
                  style={{ width: `${Math.min(100, (totalMinutes / estimatedMinutes) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Entries List */}
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Noch keine Zeiteinträge vorhanden.
            </p>
          ) : (
            <div className="space-y-2">
              {entries.map(entry => (
                <div key={entry.id} className="flex items-center gap-3 rounded-lg border bg-background px-3 py-2.5">
                  <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full shrink-0', phaseColor(entry.phase))}>
                    {phaseLabel(entry.phase)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{entry.description ?? <span className="text-muted-foreground">–</span>}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(entry.started_at).toLocaleString('de-DE', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })}
                      {' · '}{entry.user?.name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {entry.ended_at && entry.duration_minutes ? (
                      <span className="text-sm font-semibold">{formatDuration(entry.duration_minutes)}</span>
                    ) : (
                      <LiveTimer startedAt={entry.started_at} />
                    )}
                  </div>
                  {canEdit && (
                    <button onClick={() => handleDelete(entry.id)} className="text-muted-foreground hover:text-destructive ml-1">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Phase Summary */}
          {entries.length > 1 && (() => {
            const byPhase: Record<string, number> = {};
            entries.forEach(e => {
              if (e.duration_minutes) {
                byPhase[e.phase] = (byPhase[e.phase] ?? 0) + e.duration_minutes;
              }
            });
            return (
              <div className="pt-2 border-t">
                <p className="text-xs text-muted-foreground mb-2 font-medium">Nach Phase</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(byPhase).map(([phase, mins]) => (
                    <span key={phase} className={cn('text-xs px-2 py-1 rounded-full font-medium', phaseColor(phase))}>
                      {phaseLabel(phase)}: {formatDuration(mins)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* Start Timer Dialog */}
      <Dialog open={showStart} onOpenChange={setShowStart}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Timer starten</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Phase *</Label>
              <Select value={startPhase} onValueChange={(v) => setStartPhase(v ?? '')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PHASES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Beschreibung</Label>
              <Input placeholder="Was wird gemacht?" value={startDesc} onChange={e => setStartDesc(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStart(false)}>Abbrechen</Button>
            <Button onClick={handleStart} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              Starten
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual Entry Dialog */}
      <Dialog open={showManual} onOpenChange={setShowManual}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Zeiteintrag manuell hinzufügen</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Phase *</Label>
              <Select value={manualPhase} onValueChange={(v) => setManualPhase(v ?? '')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PHASES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Beschreibung</Label>
              <Input value={manualDesc} onChange={e => setManualDesc(e.target.value)} placeholder="Optional" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Startzeit *</Label>
                <Input type="datetime-local" value={manualDate} onChange={e => setManualDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Dauer (Minuten) *</Label>
                <Input type="number" min={1} value={manualDur} onChange={e => setManualDur(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowManual(false)}>Abbrechen</Button>
            <Button onClick={handleManual} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Hinzufügen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
