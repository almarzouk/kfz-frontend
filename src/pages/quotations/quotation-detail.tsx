import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Pencil, Download, Loader2, CheckCircle, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Quotation, QuotationStatus } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_STYLES: Record<QuotationStatus, string> = {
  entwurf: 'bg-slate-100 text-slate-700', gesendet: 'bg-blue-100 text-blue-700',
  akzeptiert: 'bg-emerald-100 text-emerald-700', abgelehnt: 'bg-red-100 text-red-700',
  in_auftrag: 'bg-purple-100 text-purple-700',
};
const STATUS_LABELS: Record<QuotationStatus, string> = {
  entwurf: 'Entwurf', gesendet: 'Gesendet', akzeptiert: 'Akzeptiert', abgelehnt: 'Abgelehnt', in_auftrag: 'In Auftrag',
};

function fmt(n: number) { return (n ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €'; }
function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }

export default function QuotationDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const canEdit = hasPermission(user?.permissions, 'kostenvoranschlaege', 'bearbeiten');

  useEffect(() => {
    api.get(`/quotations/${id}`)
      .then((res) => setQuotation(res.data.data ?? res.data))
      .catch(() => toast.error('KVA konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  }, [id]);

  const updateStatus = async (status: QuotationStatus) => {
    try {
      await api.put(`/quotations/${id}/status`, { status });
      setQuotation((q) => q ? { ...q, status } : q);
      toast.success('Status aktualisiert.');
    } catch { toast.error('Fehler.'); }
  };

  const convertToOrder = async () => {
    if (!confirm('KVA in Auftrag umwandeln?')) return;
    setConverting(true);
    try {
      const res = await api.post(`/quotations/${id}/convert-to-order`);
      toast.success('Auftrag erstellt!');
      navigate(`/auftraege/${res.data.order?.id ?? res.data.id}`);
    } catch { toast.error('Fehler beim Umwandeln.'); }
    finally { setConverting(false); }
  };

  const downloadPdf = async () => {
    try {
      const res = await api.get(`/quotations/${id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a'); a.href = url; a.download = `KVA-${id}.pdf`; a.click();
    } catch { toast.error('PDF konnte nicht geladen werden.'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!quotation) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/kostenvoranschlaege')}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{quotation.quotation_number}</h1>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[quotation.status]}`}>{STATUS_LABELS[quotation.status]}</span>
            </div>
            <p className="text-sm text-muted-foreground">{quotation.title}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={downloadPdf}><Download className="mr-2 h-4 w-4" />PDF</Button>
          {canEdit && !quotation.converted_order_id && quotation.status === 'akzeptiert' && (
            <Button size="sm" onClick={convertToOrder} disabled={converting}>
              {converting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
              In Auftrag umwandeln
            </Button>
          )}
          {canEdit && (
            <Button variant="outline" asChild>
              <Link to={`/kostenvoranschlaege/${id}/bearbeiten`}><Pencil className="mr-2 h-4 w-4" />Bearbeiten</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Kunde</CardTitle></CardHeader>
          <CardContent>{quotation.customer ? <Link to={`/kunden/${quotation.customer.id}`} className="hover:underline text-primary font-medium">{quotation.customer.first_name} {quotation.customer.last_name}</Link> : '—'}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Fahrzeug</CardTitle></CardHeader>
          <CardContent>{quotation.vehicle ? `${quotation.vehicle.license_plate} – ${quotation.vehicle.brand} ${quotation.vehicle.model}` : '—'}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Gültig bis</CardTitle></CardHeader>
          <CardContent>{fmtDate(quotation.valid_until)}</CardContent>
        </Card>
      </div>

      {quotation.labor_items && quotation.labor_items.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Arbeitspositionen</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Beschreibung</TableHead><TableHead>Stunden</TableHead><TableHead>Stundensatz</TableHead><TableHead className="text-right">Gesamt</TableHead></TableRow></TableHeader>
              <TableBody>{quotation.labor_items.map((l) => (<TableRow key={l.id}><TableCell>{l.description}</TableCell><TableCell>{l.hours}h</TableCell><TableCell>{fmt(l.hourly_rate)}</TableCell><TableCell className="text-right">{fmt(l.total)}</TableCell></TableRow>))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {quotation.part_items && quotation.part_items.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Ersatzteile</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Bezeichnung</TableHead><TableHead>Menge</TableHead><TableHead>Einzelpreis</TableHead><TableHead className="text-right">Gesamt</TableHead></TableRow></TableHeader>
              <TableBody>{quotation.part_items.map((p) => (<TableRow key={p.id}><TableCell>{p.description}</TableCell><TableCell>{p.quantity}</TableCell><TableCell>{fmt(p.unit_price)}</TableCell><TableCell className="text-right">{fmt(p.total)}</TableCell></TableRow>))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-4">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Arbeitskosten</span><span>{fmt(quotation.total_labor_cost)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Teilekosten</span><span>{fmt(quotation.total_parts_cost)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">MwSt.</span><span>{fmt(quotation.total_tax)}</span></div>
            <div className="flex justify-between font-bold text-base pt-2 border-t"><span>Gesamt (brutto)</span><span>{fmt(quotation.total_gross)}</span></div>
          </div>
        </CardContent>
      </Card>

      {canEdit && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Status ändern</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Object.entries(STATUS_LABELS).map(([s, l]) => (
                <Button key={s} size="sm" variant={quotation.status === s ? 'default' : 'outline'} onClick={() => updateStatus(s as QuotationStatus)}>
                  {quotation.status === s && <CheckCircle className="mr-1 h-3 w-3" />}{l}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
