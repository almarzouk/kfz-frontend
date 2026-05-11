import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Bell, Plus, ExternalLink, Loader2, CheckCircle, FileText, Search, X,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface Reminder {
  id: number;
  level: number;
  reminder_date: string;
  due_date: string;
  fee: number;
  sent_at?: string;
  notes?: string;
  invoice?: {
    id: number;
    invoice_number: string;
    customer?: { first_name: string; last_name: string; company_name?: string };
  };
}

const LEVEL_COLORS: Record<number, string> = {
  1: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  2: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  3: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
};

function customerName(c?: { first_name: string; last_name: string; company_name?: string }) {
  if (!c) return '–';
  return c.company_name || `${c.first_name} ${c.last_name}`;
}

interface InvoiceSuggestion {
  id: number;
  invoice_number: string;
  total_gross: number;
  customer?: { first_name: string; last_name: string; company_name?: string };
}

export default function ReminderListPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [addDialog, setAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    invoice_id: '',
    level: '1',
    reminder_date: new Date().toISOString().split('T')[0],
    due_date: '',
    fee: '0',
    notes: '',
  });

  // Invoice search for dialog
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceSuggestions, setInvoiceSuggestions] = useState<InvoiceSuggestion[]>([]);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceSuggestion | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, per_page: 15 };
      if (level !== 'all') params.level = level;
      if (search.trim()) params.search = search.trim();
      const r = await api.get('/reminders', { params });
      setReminders(r.data.reminders.data);
      setLastPage(r.data.reminders.last_page);
      setTotal(r.data.reminders.total ?? 0);
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }, [page, level, search]);

  // Search invoices for dialog — load recent unpaid on open, filter by search
  useEffect(() => {
    if (!addDialog) return;
    setInvoiceLoading(true);
    const timer = setTimeout(() => {
      const params: Record<string, any> = {
        per_page: 10,
        status: 'ueberfaellig,versendet,teilbezahlt,entwurf',
      };
      if (invoiceSearch.trim().length > 0) params.search = invoiceSearch.trim();
      api.get('/invoices', { params })
        .then(res => setInvoiceSuggestions(res.data.data ?? []))
        .catch(() => {})
        .finally(() => setInvoiceLoading(false));
    }, invoiceSearch.trim().length > 0 ? 300 : 0);
    return () => clearTimeout(timer);
  }, [invoiceSearch, addDialog]);

  useEffect(() => { load(); }, [load]);

  const markSent = async (id: number) => {
    try {
      await api.post(`/reminders/${id}/mark-sent`);
      toast.success('Als versendet markiert.');
      load();
    } catch {
      toast.error('Fehler.');
    }
  };

  const openAddDialog = () => {
    setForm({ invoice_id: '', level: '1', reminder_date: new Date().toISOString().split('T')[0], due_date: '', fee: '0', notes: '' });
    setInvoiceSearch('');
    setInvoiceSuggestions([]);
    setSelectedInvoice(null);
    setAddDialog(true);
  };

  const handleAdd = async () => {
    if (!selectedInvoice && !form.invoice_id) {
      toast.error('Bitte eine Rechnung auswählen.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/reminders', {
        ...form,
        invoice_id: selectedInvoice ? selectedInvoice.id : Number(form.invoice_id),
        level: Number(form.level),
        fee: Number(form.fee),
      });
      toast.success('Mahnung erstellt.');
      setAddDialog(false);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    } finally {
      setSaving(false);
    }
  };

  const downloadPdf = (id: number) => {
    window.open(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api'}/reminders/${id}/pdf`, '_blank');
  };

  const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mahnungen</h1>
          <p className="text-muted-foreground text-sm">{total > 0 ? `${total} Mahnungen gesamt` : 'Mahnwesen verwalten'}</p>
        </div>
        <Button onClick={openAddDialog}>
          <Plus className="h-4 w-4 mr-2" /> Neue Mahnung
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          {/* Search by invoice number or customer */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 pr-8"
              placeholder="Rechnungsnummer oder Kunde suchen…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
            {search && (
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => { setSearch(''); setPage(1); }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select value={level} onValueChange={(v) => { if (!v) return; setLevel(v); setPage(1); }}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle Stufen</SelectItem>
              <SelectItem value="1">Mahnung 1. Stufe</SelectItem>
              <SelectItem value="2">Mahnung 2. Stufe</SelectItem>
              <SelectItem value="3">Mahnung 3. Stufe</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : reminders.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <Bell className="h-10 w-10 opacity-20" />
              <p className="text-sm">Keine Mahnungen gefunden</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Stufe</TableHead>
                  <TableHead>Rechnung</TableHead>
                  <TableHead>Kunde</TableHead>
                  <TableHead>Mahndatum</TableHead>
                  <TableHead>Neue Fälligkeit</TableHead>
                  <TableHead className="text-right">Mahngebühr</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {reminders.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${LEVEL_COLORS[r.level] ?? ''}`}>
                        Stufe {r.level}
                      </span>
                    </TableCell>
                    <TableCell>
                      {r.invoice ? (
                        <Link to={`/rechnungen/${r.invoice.id}`}
                          className="flex items-center gap-1 font-mono text-sm text-primary hover:underline">
                          {r.invoice.invoice_number}
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </Link>
                      ) : '–'}
                    </TableCell>
                    <TableCell className="text-sm">{customerName(r.invoice?.customer)}</TableCell>
                    <TableCell className="text-sm">{new Date(r.reminder_date).toLocaleDateString('de-DE')}</TableCell>
                    <TableCell className="text-sm font-semibold text-red-600">
                      {new Date(r.due_date).toLocaleDateString('de-DE')}
                    </TableCell>
                    <TableCell className="text-right text-sm">{fmt(Number(r.fee))} €</TableCell>
                    <TableCell>
                      {r.sent_at ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-600">
                          <CheckCircle className="h-3 w-3" />
                          Versendet
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Nicht versendet</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" title="PDF herunterladen"
                          onClick={() => downloadPdf(r.id)}>
                          <FileText className="h-4 w-4" />
                        </Button>
                        {!r.sent_at && (
                          <Button variant="ghost" size="icon" title="Als versendet markieren"
                            onClick={() => markSent(r.id)}>
                            <CheckCircle className="h-4 w-4 text-green-600" />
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

      {lastPage > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
          <span className="text-sm text-muted-foreground">Seite {page} / {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Neue Mahnung erstellen</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">

            {/* Invoice search */}
            <div className="space-y-1.5">
              <Label>Rechnung suchen *</Label>
              {selectedInvoice ? (
                <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
                  <div>
                    <p className="text-sm font-semibold font-mono">{selectedInvoice.invoice_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedInvoice.customer
                        ? (selectedInvoice.customer.company_name || `${selectedInvoice.customer.first_name} ${selectedInvoice.customer.last_name}`)
                        : ''}
                      {' · '}
                      {Number(selectedInvoice.total_gross).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €
                    </p>
                  </div>
                  <button
                    onClick={() => { setSelectedInvoice(null); setInvoiceSearch(''); setForm(f => ({ ...f, invoice_id: '' })); }}
                    className="text-muted-foreground hover:text-destructive ml-2"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="Rechnungsnummer oder Kunde suchen…"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    autoFocus
                  />
                  {invoiceLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                  {invoiceSuggestions.length > 0 && (
                    <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-lg border bg-popover shadow-lg overflow-hidden">
                      {invoiceSuggestions.map(inv => (
                        <button
                          key={inv.id}
                          type="button"
                          className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-accent text-sm text-left"
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setForm(f => ({ ...f, invoice_id: String(inv.id) }));
                            setInvoiceSearch('');
                            setInvoiceSuggestions([]);
                          }}
                        >
                          <span>
                            <span className="font-mono font-semibold">{inv.invoice_number}</span>
                            {inv.customer && (
                              <span className="text-muted-foreground ml-2">
                                {inv.customer.company_name || `${inv.customer.first_name} ${inv.customer.last_name}`}
                              </span>
                            )}
                          </span>
                          <span className="text-muted-foreground ml-4 shrink-0">
                            {Number(inv.total_gross).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {!invoiceLoading && invoiceSuggestions.length === 0 && (
                    <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-lg border bg-popover shadow-lg px-3 py-3 text-sm text-muted-foreground">
                      {invoiceSearch.trim().length > 0
                        ? 'Keine offenen Rechnungen gefunden.'
                        : 'Keine offenen Rechnungen vorhanden.'}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Mahnstufe *</Label>
                <Select value={form.level} onValueChange={(v) => setForm((f) => ({ ...f, level: v ?? '' }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1. Mahnung</SelectItem>
                    <SelectItem value="2">2. Mahnung</SelectItem>
                    <SelectItem value="3">3. Mahnung (Letzte)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Mahngebühr (€)</Label>
                <Input type="number" step="0.01" min={0} value={form.fee}
                  onChange={(e) => setForm((f) => ({ ...f, fee: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Mahndatum *</Label>
                <Input type="date" value={form.reminder_date}
                  onChange={(e) => setForm((f) => ({ ...f, reminder_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Neue Fälligkeit *</Label>
                <Input type="date" value={form.due_date}
                  onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Notizen</Label>
                <Textarea value={form.notes} rows={3}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>Abbrechen</Button>
            <Button onClick={handleAdd} disabled={saving || (!selectedInvoice && !form.invoice_id)}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Mahnung erstellen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
