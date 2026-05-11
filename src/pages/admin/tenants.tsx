import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Building2, Search, Eye, PauseCircle, PlayCircle, ChevronLeft, ChevronRight, Plus, Mail, Copy, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface TenantRow {
  id: number;
  name: string;
  slug: string;
  email: string;
  status: 'active' | 'trial' | 'suspended' | 'cancelled' | 'pending';
  created_at: string;
  users_count: number;
  invitation_accepted_at: string | null;
  invitation_expires_at: string | null;
  active_subscription?: {
    status: string;
    billing_cycle: string;
    ends_at: string | null;
    saas_plan: { label: string; name: string };
  };
}

const STATUS_COLORS: Record<string, string> = {
  active:    'bg-emerald-100 text-emerald-700 border-emerald-200',
  trial:     'bg-amber-100 text-amber-700 border-amber-200',
  suspended: 'bg-red-100 text-red-700 border-red-200',
  cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
  pending:   'bg-blue-100 text-blue-700 border-blue-200',
};

const INVITE_FORM = {
  name: '', owner_email: '', phone: '', street: '', city: '',
  country: 'DE', locale: 'de',
};

export default function AdminTenantsPage() {
  const [searchParams] = useSearchParams();
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [status, setStatus] = useState(searchParams.get('status') ?? '');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<typeof INVITE_FORM>({ ...INVITE_FORM });
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  const set = (k: keyof typeof INVITE_FORM) => (v: string | null) =>
    setForm(f => ({ ...f, [k]: v ?? '' }));

  const load = useCallback((page = 1) => {
    setLoading(true);
    const params: Record<string, string> = { page: String(page) };
    if (search) params.search = search;
    if (status) params.status = status;

    api.get('/super-admin/tenants', { params })
      .then(r => {
        setTenants(r.data.data);
        setMeta({ current_page: r.data.current_page, last_page: r.data.last_page, total: r.data.total });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, status]);

  useEffect(() => { load(); }, [load]);

  const handleSuspend = async (id: number, name: string) => {
    await api.post(`/super-admin/tenants/${id}/suspend`);
    toast.success(`"${name}" suspended`);
    load();
  };

  const handleActivate = async (id: number, name: string) => {
    await api.post(`/super-admin/tenants/${id}/activate`);
    toast.success(`"${name}" activated`);
    load();
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await api.post('/super-admin/tenants/invite', form);
      setInviteUrl(res.data.invite_url);
      toast.success(`Einladung an ${form.owner_email} gesendet!`);
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? 'Fehler beim Senden der Einladung';
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  };

  const handleResendInvite = async (id: number, email: string) => {
    try {
      const res = await api.post(`/super-admin/tenants/${id}/resend-invite`);
      toast.success(`Einladung erneut an ${email} gesendet`);
      // Copy invite URL to clipboard
      if (res.data.invite_url) {
        navigator.clipboard.writeText(res.data.invite_url).catch(() => {});
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Fehler');
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-700 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Building2 className="h-4 w-4 text-white/80" />
              <span className="text-xs text-white/70">Plattform-Verwaltung</span>
            </div>
            <h1 className="text-2xl font-black">Werkstätten</h1>
            <p className="text-sm text-white/60 mt-0.5">{meta.total} Werkstätten insgesamt</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setShowCreate(true)}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Neue Werkstatt
          </Button>
        </div>
      </div>

      {/* Invite Dialog */}
      <Dialog open={showCreate} onOpenChange={v => { setShowCreate(v); if (!v) { setForm({ ...INVITE_FORM }); setInviteUrl(null); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Neue Werkstatt einladen</DialogTitle>
          </DialogHeader>

          {inviteUrl ? (
            /* ── Step 2: Invite sent confirmation ── */
            <div className="space-y-4 py-2">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                <Mail className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
                <p className="font-semibold text-emerald-800">Einladung gesendet!</p>
                <p className="text-sm text-emerald-700 mt-1">
                  Eine E-Mail wurde an <strong>{form.owner_email}</strong> gesendet.
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Einladungslink (zum manuellen Teilen)</Label>
                <div className="flex gap-2 mt-1">
                  <Input readOnly value={inviteUrl} className="text-xs font-mono" />
                  <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(inviteUrl); toast.success('Link kopiert'); }}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            /* ── Step 1: Invite form ── */
            <div className="space-y-4 py-2">
              <div>
                <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Werkstatt-Informationen</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Label>Werkstattname *</Label>
                    <Input className="mt-1" placeholder="KFZ Mustermann GmbH" value={form.name} onChange={e => set('name')(e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Label>E-Mail des Inhabers * <span className="text-xs text-muted-foreground">(Einladung wird hierhin gesendet)</span></Label>
                    <Input className="mt-1" type="email" placeholder="inhaber@werkstatt.de" value={form.owner_email} onChange={e => set('owner_email')(e.target.value)} />
                  </div>
                  <div>
                    <Label>Telefon</Label>
                    <Input className="mt-1" placeholder="+49 123 456789" value={form.phone} onChange={e => set('phone')(e.target.value)} />
                  </div>
                  <div>
                    <Label>Stadt</Label>
                    <Input className="mt-1" placeholder="Berlin" value={form.city} onChange={e => set('city')(e.target.value)} />
                  </div>
                  <div>
                    <Label>Sprache</Label>
                    <Select value={form.locale} onValueChange={set('locale')}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="de">Deutsch</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="ar">العربية</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Land</Label>
                    <Select value={form.country} onValueChange={set('country')}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DE">Deutschland</SelectItem>
                        <SelectItem value="AT">Österreich</SelectItem>
                        <SelectItem value="CH">Schweiz</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground bg-blue-50 rounded-lg p-3 border border-blue-100">
                Der Inhaber erhält einen Einladungslink per E-Mail. Er richtet dort sein Passwort ein, wählt einen Tarif und schließt ggf. die Zahlung ab.
              </p>
            </div>
          )}

          <DialogFooter>
            {inviteUrl ? (
              <Button onClick={() => { setShowCreate(false); setForm({ ...INVITE_FORM }); setInviteUrl(null); }}>Fertig</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setShowCreate(false)}>Abbrechen</Button>
                <Button onClick={handleCreate} disabled={creating || !form.name || !form.owner_email}>
                  {creating ? 'Wird gesendet...' : 'Einladung senden'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9 w-64"
            placeholder="Name oder E-Mail suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && load()}
          />
        </div>
        {(['', 'active', 'trial', 'suspended'] as const).map(s => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full text-sm transition ${status === s ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'}`}
          >
            {s === '' ? 'Alle' : s === 'active' ? 'Aktiv' : s === 'trial' ? 'Testphase' : 'Gesperrt'}
          </button>
        ))}
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/30">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Werkstatt</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Tarif</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Benutzer</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Registriert</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Laden...</td></tr>
              ) : tenants.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Keine Werkstätten gefunden.</td></tr>
              ) : tenants.map(t => (
                <tr key={t.id} className="border-b last:border-0 hover:bg-muted/20 transition">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{t.name}</p>
                        <p className="text-xs text-muted-foreground">{t.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[t.status]}`}>
                      {t.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {t.active_subscription?.saas_plan
                      ? <Badge variant="outline">{t.active_subscription.saas_plan.label}</Badge>
                      : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3">{t.users_count}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(t.created_at).toLocaleDateString('de-DE')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Link to={`/admin/tenants/${t.id}`}>
                        <Button variant="ghost" size="sm" className="h-7 px-2">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                      {t.status === 'pending' && !t.invitation_accepted_at ? (
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-blue-600" title="Einladung erneut senden"
                          onClick={() => handleResendInvite(t.id, t.email)}>
                          <RefreshCw className="h-3.5 w-3.5" />
                        </Button>
                      ) : t.status === 'suspended' ? (
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-green-600" onClick={() => handleActivate(t.id, t.name)}>
                          <PlayCircle className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-red-500" onClick={() => handleSuspend(t.id, t.name)}>
                          <PauseCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {meta.last_page > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={meta.current_page === 1} onClick={() => load(meta.current_page - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            Seite {meta.current_page} von {meta.last_page}
          </span>
          <Button variant="outline" size="sm" disabled={meta.current_page === meta.last_page} onClick={() => load(meta.current_page + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
