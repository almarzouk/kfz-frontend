import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  ShoppingCart, Plus, Search, Loader2, Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

const STATUS_LABELS: Record<string, string> = {
  entwurf: 'Entwurf',
  bestellt: 'Bestellt',
  teilgeliefert: 'Teilgeliefert',
  geliefert: 'Geliefert',
  storniert: 'Storniert',
};

const STATUS_COLORS: Record<string, string> = {
  entwurf: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200',
  bestellt: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  teilgeliefert: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  geliefert: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  storniert: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200',
};

interface PurchaseOrder {
  id: number;
  order_number: string;
  status: string;
  total_amount: number;
  ordered_at: string | null;
  expected_delivery_date: string | null;
  created_at: string;
  supplier?: { id: number; name: string };
  creator?: { id: number; name: string };
}

export default function PurchaseOrderListPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, per_page: 15 };
      if (search) params.search = search;
      if (status !== 'all') params.status = status;
      const r = await api.get('/purchase-orders', { params });
      setOrders(r.data.purchase_orders.data);
      setLastPage(r.data.purchase_orders.last_page);
    } catch {
      toast.error('Fehler beim Laden der Bestellungen.');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => { load(); }, [load]);

  const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Einkaufsbestellungen</h1>
          <p className="text-muted-foreground text-sm">Bestellungen bei Lieferanten verwalten</p>
        </div>
        <Button onClick={() => navigate('/bestellungen/neu')}>
          <Plus className="h-4 w-4 mr-2" />
          Neue Bestellung
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Bestellnr., Lieferant…" className="pl-9"
                value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={status} onValueChange={(v) => { if (!v) return; setStatus(v); setPage(1); }}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Status</SelectItem>
                {Object.entries(STATUS_LABELS).map(([k, l]) => (
                  <SelectItem key={k} value={k}>{l}</SelectItem>
                ))}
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
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <ShoppingCart className="h-10 w-10 opacity-20" />
              <p className="text-sm">Keine Bestellungen gefunden</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bestellnr.</TableHead>
                  <TableHead>Lieferant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Bestellt am</TableHead>
                  <TableHead>Erw. Lieferung</TableHead>
                  <TableHead className="text-right">Betrag</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono font-semibold">{order.order_number}</TableCell>
                    <TableCell>{order.supplier?.name ?? '–'}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[order.status] ?? ''}`}>
                        {STATUS_LABELS[order.status] ?? order.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {order.ordered_at ? new Date(order.ordered_at).toLocaleDateString('de-DE') : '–'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {order.expected_delivery_date ? new Date(order.expected_delivery_date).toLocaleDateString('de-DE') : '–'}
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      {fmt(Number(order.total_amount))} €
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" asChild>
                          <Link to={`/bestellungen/${order.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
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
    </div>
  );
}
