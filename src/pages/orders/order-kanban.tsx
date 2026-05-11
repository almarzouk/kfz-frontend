import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Search, KanbanSquare, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';
import type { Order } from '@/types';

interface KanbanColumn {
  status: string;
  label: string;
  items: Order[];
}

const PRIORITY_COLORS: Record<string, string> = {
  niedrig: 'bg-slate-100 text-slate-700',
  normal: 'bg-blue-100 text-blue-700',
  hoch: 'bg-orange-100 text-orange-700',
  dringend: 'bg-red-100 text-red-700',
};

function formatDate(value?: string | null) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('de-DE').format(d);
}

export default function OrderKanbanPage() {
  const { user } = useAuthStore();
  const canEdit = hasPermission(user?.permissions, 'auftraege', 'bearbeiten');
  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [includeClosed, setIncludeClosed] = useState(false);
  const [draggedOrder, setDraggedOrder] = useState<{ id: number; fromStatus: string } | null>(null);

  const fetchKanban = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders/kanban', {
        params: {
          search: search.trim() || undefined,
          include_closed: includeClosed,
        },
      });
      setColumns(res.data.columns ?? []);
    } catch {
      toast.error('Kanban konnte nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [search, includeClosed]);

  useEffect(() => {
    fetchKanban();
  }, [fetchKanban]);

  const totalItems = useMemo(() => columns.reduce((sum, c) => sum + c.items.length, 0), [columns]);

  const handleDrop = async (toStatus: string) => {
    if (!draggedOrder) return;
    if (draggedOrder.fromStatus === toStatus) return;
    if (!canEdit) return;

    try {
      await api.put(`/orders/${draggedOrder.id}/status`, { status: toStatus });
      toast.success('Status im Kanban aktualisiert.');
      await fetchKanban();
    } catch {
      toast.error('Status konnte nicht aktualisiert werden.');
    } finally {
      setDraggedOrder(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <KanbanSquare className="h-6 w-6 text-primary" />
            Auftrags-Kanban
          </h1>
          <p className="text-sm text-muted-foreground">Drag and Drop fuer Werkstatt-Workflow und SLA-Ueberblick.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant={includeClosed ? 'default' : 'outline'} onClick={() => setIncludeClosed((v) => !v)}>
            {includeClosed ? 'Geschlossene ausblenden' : 'Geschlossene einblenden'}
          </Button>
          <Button asChild>
            <Link to="/auftraege">Listenansicht</Link>
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative min-w-[240px] w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Auftragsnr., Titel, Kunde..."
          />
        </div>
        <Button variant="outline" onClick={fetchKanban}>Aktualisieren</Button>
        <span className="text-xs text-muted-foreground">{totalItems} Auftraege</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {columns.map((column) => (
            <Card
              key={column.status}
              onDragOver={(e) => {
                if (!canEdit) return;
                e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                void handleDrop(column.status);
              }}
              className="min-h-[320px]"
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span>{column.label}</span>
                  <Badge variant="secondary">{column.items.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {column.items.length === 0 && (
                  <p className="text-xs text-muted-foreground rounded-md border border-dashed p-3 text-center">
                    Keine Auftraege
                  </p>
                )}
                {column.items.map((order) => (
                  <div
                    key={order.id}
                    draggable={canEdit}
                    onDragStart={() => setDraggedOrder({ id: order.id, fromStatus: column.status })}
                    className="rounded-lg border bg-background p-3 shadow-sm cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/auftraege/${order.id}`} className="font-semibold text-sm hover:underline text-primary">
                        {order.order_number}
                      </Link>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full capitalize ${PRIORITY_COLORS[order.priority] ?? ''}`}>
                        {order.priority}
                      </span>
                    </div>
                    <p className="text-xs mt-1 line-clamp-2">{order.title}</p>
                    <p className="text-[11px] mt-1 text-muted-foreground">
                      {order.customer ? `${order.customer.first_name} ${order.customer.last_name}` : 'Kein Kunde'}
                    </p>
                    {order.vehicle && (
                      <p className="text-[11px] text-muted-foreground">
                        {order.vehicle.license_plate} - {order.vehicle.brand ?? order.vehicle.model}
                      </p>
                    )}

                    {order.sla_due_at && (
                      <div className={`mt-2 text-[11px] flex items-center gap-1 ${order.is_sla_overdue ? 'text-red-600' : 'text-muted-foreground'}`}>
                        {order.is_sla_overdue && <AlertTriangle className="h-3 w-3" />}
                        SLA: {formatDate(order.sla_due_at)}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
