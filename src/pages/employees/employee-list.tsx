import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Users, Plus, Search, Loader2, UserCheck, UserX, Phone, Mail } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface Employee {
  id: number;
  name: string;
  email: string;
  phone?: string;
  is_active: boolean;
  employee_profile?: {
    employee_number: string;
    position?: string;
    specialization?: string;
    hire_date?: string;
  };
}

const POSITION_COLORS: Record<string, string> = {
  meister: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  mechaniker: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  azubi: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  büro: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  leitung: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
};

export default function EmployeeListPage() {
  const { user } = useAuthStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const canCreate = hasPermission(user?.permissions, 'mitarbeiter', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'mitarbeiter', 'bearbeiten');

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page };
      if (search) params.search = search;
      if (positionFilter !== 'all') params.position = positionFilter;
      if (activeFilter !== 'all') params.active = activeFilter === 'active';
      const r = await api.get('/employees', { params });
      setEmployees(r.data.employees.data);
      setLastPage(r.data.employees.last_page);
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, search, positionFilter, activeFilter]);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/employees/${deleteId}`);
      toast.success('Mitarbeiter deaktiviert.');
      setDeleteId(null);
      load();
    } catch {
      toast.error('Fehler.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mitarbeiter</h1>
          <p className="text-sm text-muted-foreground">{employees.length} Einträge</p>
        </div>
        {canCreate && (
          <Button asChild>
            <Link to="/mitarbeiter/neu"><Plus className="mr-1.5 h-4 w-4" /> Mitarbeiter</Link>
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Name, E-Mail…" className="pl-9"
                value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={positionFilter} onValueChange={(v) => { setPositionFilter(v ?? 'all'); setPage(1); }}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Positionen</SelectItem>
                <SelectItem value="meister">Meister</SelectItem>
                <SelectItem value="mechaniker">Mechaniker</SelectItem>
                <SelectItem value="azubi">Azubi</SelectItem>
                <SelectItem value="büro">Büro</SelectItem>
                <SelectItem value="leitung">Leitung</SelectItem>
              </SelectContent>
            </Select>
            <Select value={activeFilter} onValueChange={(v) => { setActiveFilter(v ?? 'all'); setPage(1); }}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle</SelectItem>
                <SelectItem value="active">Aktiv</SelectItem>
                <SelectItem value="inactive">Inaktiv</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <Users className="h-10 w-10 opacity-20" />
              <p className="text-sm">Keine Mitarbeiter gefunden</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nr.</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Position</TableHead>
                  <TableHead>Kontakt</TableHead>
                  <TableHead>Eingestellt</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {e.employee_profile?.employee_number ?? '–'}
                    </TableCell>
                    <TableCell>
                      <Link to={`/mitarbeiter/${e.id}`} className="font-semibold hover:text-primary">
                        {e.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {e.employee_profile?.position ? (
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${POSITION_COLORS[e.employee_profile.position] ?? 'bg-gray-100 text-gray-700'}`}>
                          {e.employee_profile.position}
                        </span>
                      ) : '–'}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{e.email}</span>
                        {e.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{e.phone}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {e.employee_profile?.hire_date
                        ? new Date(e.employee_profile.hire_date).toLocaleDateString('de-DE')
                        : '–'}
                    </TableCell>
                    <TableCell>
                      {e.is_active
                        ? <Badge className="gap-1 bg-green-100 text-green-800 hover:bg-green-100"><UserCheck className="h-3 w-3" />Aktiv</Badge>
                        : <Badge variant="secondary" className="gap-1"><UserX className="h-3 w-3" />Inaktiv</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {canEdit && (
                          <Button asChild variant="ghost" size="sm">
                            <Link to={`/mitarbeiter/${e.id}/bearbeiten`}>Bearbeiten</Link>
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

      {lastPage > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
          <span className="text-sm text-muted-foreground">Seite {page} / {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
        </div>
      )}

      <Dialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Mitarbeiter deaktivieren?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Der Mitarbeiter wird deaktiviert und kann sich nicht mehr anmelden.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Abbrechen</Button>
            <Button className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleDelete}>Deaktivieren</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
