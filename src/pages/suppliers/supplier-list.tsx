import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Eye, Pencil, Phone, Mail, Globe, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Supplier } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

export default function SupplierListPage() {
  const { user } = useAuthStore();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const canCreate = hasPermission(user?.permissions, 'lieferanten', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'lieferanten', 'bearbeiten');

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 15 };
      if (search) params.search = search;
      const res = await api.get('/suppliers', { params });
      setSuppliers(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { fetch(); }, [fetch]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Lieferanten</h1><p className="text-sm text-muted-foreground">{total} Lieferanten gesamt</p></div>
        {canCreate && (<Button asChild><Link to="/lieferanten/neu"><Plus className="mr-2 h-4 w-4" />Neuer Lieferant</Link></Button>)}
      </div>
      <Card>
        <CardContent className="pt-4">
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Name, Kontakt…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          {loading ? (<div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>)
            : suppliers.length === 0 ? (<div className="text-center py-12 text-muted-foreground">Keine Lieferanten gefunden.</div>)
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Ansprechpartner</TableHead>
                    <TableHead>Kontakt</TableHead>
                    <TableHead>Ort</TableHead>
                    <TableHead>Teile</TableHead>
                    <TableHead className="text-right">Aktionen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.contact_person ?? '—'}</TableCell>
                      <TableCell>
                        <div className="text-xs space-y-0.5">
                          {s.email && <div className="flex items-center gap-1"><Mail className="h-3 w-3" />{s.email}</div>}
                          {s.phone && <div className="flex items-center gap-1"><Phone className="h-3 w-3" />{s.phone}</div>}
                          {s.website && <div className="flex items-center gap-1"><Globe className="h-3 w-3" />{s.website}</div>}
                        </div>
                      </TableCell>
                      <TableCell>{[s.zip_code, s.city].filter(Boolean).join(' ') || '—'}</TableCell>
                      <TableCell>{s.parts_count ?? 0}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" asChild><Link to={`/lieferanten/${s.id}`}><Eye className="h-4 w-4" /></Link></Button>
                          {canEdit && (<Button variant="ghost" size="icon" asChild><Link to={`/lieferanten/${s.id}/bearbeiten`}><Pencil className="h-4 w-4" /></Link></Button>)}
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
