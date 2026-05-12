import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertTriangle, Loader2, Package, Plus } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface ReorderPart {
  id: number;
  article_number: string | null;
  name: string;
  stock_quantity: number;
  min_stock_quantity: number;
  reorder_point: number;
  supplier: { id: number; name: string } | null;
}

export default function PartReorderPage() {
  const { user } = useAuthStore();
  const [parts, setParts] = useState<ReorderPart[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjusting, setAdjusting] = useState<number | null>(null);
  const [qty, setQty] = useState<Record<number, string>>({});
  const canEdit = hasPermission(user?.permissions, 'teile', 'bearbeiten');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/parts/reorder-suggestions');
      setParts(res.data.data ?? res.data ?? []);
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const adjustStock = async (id: number) => {
    const amount = Number(qty[id]);
    if (!amount) return toast.error('Menge eingeben.');
    setAdjusting(id);
    try {
      await api.post(`/parts/${id}/stock`, { quantity: amount, type: 'add' });
      toast.success('Lagerbestand aktualisiert.');
      setQty({ ...qty, [id]: '' });
      load();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setAdjusting(null); }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <h1 className="text-2xl font-bold">Bestellvorschläge</h1>
        </div>
        <p className="text-sm text-muted-foreground">Artikel unter Meldebestand — {parts.length} Artikel</p>
      </div>

      <Card>
        <CardContent className="pt-4">
          {loading ? (<div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>)
          : parts.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-10 w-10 text-emerald-400 mx-auto mb-2" />
              <p className="text-muted-foreground">Alle Artikel sind ausreichend bevorratet.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Artikelnr.</TableHead>
                  <TableHead>Bezeichnung</TableHead>
                  <TableHead>Lieferant</TableHead>
                  <TableHead>Bestand</TableHead>
                  <TableHead>Mindestbestand</TableHead>
                  <TableHead>Meldebestand</TableHead>
                  {canEdit && <TableHead className="text-right">Nachbuchen</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {parts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.article_number ?? '—'}</TableCell>
                    <TableCell className="font-medium">
                      <Link to={`/lager/teile/${p.id}`} className="hover:underline text-primary">{p.name}</Link>
                    </TableCell>
                    <TableCell>{p.supplier ? <Link to={`/lieferanten/${p.supplier.id}`} className="hover:underline text-primary">{p.supplier.name}</Link> : '—'}</TableCell>
                    <TableCell className="font-bold text-red-600">{p.stock_quantity}</TableCell>
                    <TableCell>{p.min_stock_quantity}</TableCell>
                    <TableCell>{p.reorder_point}</TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <div className="flex items-center gap-2 justify-end">
                          <Input type="number" placeholder="Menge" value={qty[p.id] ?? ''} onChange={(e) => setQty({ ...qty, [p.id]: e.target.value })} className="w-20 h-8 text-sm" />
                          <Button size="sm" variant="outline" onClick={() => adjustStock(p.id)} disabled={adjusting === p.id}>
                            {adjusting === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
