import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Search, Eye, Car } from 'lucide-react';
import api from '@/lib/api';
import type { Order, PaginatedResponse } from '@/types';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_MAP: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  neu: { label: 'Neu', variant: 'outline' },
  angenommen: { label: 'Angenommen', variant: 'secondary' },
  diagnose: { label: 'Diagnose', variant: 'secondary' },
  in_bearbeitung: { label: 'In Bearbeitung', variant: 'default' },
  wartend_auf_teile: { label: 'Wartend auf Teile', variant: 'secondary' },
  qualitaetskontrolle: { label: 'Qualitaetskontrolle', variant: 'secondary' },
  fertig: { label: 'Fertig', variant: 'default' },
  abholbereit: { label: 'Abholbereit', variant: 'secondary' },
  abgeholt: { label: 'Abgeholt', variant: 'secondary' },
  storniert: { label: 'Storniert', variant: 'destructive' },
};

const TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion',
  reparatur: 'Reparatur',
  tuev_hu_au: 'TÜV / HU+AU',
  reifenwechsel: 'Reifenwechsel',
  lackierung: 'Lackierung',
  unfall: 'Unfallschaden',
  sonstiges: 'Sonstiges',
};

const PRIORITY_STYLES: Record<string, string> = {
  niedrig: 'bg-slate-100 text-slate-700',
  normal: 'bg-blue-100 text-blue-700',
  hoch: 'bg-orange-100 text-orange-700',
  dringend: 'bg-red-100 text-red-700',
};

export default function OrderListPage() {
  const { user } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<PaginatedResponse<Order>['meta'] | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('alle');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const canCreate = hasPermission(user?.permissions, 'auftraege', 'erstellen');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { search, page, per_page: 15 };
      if (statusFilter !== 'alle') params.status = statusFilter;
      const res = await api.get('/orders', { params });
      setOrders(res.data.data);
      setMeta(res.data.meta);
    } catch {
      toast.error('Fehler beim Laden der Aufträge.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Aufträge</h1>
          <p className="text-sm text-muted-foreground">
            Werkstattaufträge verwalten und nachverfolgen
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/auftraege/kanban">Kanban</Link>
          </Button>
          {canCreate && (
            <Button asChild>
              <Link to="/auftraege/neu">
                <Plus className="mr-2 h-4 w-4" />
                Neuer Auftrag
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Auftragsnr., Titel, Kunde..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v ?? 'alle'); setPage(1); }}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Status filtern" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle Status</SelectItem>
            {Object.entries(STATUS_MAP).map(([key, { label }]) => (
              <SelectItem key={key} value={key}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Auftrag</TableHead>
              <TableHead>Typ</TableHead>
              <TableHead>Kunde</TableHead>
              <TableHead>Fahrzeug</TableHead>
              <TableHead>Priorität</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Datum</TableHead>
              <TableHead className="text-right">Aktion</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">Laden...</TableCell>
              </TableRow>
            ) : orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  Keine Aufträge gefunden.
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link to={`/auftraege/${order.id}`} className="font-medium hover:underline">
                      {order.order_number}
                    </Link>
                    <p className="text-xs text-muted-foreground truncate max-w-[180px]">{order.title}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{TYPE_LABELS[order.type] ?? order.type}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {order.customer ? (
                      <Link to={`/kunden/${order.customer.id}`} className="hover:underline">
                        {order.customer.first_name} {order.customer.last_name}
                      </Link>
                    ) : '–'}
                  </TableCell>
                  <TableCell>
                    {order.vehicle ? (
                      <div className="flex items-center gap-1.5 text-sm">
                        <Car className="h-3.5 w-3.5 text-muted-foreground" />
                        <Link to={`/fahrzeuge/${order.vehicle.id}`} className="hover:underline">
                          {order.vehicle.license_plate}
                        </Link>
                      </div>
                    ) : '–'}
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${PRIORITY_STYLES[order.priority] ?? ''}`}>
                      {order.priority}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_MAP[order.status]?.variant ?? 'secondary'}>
                      {STATUS_MAP[order.status]?.label ?? order.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(order.created_at).toLocaleDateString('de-DE')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" asChild>
                      <Link to={`/auftraege/${order.id}`}>
                        <Eye className="h-4 w-4" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Seite {meta.current_page} von {meta.last_page} ({meta.total} Ergebnisse)
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Zurück
            </Button>
            <Button variant="outline" size="sm" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>
              Weiter
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
