import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Loader2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Payment, PaymentMethod } from '@/types';

const PM_LABELS: Record<PaymentMethod, string> = {
  bar: 'Bar', ec_karte: 'EC-Karte', kreditkarte: 'Kreditkarte',
  ueberweisung: 'Überweisung', paypal: 'PayPal', sonstiges: 'Sonstiges',
};

interface PaymentWithInvoice extends Payment {
  invoice?: { id: number; invoice_number: string; customer?: { first_name: string; last_name: string } };
}

function fmt(n: number) { return (n ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €'; }
function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }

export default function PaymentListPage() {
  const [payments, setPayments] = useState<PaymentWithInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('alle');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 20 };
      if (search) params.search = search;
      if (methodFilter !== 'alle') params.payment_method = methodFilter;
      const res = await api.get('/payments', { params });
      setPayments(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, [page, search, methodFilter]);

  useEffect(() => { fetch(); }, [fetch]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Zahlungseingänge</h1>
        <p className="text-sm text-muted-foreground">{total} Zahlungen gesamt</p>
      </div>
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Rechnungsnummer, Referenz…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={methodFilter} onValueChange={(v) => { setMethodFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Methoden</SelectItem>
                {Object.entries(PM_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {loading ? (<div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>)
            : payments.length === 0 ? (<div className="text-center py-12 text-muted-foreground">Keine Zahlungen gefunden.</div>)
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Datum</TableHead>
                    <TableHead>Rechnung</TableHead>
                    <TableHead>Kunde</TableHead>
                    <TableHead>Methode</TableHead>
                    <TableHead>Referenz</TableHead>
                    <TableHead className="text-right">Betrag</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{fmtDate(p.payment_date)}</TableCell>
                      <TableCell>
                        {p.invoice ? (
                          <Link to={`/rechnungen/${p.invoice.id}`} className="flex items-center gap-1 text-primary hover:underline">
                            {p.invoice.invoice_number}<ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : '—'}
                      </TableCell>
                      <TableCell>{p.invoice?.customer ? `${p.invoice.customer.first_name} ${p.invoice.customer.last_name}` : '—'}</TableCell>
                      <TableCell>{PM_LABELS[p.payment_method] ?? p.payment_method}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.reference ?? '—'}</TableCell>
                      <TableCell className="text-right font-semibold text-emerald-600">{fmt(p.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          {lastPage > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
              <span className="text-sm text-muted-foreground flex items-center">Seite {page} / {lastPage}</span>
              <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
