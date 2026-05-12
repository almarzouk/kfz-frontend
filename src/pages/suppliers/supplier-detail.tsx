import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Pencil, Loader2, Phone, Mail, Globe, MapPin, Package } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Supplier } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

export default function SupplierDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const canEdit = hasPermission(user?.permissions, 'lieferanten', 'bearbeiten');

  useEffect(() => {
    api.get(`/suppliers/${id}`)
      .then((res) => setSupplier(res.data.data ?? res.data))
      .catch(() => toast.error('Lieferant konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!supplier) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/lieferanten')}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <h1 className="text-2xl font-bold">{supplier.name}</h1>
            {supplier.contact_person && <p className="text-sm text-muted-foreground">{supplier.contact_person}</p>}
          </div>
        </div>
        {canEdit && (
          <Button variant="outline" asChild><Link to={`/lieferanten/${id}/bearbeiten`}><Pencil className="mr-2 h-4 w-4" />Bearbeiten</Link></Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Kontakt</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {supplier.email && <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /><a href={`mailto:${supplier.email}`} className="hover:underline text-primary">{supplier.email}</a></div>}
            {supplier.phone && <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" /><a href={`tel:${supplier.phone}`} className="hover:underline">{supplier.phone}</a></div>}
            {supplier.website && <div className="flex items-center gap-2"><Globe className="h-4 w-4 text-muted-foreground" /><a href={supplier.website} target="_blank" rel="noopener noreferrer" className="hover:underline text-primary">{supplier.website}</a></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Adresse</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {supplier.street && <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" />{supplier.street}</div>}
            {(supplier.zip_code || supplier.city) && <div className="pl-6">{supplier.zip_code} {supplier.city}</div>}
            {supplier.country && <div className="pl-6 text-muted-foreground">{supplier.country}</div>}
          </CardContent>
        </Card>
        {supplier.payment_terms && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Zahlungsbedingungen</CardTitle></CardHeader>
            <CardContent className="text-sm">{supplier.payment_terms}</CardContent>
          </Card>
        )}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Package className="h-4 w-4" />Teile</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{supplier.parts_count ?? 0}</p>
            <p className="text-xs text-muted-foreground">Artikel im Katalog</p>
          </CardContent>
        </Card>
      </div>

      {supplier.notes && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Notizen</CardTitle></CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap">{supplier.notes}</CardContent>
        </Card>
      )}
    </div>
  );
}
