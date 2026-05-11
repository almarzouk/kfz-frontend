import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Car,
  Mail,
  Phone,
  MapPin,
  Building2,
  Plus,
  Loader2,
  Link2,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Customer, Vehicle, Order } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

export default function CustomerDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [portalCopied, setPortalCopied] = useState(false);
  const [generatingPortal, setGeneratingPortal] = useState(false);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [portalGeneratedAt, setPortalGeneratedAt] = useState<string | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const canEdit = hasPermission(user?.permissions, 'kunden', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'kunden', 'loeschen');
  const canCreateVehicle = hasPermission(user?.permissions, 'fahrzeuge', 'erstellen');

  useEffect(() => {
    Promise.all([
      api.get(`/customers/${id}`),
      api.get('/vehicles', { params: { customer_id: id, per_page: 50 } }),
      api.get('/orders', { params: { customer_id: id, per_page: 50 } }),
    ])
      .then(([cRes, vRes, oRes]) => {
        const c = cRes.data.customer?.data ?? cRes.data.customer ?? cRes.data.data;
        setCustomer(c);
        setVehicles(vRes.data.data ?? []);
        setOrders(oRes.data.data ?? []);
      })
      .catch(() => toast.error('Kunde konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!canDelete) return;
    if (!confirm('Möchten Sie diesen Kunden wirklich löschen?')) return;
    try {
      await api.delete(`/customers/${id}`);
      toast.success('Kunde gelöscht.');
      navigate('/kunden');
    } catch {
      toast.error('Fehler beim Löschen.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!customer) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/kunden')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">
                {customer.first_name} {customer.last_name}
              </h1>
              <Badge variant={customer.type === 'gewerblich' ? 'default' : 'secondary'}>
                {customer.type === 'gewerblich' ? 'Gewerblich' : 'Privat'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              {customer.customer_number}
              {customer.company_name && ` · ${customer.company_name}`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Button variant="outline" asChild>
              <Link to={`/kunden/${id}/bearbeiten`}>
                <Pencil className="mr-2 h-4 w-4" />
                Bearbeiten
              </Link>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={generatingPortal}
            onClick={async () => {
              setGeneratingPortal(true);
              try {
                const res = await api.post(`/customers/${id}/portal-token`);
                setPortalUrl(res.data.portal_url ?? null);
                setPortalGeneratedAt(res.data.generated_at ?? new Date().toISOString());
                try {
                  await navigator.clipboard.writeText(res.data.portal_url);
                  setPortalCopied(true);
                  toast.success('Portal-Link kopiert!');
                  setTimeout(() => setPortalCopied(false), 3000);
                } catch {
                  // clipboard not available (non-HTTPS) — still show success
                  toast.success('Portal-Link generiert!');
                }
              } catch {
                toast.error('Fehler beim Generieren des Links.');
              } finally {
                setGeneratingPortal(false);
              }
            }}
          >
            {generatingPortal ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : portalCopied ? (
              <Check className="mr-2 h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Link2 className="mr-2 h-3.5 w-3.5" />
            )}
            Portal-Link
          </Button>
          {canDelete && (
            <Button variant="destructive" onClick={handleDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              Löschen
            </Button>
          )}
        </div>
      </div>

      {portalUrl && (
        <Card className="border-dashed">
          <CardContent className="pt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Portal-Link</p>
            <div className="mt-2 flex items-center gap-2">
              <a
                href={portalUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary underline truncate"
              >
                {portalUrl}
              </a>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(portalUrl);
                  } catch {
                    // fallback: select text manually
                  }
                  setPortalCopied(true);
                  toast.success('Portal-Link kopiert!');
                  setTimeout(() => setPortalCopied(false), 3000);
                }}
              >
                {portalCopied ? 'Kopiert' : 'Kopieren'}
              </Button>
            </div>
            {portalGeneratedAt && (
              <p className="mt-2 text-xs text-muted-foreground">
                Generiert am {new Date(portalGeneratedAt).toLocaleString('de-DE')}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Info Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              Kontakt
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {customer.email && <p>{customer.email}</p>}
            {customer.phone && (
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                {customer.phone}
              </p>
            )}
            {customer.mobile && (
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                {customer.mobile}
              </p>
            )}
            {!customer.email && !customer.phone && !customer.mobile && (
              <p className="text-muted-foreground">Keine Kontaktdaten</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              Adresse
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {customer.street ? (
              <div>
                <p>{customer.street} {customer.house_number}</p>
                <p>{customer.zip_code} {customer.city}</p>
                <p>{customer.country}</p>
              </div>
            ) : (
              <p className="text-muted-foreground">Keine Adresse hinterlegt</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fahrzeuge</span>
              <span className="font-medium">{vehicles.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Aufträge</span>
              <span className="font-medium">{orders.length}</span>
            </div>
            {customer.tax_id && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">USt-IdNr.</span>
                <span className="font-mono text-xs">{customer.tax_id}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Vehicles */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Car className="h-5 w-5" />
            Fahrzeuge ({vehicles.length})
          </CardTitle>
          {canCreateVehicle && (
            <Button size="sm" asChild>
              <Link to={`/fahrzeuge/neu?customer_id=${id}`}>
                <Plus className="mr-2 h-4 w-4" />
                Fahrzeug hinzufügen
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kennzeichen</TableHead>
                <TableHead>Marke / Modell</TableHead>
                <TableHead>Baujahr</TableHead>
                <TableHead>Motor</TableHead>
                <TableHead>TÜV</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                    Keine Fahrzeuge vorhanden.
                  </TableCell>
                </TableRow>
              ) : (
                vehicles.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>
                      <Link to={`/fahrzeuge/${v.id}`} className="font-medium hover:underline">
                        {v.license_plate}
                      </Link>
                    </TableCell>
                    <TableCell>{v.brand} {v.model}</TableCell>
                    <TableCell>{v.year || '–'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{v.engine_type}</Badge>
                    </TableCell>
                    <TableCell>{v.tuev_date || '–'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Notizen */}
      {customer.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Notizen</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{customer.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
