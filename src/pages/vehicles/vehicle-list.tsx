import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Eye, Pencil, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Vehicle } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const ENGINE_LABELS: Record<string, string> = {
  benzin: 'Benzin', diesel: 'Diesel', elektro: 'Elektro', hybrid: 'Hybrid', gas: 'Gas',
};

export default function VehicleListPage() {
  const { user } = useAuthStore();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const canCreate = hasPermission(user?.permissions, 'fahrzeuge', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'fahrzeuge', 'bearbeiten');

  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 15 };
      if (search) params.search = search;
      const res = await api.get('/vehicles', { params });
      setVehicles(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch {
      toast.error('Fehler beim Laden der Fahrzeuge.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { fetchVehicles(); }, [fetchVehicles]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Fahrzeuge</h1>
          <p className="text-sm text-muted-foreground">{total} Fahrzeuge gesamt</p>
        </div>
        {canCreate && (
          <Button asChild>
            <Link to="/fahrzeuge/neu"><Plus className="mr-2 h-4 w-4" />Neues Fahrzeug</Link>
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Kennzeichen, Marke, FIN…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : vehicles.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">Keine Fahrzeuge gefunden.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kennzeichen</TableHead>
                  <TableHead>Marke / Modell</TableHead>
                  <TableHead>Baujahr</TableHead>
                  <TableHead>Antrieb</TableHead>
                  <TableHead>Kunde</TableHead>
                  <TableHead>TÜV</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-mono font-semibold">{v.license_plate}</TableCell>
                    <TableCell>
                      <div>{v.brand} {v.model}</div>
                      {v.vin && <div className="text-xs text-muted-foreground">FIN: {v.vin}</div>}
                    </TableCell>
                    <TableCell>{v.year ?? '—'}</TableCell>
                    <TableCell>{ENGINE_LABELS[v.engine_type] ?? v.engine_type}</TableCell>
                    <TableCell>
                      {v.customer ? (
                        <Link to={`/kunden/${v.customer.id}`} className="hover:underline text-primary text-sm">
                          {v.customer.first_name} {v.customer.last_name}
                        </Link>
                      ) : '—'}
                    </TableCell>
                    <TableCell>
                      {v.tuev_date ? (
                        <span className={new Date(v.tuev_date) < new Date() ? 'text-red-600 font-medium' : ''}>
                          {new Date(v.tuev_date).toLocaleDateString('de-DE')}
                        </span>
                      ) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" asChild>
                          <Link to={`/fahrzeuge/${v.id}`}><Eye className="h-4 w-4" /></Link>
                        </Button>
                        {canEdit && (
                          <Button variant="ghost" size="icon" asChild>
                            <Link to={`/fahrzeuge/${v.id}/bearbeiten`}><Pencil className="h-4 w-4" /></Link>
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
