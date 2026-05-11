import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Megaphone, RefreshCw, Send, AlertTriangle, Info, Zap, CheckCircle2, Users,
} from 'lucide-react';
import { toast } from 'sonner';

interface Announcement {
  id: number;
  title: string;
  body: string;
  created_at: string;
  data: {
    severity: 'info' | 'warning' | 'critical';
    target: 'all' | 'active' | 'trial';
    sent_to?: number;
    sent_at?: string;
    sent_by?: string;
  };
}

const SEVERITY_STYLES: Record<string, { label: string; badge: string; icon: React.ElementType; border: string }> = {
  info:     { label: 'Info',     badge: 'bg-blue-100 text-blue-700 border-blue-200',    icon: Info,          border: 'border-l-blue-400' },
  warning:  { label: 'Warnung',  badge: 'bg-amber-100 text-amber-700 border-amber-200', icon: AlertTriangle, border: 'border-l-amber-400' },
  critical: { label: 'Kritisch', badge: 'bg-red-100 text-red-700 border-red-200',       icon: Zap,           border: 'border-l-red-500' },
};

const TARGET_LABELS: Record<string, string> = {
  all:    'Alle Tenants',
  active: 'Nur Aktive',
  trial:  'Nur Trials',
};

const EMPTY_FORM = { title: '', body: '', severity: 'info', target: 'all' };

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const loadAnnouncements = () => {
    setLoading(true);
    api.get('/super-admin/announcements')
      .then(r => setAnnouncements(r.data.data ?? []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadAnnouncements(); }, []);

  const handleSend = async () => {
    if (!form.title.trim() || !form.body.trim()) {
      toast.error('Bitte Titel und Nachricht ausfüllen.');
      return;
    }
    setSending(true);
    try {
      const res = await api.post('/super-admin/announcements', form);
      toast.success(`Ankündigung gesendet an ${res.data.sent_to} Benutzer.`);
      setForm({ ...EMPTY_FORM });
      loadAnnouncements();
    } catch {
      toast.error('Fehler beim Senden.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Megaphone className="h-4 w-4 text-white/80" />
              <span className="text-xs text-white/70">Platform-Benachrichtigungen</span>
            </div>
            <h1 className="text-2xl font-black">Ankündigungen</h1>
            <p className="text-sm text-white/60 mt-0.5">Nachrichten an alle oder bestimmte Workshop-Besitzer senden</p>
          </div>
          <Button size="sm" variant="ghost" onClick={loadAnnouncements}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">

        {/* Compose Panel */}
        <Card className="lg:col-span-2 border-border/50 shadow-sm h-fit">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold">
              <Send className="h-4 w-4 text-primary" /> Neue Ankündigung
            </div>
            <Separator />

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Titel *</Label>
              <Input placeholder="z.B. Wartungsarbeiten am 15. April"
                value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Nachricht *</Label>
              <Textarea placeholder="Nachrichtentext..."
                rows={5} value={form.body}
                onChange={e => setForm(f => ({ ...f, body: e.target.value }))} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Dringlichkeit</Label>
                <Select value={form.severity} onValueChange={v => v && setForm(f => ({ ...f, severity: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">Info</SelectItem>
                    <SelectItem value="warning">Warnung</SelectItem>
                    <SelectItem value="critical">Kritisch</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Zielgruppe</Label>
                <Select value={form.target} onValueChange={v => v && setForm(f => ({ ...f, target: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Tenants</SelectItem>
                    <SelectItem value="active">Nur Aktive</SelectItem>
                    <SelectItem value="trial">Nur Trials</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Preview */}
            {(form.title || form.body) && (
              <div className={`rounded-lg border-l-4 p-3 bg-muted/50 space-y-1 ${SEVERITY_STYLES[form.severity]?.border ?? ''}`}>
                <p className="text-xs font-semibold text-muted-foreground uppercase">Vorschau</p>
                <p className="text-sm font-semibold">{form.title || '—'}</p>
                <p className="text-xs text-muted-foreground">{form.body || '—'}</p>
              </div>
            )}

            <Button className="w-full gap-2" onClick={handleSend} disabled={sending}>
              {sending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {sending ? 'Wird gesendet...' : 'Ankündigung senden'}
            </Button>

            <p className="text-[11px] text-muted-foreground text-center">
              Wird als Benachrichtigung bei allen Admin-Benutzern der Zielgruppe angezeigt.
            </p>
          </CardContent>
        </Card>

        {/* History */}
        <div className="lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Verlauf</p>
            <Badge variant="secondary" className="text-xs">{announcements.length} Einträge</Badge>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <RefreshCw className="h-5 w-5 animate-spin mr-2" /> Laden...
            </div>
          ) : announcements.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                <Megaphone className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Noch keine Ankündigungen gesendet.</p>
              </CardContent>
            </Card>
          ) : announcements.map((a) => {
            const sev = SEVERITY_STYLES[a.data?.severity ?? 'info'] ?? SEVERITY_STYLES.info;
            const SevIcon = sev.icon;
            return (
              <Card key={a.id} className={`border-border/50 shadow-sm border-l-4 ${sev.border}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${sev.badge}`}>
                      <SevIcon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm">{a.title}</p>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${sev.badge}`}>
                          {sev.label}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-slate-50 text-slate-600">
                          <Users className="h-2.5 w-2.5 mr-1" />
                          {TARGET_LABELS[a.data?.target ?? 'all'] ?? a.data?.target}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{a.body}</p>
                      <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                        {a.data?.sent_to !== undefined && (
                          <span className="flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                            {a.data.sent_to} Empfänger
                          </span>
                        )}
                        {a.data?.sent_by && <span>von {a.data.sent_by}</span>}
                        <span className="ml-auto">
                          {new Date(a.created_at).toLocaleDateString('de-DE', {
                            day: '2-digit', month: 'short', year: '2-digit',
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
