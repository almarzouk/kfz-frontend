import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, ChevronLeft, ChevronRight, Trash2, Users, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface UserRow {
  id: number;
  name: string;
  email: string;
  created_at: string;
  tenant_id: number | null;
  tenant: {
    id: number;
    name: string;
    status: string;
    active_subscription?: {
      saas_plan?: { label: string; name: string };
    };
  } | null;
  roles: { name: string }[];
}

const ROLE_COLORS: Record<string, string> = {
  'super-admin':    'bg-red-100 text-red-800',
  'admin':          'bg-purple-100 text-purple-800',
  'werkstattleiter':'bg-blue-100 text-blue-800',
  'mechaniker':     'bg-amber-100 text-amber-800',
  'buchhalter':     'bg-green-100 text-green-800',
  'rezeptionist':   'bg-cyan-100 text-cyan-800',
};

interface Tenant { id: number; name: string }

export default function AdminUsersPage() {
  const [users, setUsers]   = useState<UserRow[]>([]);
  const [meta, setMeta]     = useState({ current_page: 1, last_page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [tenantFilter, setTenantFilter] = useState('');
  const [roleFilter, setRoleFilter]     = useState('');
  const [page, setPage]     = useState(1);
  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Load tenant list for filter dropdown
  useEffect(() => {
    api.get('/super-admin/tenants', { params: { per_page: 100 } })
      .then(r => setTenants(r.data.data ?? []))
      .catch(() => {});
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const params: Record<string, string | number> = { page };
    if (search)       params.search    = search;
    if (tenantFilter) params.tenant_id = tenantFilter;
    if (roleFilter)   params.role      = roleFilter;
    api.get('/super-admin/users', { params })
      .then(r => {
        setUsers(r.data.data ?? []);
        setMeta({ current_page: r.data.current_page, last_page: r.data.last_page, total: r.data.total });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page, search, tenantFilter, roleFilter]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await api.delete(`/super-admin/users/${deleteId}`);
      toast.success('Benutzer gelöscht.');
      setDeleteId(null);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Fehler beim Löschen.');
    } finally {
      setDeleting(false);
    }
  };

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    load();
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Users className="h-4 w-4 text-white/80" />
              <span className="text-xs text-white/70">Plattform-Verwaltung</span>
            </div>
            <h1 className="text-2xl font-black">Benutzer</h1>
            <p className="text-sm text-white/60 mt-0.5">Vertragsnutzer mit zugeordneter Werkstatt &mdash; {meta.total.toLocaleString()} gesamt</p>
          </div>
          <Button variant="ghost" size="sm" onClick={load}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={applySearch} className="flex flex-wrap gap-3 items-end">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Name oder E-Mail suchen..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="pl-9"
              />
            </div>
            <Select value={tenantFilter || 'alle'} onValueChange={v => { setTenantFilter(!v || v === 'alle' ? '' : v); setPage(1); }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Alle Workshops" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Workshops</SelectItem>
                {tenants.map(t => (
                  <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={roleFilter || 'alle'} onValueChange={v => { setRoleFilter(!v || v === 'alle' ? '' : v); setPage(1); }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Alle Rollen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Rollen</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="werkstattleiter">Werkstattleiter</SelectItem>
              </SelectContent>
            </Select>
          </form>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Laden...</div>
          ) : users.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground text-sm">Keine Benutzer gefunden.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Benutzer</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Workshop</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Plan</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Rolle</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Erstellt</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium">{u.name}</p>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {u.tenant ? (
                          <div>
                            <p className="font-medium">{u.tenant.name}</p>
                            <Badge
                              variant="outline"
                              className={`text-xs mt-0.5 ${u.tenant.status === 'active' ? 'border-green-400 text-green-700' : u.tenant.status === 'suspended' ? 'border-red-400 text-red-700' : 'border-amber-400 text-amber-700'}`}
                            >
                              {u.tenant.status}
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Platform</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium">
                          {u.tenant?.active_subscription?.saas_plan?.label ?? '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map(r => (
                            <Badge
                              key={r.name}
                              className={`text-xs ${ROLE_COLORS[r.name] ?? 'bg-slate-100 text-slate-700'}`}
                              variant="secondary"
                            >
                              {r.name}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {new Date(u.created_at).toLocaleDateString('de-DE')}
                      </td>
                      <td className="px-4 py-3">
                        {!u.roles.some(r => r.name === 'super-admin') && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={() => setDeleteId(u.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {meta.last_page > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Seite {meta.current_page} von {meta.last_page}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= meta.last_page} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent showCloseButton={!deleting}>
          <DialogHeader>
            <DialogTitle>Benutzer löschen?</DialogTitle>
            <DialogDescription>
              Diese Aktion kann nicht rückgängig gemacht werden. Der Benutzer wird dauerhaft gelöscht.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteId(null)}>
              Abbrechen
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" disabled={deleting} onClick={handleDelete}>
              {deleting ? 'Löschen...' : 'Löschen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
