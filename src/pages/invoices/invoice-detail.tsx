import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Pencil, Download, Loader2, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Invoice, InvoiceStatus, PaymentMethod } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  entwurf: 'bg-slate-100 text-slate-700', versendet: 'bg-blue-100 text-blue-700',
  bezahlt: 'bg-emerald-100 text-emerald-700', ueberfaellig: 'bg-red-100 text-red-700',
  storniert: 'bg-gray-100 text-gray-400', teilbezahlt: 'bg-amber-100 text-amber-700',
};
const STATUS_LABELS: Record<InvoiceStatus, string> = {
  entwurf: 'Entwurf', versendet: 'Versendet', bezahlt: 'Bezahlt',
  ueberfaellig: 'Überfällig', storniert: 'Storniert', teilbezahlt: 'Teilbezahlt',
};
const PM_LABELS: Record<PaymentMethod, string> = {
  bar: 'Bar', ec_karte: 'EC-Karte', kreditkarte: 'Kreditkarte',
  ueberweisung: 'Überweisung', paypal: 'PayPal', sonstiges: 'Sonstiges',
};

function fmt(n: number) { return (n ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €'; }
function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }

export default function InvoiceDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bar');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [paying, setPaying] = useState(false);
  const canEdit = hasPermission(user?.permissions, 'rechnungen', 'bearbeiten');

  const load = () => {
    api.get(`/invoices/${id}`)
      .then((res) => setInvoice(res.data.data ?? res.data))
      .catch(() => toast.error('Rechnung konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const downloadPdf = async () => {
    try {
      const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a'); a.href = url; a.download = `Rechnung-${id}.pdf`; a.click();
    } catch { toast.error('PDF konnte nicht geladen werden.'); }
  };

  const addPayment = async () => {
    if (!payAmount || Number(payAmount) <= 0) return toast.error('Betrag eingeben.');
    setPaying(true);
    try {
      await api.post(`/invoices/${id}/payments`, { amount: Number(payAmount), payment_method: payMethod, payment_date: payDate });
      toast.success('Zahlung erfasst.');
      setPayAmount('');
      load();
    } catch { toast.error('Fehler beim Erfassen.'); }
    finally { setPaying(false); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!invoice) return null;

  const remaining = invoice.total_gross - (invoice.total_paid ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/rechnungen')}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{invoice.invoice_number}</h1>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[invoice.status]}`}>{STATUS_LABELS[invoice.status]}</span>
            </div>
            <p className="text-sm text-muted-foreground">Fällig: {fmtDate(invoice.due_date)}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={downloadPdf}><Download className="mr-2 h-4 w-4" />PDF</Button>
          {canEdit && (
            <Button variant="outline" asChild><Link to={`/rechnungen/${id}/bearbeiten`}><Pencil className="mr-2 h-4 w-4" />Bearbeiten</Link></Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Kunde</CardTitle></CardHeader>
          <CardContent>{invoice.customer ? <Link to={`/kunden/${invoice.customer.id}`} className="hover:underline text-primary font-medium">{invoice.customer.first_name} {invoice.customer.last_name}</Link> : '—'}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Rechnungsdatum</CardTitle></CardHeader>
          <CardContent>{fmtDate(invoice.invoice_date)}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Offener Betrag</CardTitle></CardHeader>
          <CardContent className={`font-bold text-lg ${remaining > 0 && invoice.status !== 'bezahlt' ? 'text-red-600' : 'text-emerald-600'}`}>{fmt(remaining)}</CardContent>
        </Card>
      </div>

      {invoice.items && invoice.items.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Positionen</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Beschreibung</TableHead><TableHead>Menge</TableHead><TableHead>Einzelpreis</TableHead><TableHead>MwSt.</TableHead><TableHead className="text-right">Gesamt</TableHead></TableRow></TableHeader>
              <TableBody>
                {invoice.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.description}</TableCell>
                    <TableCell>{item.quantity} {item.unit}</TableCell>
                    <TableCell>{fmt(item.unit_price)}</TableCell>
                    <TableCell>{item.tax_rate}%</TableCell>
                    <TableCell className="text-right font-medium">{fmt(item.total_gross)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="mt-4 space-y-1 text-sm text-right">
              <div>Netto: {fmt(invoice.total_net)}</div>
              <div>MwSt.: {fmt(invoice.total_tax)}</div>
              <div className="font-bold text-base">Brutto: {fmt(invoice.total_gross)}</div>
            </div>
          </CardContent>
        </Card>
      )}

      {invoice.payments && invoice.payments.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Zahlungseingänge</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Datum</TableHead><TableHead>Methode</TableHead><TableHead className="text-right">Betrag</TableHead></TableRow></TableHeader>
              <TableBody>{invoice.payments.map((p) => (<TableRow key={p.id}><TableCell>{fmtDate(p.payment_date)}</TableCell><TableCell>{PM_LABELS[p.payment_method] ?? p.payment_method}</TableCell><TableCell className="text-right font-medium">{fmt(p.amount)}</TableCell></TableRow>))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {canEdit && invoice.status !== 'bezahlt' && invoice.status !== 'storniert' && (
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><CreditCard className="h-4 w-4" />Zahlung erfassen</CardTitle></CardHeader>
          <CardContent>
            <div className="flex gap-3 flex-wrap">
              <input type="number" placeholder="Betrag" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="border rounded px-3 py-2 text-sm w-32" />
              <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="border rounded px-3 py-2 text-sm" />
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="border rounded px-3 py-2 text-sm">
                {Object.entries(PM_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <Button onClick={addPayment} disabled={paying}>
                {paying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Zahlung buchen
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
