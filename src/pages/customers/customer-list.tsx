import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Eye, Pencil, Car, Phone, Mail, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Customer } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

export default function CustomerListPage() {
  const { user } = useAuthStore();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('alle');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const canCreate = hasPermission(user?.permissions, 'kunden', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'kunden', 'bearbeiten');

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 15 };
      if (search) params.search = search;
      if (typeFilter !== 'alle') params.type = typeFilter;
      const res = await api.get('/customers', { params });
      setCustomers(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch {
      toast.error('Fehler beim Laden der Kunden.');
    } finally {
      setLoading(false);
    }
  }, [page, search, typeFilter]);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kunden</h1>
          <p className="text-sm text-muted-foreground">{total} Kunden gesamt</p>
        </div>
        {canCreate && (
          <Button asChild>
            <Link to="/kunden/neu"><Plus className="mr-2 h-4 w-4" />Neuer Kunde</Link>
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Name, E-Mail, Kundennummer…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Typen</SelectItem>
                <SelectItem value="privat">Privat</SelectItem>
                <SelectItem value="gewerblich">Gewerblich</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : customers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">Keine Kunden gefunden.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kundennr.</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Typ</TableHead>
                  <TableHead>Kontakt</TableHead>
                  <TableHead>Fahrzeuge</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.customer_number}</TableCell>
                    <TableCell>
                      <div className="font-medium">{c.first_name} {c.last_name}</div>
                      {c.company_name && <div className="text-xs text-muted-foreground">{c.company_name}</div>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.type === 'gewerblich' ? 'default' : 'secondary'}>
                        {c.type === 'gewerblich' ? 'Gewerblich' : 'Privat'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs space-y-0.5">
                        {c.email && <div className="flex items-center gap-1"><Mail className="h-3 w-3" />{c.email}</div>}
                        {c.phone && <div className="flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</div>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Car className="h-3 w-3" />{c.vehicles_count ?? 0}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild>
                          <Link to={`/kunden/${c.id}`}><Eye className="h-4 w-4" /></Link>
                        </Button>
                        {canEdit && (
                          <Button variant="ghost" size="icon" asChild>
                            <Link to={`/kunden/${c.id}/bearbeiten`}><Pencil className="h-4 w-4" /></Link>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {lastPage > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
              <span className="text-sm text-muted-foreground flex items-center">Seite {page} / {lastPage}</span>
              <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
