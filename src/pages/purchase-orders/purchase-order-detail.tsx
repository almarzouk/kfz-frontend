import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Edit, PackageCheck, Loader2, ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

const STATUS_LABELS: Record<string, string> = {
  entwurf: 'Entwurf', bestellt: 'Bestellt', teilgeliefert: 'Teilgeliefert',
  geliefert: 'Geliefert', storniert: 'Storniert',
};

const STATUS_COLORS: Record<string, string> = {
  entwurf: 'bg-gray-100 text-gray-700',
  bestellt: 'bg-blue-100 text-blue-800',
  teilgeliefert: 'bg-yellow-100 text-yellow-800',
  geliefert: 'bg-green-100 text-green-800',
  storniert: 'bg-red-100 text-red-700',
};

interface PurchaseOrderItem {
  id: number;
  part?: { id: number; name: string; part_number?: string };
  quantity_ordered: number;
  quantity_received: number;
  unit_price: number;
  total: number;
}

interface PurchaseOrder {
  id: number;
  order_number: string;
  status: string;
  total_amount: number;
  notes?: string;
  ordered_at?: string;
  expected_delivery_date?: string;
  created_at: string;
  supplier?: { id: number; name: string };
  creator?: { id: number; name: string };
  items: PurchaseOrderItem[];
}

export default function PurchaseOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusValue, setStatusValue] = useState('');
  const [receiveDialog, setReceiveDialog] = useState(false);
  const [receiveQtys, setReceiveQtys] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get(`/purchase-orders/${id}`);
      const o = r.data.purchase_order;
      setOrder(o);
      setStatusValue(o.status);
      setReceiveQtys(Object.fromEntries(o.items.map((i: PurchaseOrderItem) => [i.id, i.quantity_received])));
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const updateStatus = async () => {
    try {
      await api.put(`/purchase-orders/${id}/status`, { status: statusValue });
      toast.success('Status aktualisiert.');
      load();
    } catch {
      toast.error('Fehler beim Aktualisieren.');
    }
  };

  const handleReceive = async () => {
    if (!order) return;
    setSaving(true);
    try {
      const items = order.items.map((i) => ({
        id: i.id,
        quantity_received: receiveQtys[i.id] ?? i.quantity_received,
      }));
      await api.post(`/purchase-orders/${id}/receive`, { items });
      toast.success('Wareneingang erfasst. Lagerbestand aktualisiert.');
      setReceiveDialog(false);
      load();
    } catch {
      toast.error('Fehler beim Erfassen.');
    } finally {
      setSaving(false);
    }
  };

  const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );

  if (!order) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/bestellungen')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{order.order_number}</h1>
          <p className="text-muted-foreground text-sm">
            {order.supplier?.name} · {new Date(order.created_at).toLocaleDateString('de-DE')}
          </p>
        </div>
        <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${STATUS_COLORS[order.status] ?? ''}`}>
          {STATUS_LABELS[order.status] ?? order.status}
        </span>
        <Button variant="outline" asChild>
          <Link to={`/bestellungen/${id}/bearbeiten`}>
            <Edit className="h-4 w-4 mr-2" /> Bearbeiten
          </Link>
        </Button>
        {order.status !== 'geliefert' && order.status !== 'storniert' && (
          <Button onClick={() => setReceiveDialog(true)}>
            <PackageCheck className="h-4 w-4 mr-2" /> Wareneingang
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Gesamtbetrag</p>
            <p className="text-2xl font-bold text-primary">{fmt(Number(order.total_amount))} €</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Bestellt am</p>
            <p className="font-semibold">{order.ordered_at ? new Date(order.ordered_at).toLocaleDateString('de-DE') : '–'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Erw. Lieferung</p>
            <p className="font-semibold">{order.expected_delivery_date ? new Date(order.expected_delivery_date).toLocaleDateString('de-DE') : '–'}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Artikel</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Artikel</TableHead>
                <TableHead className="text-right">Bestellt</TableHead>
                <TableHead className="text-right">Geliefert</TableHead>
                <TableHead className="text-right">EK-Preis</TableHead>
                <TableHead className="text-right">Gesamt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{item.part?.name ?? '–'}</p>
                    {item.part?.part_number && (
                      <p className="text-xs text-muted-foreground">{item.part.part_number}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-right">{item.quantity_ordered}</TableCell>
                  <TableCell className={`text-right font-semibold ${item.quantity_received >= item.quantity_ordered ? 'text-green-600' : item.quantity_received > 0 ? 'text-yellow-600' : ''}`}>
                    {item.quantity_received}
                  </TableCell>
                  <TableCell className="text-right">{fmt(Number(item.unit_price))} €</TableCell>
                  <TableCell className="text-right font-bold">{fmt(Number(item.total))} €</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {order.notes && (
        <Card>
          <CardHeader><CardTitle>Notizen</CardTitle></CardHeader>
          <CardContent><p className="text-sm">{order.notes}</p></CardContent>
        </Card>
      )}

      {/* Status Update */}
      <Card>
        <CardHeader><CardTitle>Status ändern</CardTitle></CardHeader>
        <CardContent className="flex gap-3">
          <Select value={statusValue} onValueChange={(v) => setStatusValue(v ?? '')}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_LABELS).map(([k, l]) => (
                <SelectItem key={k} value={k}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={updateStatus} disabled={statusValue === order.status}>
            Aktualisieren
          </Button>
        </CardContent>
      </Card>

      {/* Wareneingang Dialog */}
      <Dialog open={receiveDialog} onOpenChange={setReceiveDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Wareneingang erfassen</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{item.part?.name}</p>
                  <p className="text-xs text-muted-foreground">Bestellt: {item.quantity_ordered}</p>
                </div>
                <div className="w-28">
                  <Label className="text-xs">Geliefert</Label>
                  <Input
                    type="number"
                    min={0}
                    max={item.quantity_ordered}
                    value={receiveQtys[item.id] ?? item.quantity_received}
                    onChange={(e) => setReceiveQtys((prev) => ({
                      ...prev,
                      [item.id]: Number(e.target.value),
                    }))}
                  />
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiveDialog(false)}>Abbrechen</Button>
            <Button onClick={handleReceive} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Wareneingang bestätigen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
