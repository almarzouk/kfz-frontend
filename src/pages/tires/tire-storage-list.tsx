import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Package, Plus, Search, Loader2, QrCode, ArchiveRestore } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import TireStorageForm from './tire-storage-form';
import TireQrModal from './tire-qr-modal';
import TireQrScannerDialog from './tire-qr-scanner-dialog';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface TireStorage {
  id: number;
  qr_code: string;
  customer?: { id: number; name?: string; display_name?: string; full_name?: string; first_name?: string; last_name?: string };
  vehicle?: { id: number; license_plate: string; brand?: string; make?: string; model: string };
  tire_brand?: string;
  tire_size?: string;
  quantity: number;
  season: 'sommer' | 'winter' | 'ganzjahr';
  storage_location?: string;
  tread_depth_mm?: string;
  stored_at: string;
  retrieved_at?: string;
  status: 'eingelagert' | 'ausgelagert';
  notes?: string;
}

const SEASON_LABEL: Record<string, string> = {
  sommer: 'Sommer',
  winter: 'Winter',
  ganzjahr: 'Ganzjahr',
};

const STATUS_CLASS: Record<string, string> = {
  eingelagert: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  ausgelagert: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
};

const formatDate = (value?: string) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('de-DE').format(d);
};

export default function TireStorageListPage() {
  const { user } = useAuthStore();
  const [tires, setTires] = useState<TireStorage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [editTire, setEditTire] = useState<TireStorage | null>(null);
  const [qrTire, setQrTire] = useState<TireStorage | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [pendingScannedCode, setPendingScannedCode] = useState<string | null>(null);
  const canCreate = hasPermission(user?.permissions, 'reifenlagerung', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'reifenlagerung', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'reifenlagerung', 'loeschen');

  const customerLabel = (tire: TireStorage) => {
    const c = tire.customer;
    if (!c) return '—';
    return c.display_name
      ?? c.full_name
      ?? c.name
      ?? [c.first_name, c.last_name].filter(Boolean).join(' ').trim()
      ?? '—';
  };

  const vehicleLabel = (tire: TireStorage) => {
    const v = tire.vehicle;
    if (!v) return '—';
    const brand = v.brand ?? v.make ?? '';
    return `${v.license_plate} — ${brand} ${v.model}`.trim();
  };

  const normalizeScannedValue = (raw: string) => {
    const text = raw.trim();
    const uuid = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    return (uuid?.[0] ?? text).trim();
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (statusFilter !== 'all') params.status = statusFilter;
      const r = await api.get('/tire-storages', { params });
      setTires(r.data);
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!pendingScannedCode) return;
    const found = tires.find((t) => t.qr_code === pendingScannedCode);
    if (found) {
      const location = found.storage_location || 'Kein Lagerplatz gesetzt';
      toast.success(`Gefunden: ${customerLabel(found)} | Platz: ${location}`);
      setPendingScannedCode(null);
    }
  }, [pendingScannedCode, tires]);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/tire-storages/${deleteId}`);
      toast.success('Eintrag gelöscht.');
      setDeleteId(null);
      load();
    } catch {
      toast.error('Fehler beim Löschen.');
    }
  };

  const handleStatusToggle = async (tire: TireStorage) => {
    const newStatus = tire.status === 'eingelagert' ? 'ausgelagert' : 'eingelagert';
    try {
      await api.put(`/tire-storages/${tire.id}`, {
        status: newStatus,
        retrieved_at: newStatus === 'ausgelagert' ? new Date().toISOString().slice(0, 10) : null,
      });
      toast.success(newStatus === 'ausgelagert' ? 'Reifen ausgelagert.' : 'Reifen wieder eingelagert.');
      load();
    } catch {
      toast.error('Fehler beim Aktualisieren.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Package className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Reifenlagerung</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowScanner(true)}>
            <QrCode className="h-4 w-4 mr-2" />
            QR scannen
          </Button>
          {canCreate && (
            <Button onClick={() => { setEditTire(null); setShowForm(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              Reifen einlagern
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Kunde suchen…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { if (!v) return; setStatusFilter(v); }}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle Status</SelectItem>
            <SelectItem value="eingelagert">Eingelagert</SelectItem>
            <SelectItem value="ausgelagert">Ausgelagert</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : tires.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Keine Reifen eingelagert.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kunde</TableHead>
                  <TableHead>Fahrzeug</TableHead>
                  <TableHead>Reifen</TableHead>
                  <TableHead>Saison</TableHead>
                  <TableHead>Menge</TableHead>
                  <TableHead>Lagerplatz</TableHead>
                  <TableHead>Eingelagert</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tires.map(tire => (
                  <TableRow key={tire.id}>
                    <TableCell className="font-medium">
                      {tire.customer
                        ? <Link to={`/kunden/${tire.customer.id}`} className="hover:underline text-primary">{customerLabel(tire)}</Link>
                        : '—'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {vehicleLabel(tire)}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {tire.tire_brand && <span className="font-medium">{tire.tire_brand}</span>}
                        {tire.tire_size && <span className="text-muted-foreground ml-1">{tire.tire_size}</span>}
                        {!tire.tire_brand && !tire.tire_size && '—'}
                      </div>
                      {tire.tread_depth_mm && (
                        <div className="text-xs text-muted-foreground">Profil: {tire.tread_depth_mm} mm</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{SEASON_LABEL[tire.season] ?? tire.season}</Badge>
                    </TableCell>
                    <TableCell>{tire.quantity}x</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{tire.storage_location ?? '—'}</TableCell>
                    <TableCell className="text-sm">{formatDate(tire.stored_at)}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center text-xs font-medium px-2 py-1 rounded-full ${STATUS_CLASS[tire.status]}`}>
                        {tire.status === 'eingelagert' ? 'Eingelagert' : 'Ausgelagert'}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="QR-Code anzeigen"
                          onClick={() => setQrTire(tire)}
                        >
                          <QrCode className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title={tire.status === 'eingelagert' ? 'Auslagern' : 'Wieder einlagern'}
                          onClick={() => handleStatusToggle(tire)}
                        >
                          <ArchiveRestore className="h-4 w-4" />
                        </Button>
                        {canEdit && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setEditTire(tire); setShowForm(true); }}
                          >
                            Bearbeiten
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteId(tire.id)}
                          >
                            Löschen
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

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={open => { if (!open) { setShowForm(false); setEditTire(null); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editTire ? 'Reifen bearbeiten' : 'Reifen einlagern'}</DialogTitle>
          </DialogHeader>
          <TireStorageForm
            initial={editTire as any}
            onSaved={() => { setShowForm(false); setEditTire(null); load(); }}
            onCancel={() => { setShowForm(false); setEditTire(null); }}
          />
        </DialogContent>
      </Dialog>

      {/* QR Scanner */}
      <TireQrScannerDialog
        open={showScanner}
        onOpenChange={setShowScanner}
        onDetected={(rawValue) => {
          const code = normalizeScannedValue(rawValue);
          setSearch(code);
          setStatusFilter('all');
          setPendingScannedCode(code);
          toast.success('QR erkannt. Suche läuft...');
        }}
      />

      {/* QR Modal */}
      {qrTire && (
        <TireQrModal tire={qrTire as any} onClose={() => setQrTire(null)} />
      )}

      {/* Delete Confirm */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Eintrag löschen?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Dieser Reifenlagerungs-Eintrag wird dauerhaft gelöscht.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={handleDelete}>Löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
