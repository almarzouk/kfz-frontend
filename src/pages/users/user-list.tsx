import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Users, Plus, Search, Loader2, UserCheck, UserX, Trash2, AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';

interface UserRow {
  id: number;
  name: string;
  email: string;
  phone?: string;
  is_active: boolean;
  last_login_at?: string;
  created_at: string;
  roles: string[];
}

const ROLE_LABELS: Record<string, string> = {
  'super-admin': 'Super-Admin',
  admin: 'Admin',
  werkstattleiter: 'Werkstattleiter',
  mechaniker: 'Mechaniker',
  empfang: 'Empfang',
  buchhalter: 'Buchhalter',
  kunde: 'Kunde',
};

const ROLE_COLORS: Record<string, string> = {
  'super-admin': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  admin: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  werkstattleiter: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
  mechaniker: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  empfang: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  buchhalter: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  kunde: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200',
};

export default function UserListPage() {
  const { user: authUser } = useAuthStore();
  // Block user creation when tenant account is not active (suspended, cancelled, pending, etc.)
  const tenantStatus = (authUser as any)?.tenant_status as string | undefined;
  const isAccountActive = !tenantStatus || tenantStatus === 'active' || tenantStatus === 'trial';

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [addDialog, setAddDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '', email: '', password: '', password_confirmation: '',
    phone: '', role: 'empfang', is_active: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, per_page: 15 };
      if (search) params.search = search;
      if (roleFilter !== 'all') params.role = roleFilter;
      const r = await api.get('/users', { params });
      setUsers(r.data.users.data);
      setLastPage(r.data.users.last_page);
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter]);

  useEffect(() => { load(); }, [load]);

  const toggleActive = async (user: UserRow) => {
    try {
      await api.post(`/users/${user.id}/toggle-active`);
      toast.success(user.is_active ? 'Benutzer deaktiviert.' : 'Benutzer aktiviert.');
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    }
  };

  const handleAdd = async () => {
    setSaving(true);
    try {
      await api.post('/users', form);
      toast.success('Benutzer erstellt.');
      setAddDialog(false);
      setForm({ name: '', email: '', password: '', password_confirmation: '', phone: '', role: 'empfang', is_active: true });
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler beim Erstellen.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/users/${deleteId}`);
      toast.success('Benutzer gelöscht.');
      setDeleteId(null);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Benutzerverwaltung</h1>
          <p className="text-muted-foreground text-sm">Systembenutzer verwalten</p>
        </div>
        <Button onClick={() => setAddDialog(true)} disabled={!isAccountActive}>
          <Plus className="h-4 w-4 mr-2" /> Benutzer hinzufügen
        </Button>
      </div>

      {/* Account not active warning */}
      {!isAccountActive && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">Konto nicht aktiv</p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              Ihr Konto ist derzeit {tenantStatus === 'suspended' ? 'gesperrt' : tenantStatus === 'cancelled' ? 'gekündigt' : 'nicht aktiviert'}.
              Das Hinzufügen neuer Benutzer ist erst nach Aktivierung möglich. Bitte kontaktieren Sie den Administrator.
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Name, E-Mail…" className="pl-9"
              value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select value={roleFilter} onValueChange={(v) => { if (!v) return; setRoleFilter(v); setPage(1); }}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle Rollen</SelectItem>
              {Object.entries(ROLE_LABELS).map(([k, l]) => (
                <SelectItem key={k} value={k}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <Users className="h-10 w-10 opacity-20" />
              <p className="text-sm">Keine Benutzer gefunden</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>E-Mail</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Letzter Login</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{user.email}</TableCell>
                    <TableCell>
                      {user.roles.length > 0 ? (
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_COLORS[user.roles[0]] ?? 'bg-gray-100 text-gray-700'}`}>
                          {ROLE_LABELS[user.roles[0]] ?? user.roles[0]}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">–</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {user.is_active ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-green-500" /> Aktiv
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-red-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Inaktiv
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {user.last_login_at ? new Date(user.last_login_at).toLocaleDateString('de-DE') : '–'}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" title={user.is_active ? 'Deaktivieren' : 'Aktivieren'}
                          onClick={() => toggleActive(user)}>
                          {user.is_active
                            ? <UserX className="h-4 w-4 text-orange-500" />
                            : <UserCheck className="h-4 w-4 text-green-600" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive"
                          onClick={() => setDeleteId(user.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {lastPage > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
          <span className="text-sm text-muted-foreground">Seite {page} / {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Neuer Benutzer</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1">
                <Label>Name *</Label>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>E-Mail *</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Passwort *</Label>
                <Input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Passwort bestätigen *</Label>
                <Input type="password" value={form.password_confirmation} onChange={(e) => setForm((f) => ({ ...f, password_confirmation: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Telefon</Label>
                <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Rolle *</Label>
                <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v ?? '' }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(ROLE_LABELS).map(([k, l]) => (
                      <SelectItem key={k} value={k}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>Abbrechen</Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Erstellen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Benutzer löschen?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Dieser Benutzer wird dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Abbrechen</Button>
            <Button className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleDelete}>Löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
