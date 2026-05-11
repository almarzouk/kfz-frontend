import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { Bell, Mail, RefreshCw, Send } from 'lucide-react';

interface PlatformMessage {
  id: number;
  tenant_id: number | null;
  type: string;
  title: string;
  message: string | null;
  direction: 'in' | 'out';
  sender_name: string | null;
  sender_role: string | null;
  recipient_count: number | null;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

interface TenantOption {
  id: number;
  name: string;
}

function timeFmt(iso: string): string {
  return new Date(iso).toLocaleString('de-DE', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function PlatformMessagesPage() {
  const { user } = useAuthStore();
  const isSuperAdmin = user?.roles?.includes('super-admin') === true;

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<PlatformMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const load = async (tenantId?: string) => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = {};
      if (isSuperAdmin && tenantId) params.tenant_id = Number(tenantId);

      const [msgRes, tenantRes] = await Promise.all([
        api.get('/platform-messages', { params }),
        isSuperAdmin ? api.get('/super-admin/tenants', { params: { per_page: 200 } }) : Promise.resolve({ data: { data: [] } }),
      ]);

      setMessages(msgRes.data.data ?? []);
      setUnreadCount(msgRes.data.unread_count ?? 0);
      setTenants(tenantRes.data.data ?? []);
    } catch {
      toast.error('Nachrichten konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(selectedTenantId || undefined);
  }, [selectedTenantId]);

  const send = async () => {
    if (!title.trim() || !body.trim()) {
      toast.error('Titel und Nachricht sind erforderlich.');
      return;
    }

    if (isSuperAdmin && !selectedTenantId) {
      toast.error('Bitte zuerst einen Workshop auswählen.');
      return;
    }

    setSending(true);
    try {
      await api.post('/platform-messages/send', {
        tenant_id: isSuperAdmin ? Number(selectedTenantId) : undefined,
        title: title.trim(),
        message: body.trim(),
      });
      toast.success('Nachricht gesendet.');
      setTitle('');
      setBody('');
      await load(selectedTenantId || undefined);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Senden fehlgeschlagen.');
    } finally {
      setSending(false);
    }
  };

  const markRead = async (msg: PlatformMessage) => {
    if (msg.read_at) return;
    try {
      await api.put(`/notifications/${msg.id}/read`);
      setMessages((prev) => prev.map((m) => m.id === msg.id ? { ...m, read_at: new Date().toISOString() } : m));
      setUnreadCount((u) => Math.max(0, u - 1));
    } catch {
      // no-op
    }
  };

  const sorted = useMemo(
    () => [...messages].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [messages],
  );

  return (
    <div className="p-6 space-y-6 max-w-screen-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Mail className="h-6 w-6 text-primary" /> Plattform-Nachrichten
          </h1>
          <p className="text-sm text-muted-foreground">
            Nicht in Echtzeit: Nachrichten erscheinen als Benachrichtigungen für beide Seiten.
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => load(selectedTenantId || undefined)}>
          <RefreshCw className="h-4 w-4" /> Aktualisieren
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Neue Nachricht</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isSuperAdmin && (
              <div>
                <Label>Workshop</Label>
                <Select value={selectedTenantId} onValueChange={(v) => setSelectedTenantId(v ?? '')}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Workshop wählen" /></SelectTrigger>
                  <SelectContent>
                    {tenants.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>Betreff</Label>
              <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Betreff" />
            </div>

            <div>
              <Label>Nachricht</Label>
              <Textarea className="mt-1 min-h-[150px]" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Nachricht eingeben..." />
            </div>

            <Button className="w-full gap-2" onClick={send} disabled={sending}>
              <Send className="h-4 w-4" /> {sending ? 'Senden...' : 'Senden'}
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" /> Posteingang
            </CardTitle>
            <Badge variant="secondary">{unreadCount} ungelesen</Badge>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Laden...</p>
            ) : sorted.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Noch keine Nachrichten.</p>
            ) : (
              <div className="space-y-2 max-h-[560px] overflow-auto pr-1">
                {sorted.map((m) => {
                  const incoming = m.direction !== 'out';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => markRead(m)}
                      className={`w-full text-left rounded-lg border p-3 transition-colors ${
                        m.read_at ? 'bg-background hover:bg-muted/40' : 'bg-blue-50/50 hover:bg-blue-50 border-blue-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{m.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {incoming ? `Von: ${m.sender_name ?? 'System'}` : 'Gesendet'}
                            {m.sender_role ? ` (${m.sender_role})` : ''}
                          </p>
                        </div>
                        <Badge variant={incoming ? 'secondary' : 'outline'}>
                          {incoming ? 'Eingang' : 'Ausgang'}
                        </Badge>
                      </div>
                      {m.message && (
                        <p className="text-sm mt-2 whitespace-pre-wrap line-clamp-4">{m.message}</p>
                      )}
                      <p className="text-[11px] text-muted-foreground mt-2">{timeFmt(m.created_at)}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
