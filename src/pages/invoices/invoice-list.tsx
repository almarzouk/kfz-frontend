import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Plus, Search, Edit, Archive, ArchiveRestore, Receipt, RefreshCw, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Invoice, InvoiceStatus } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  entwurf:    'bg-slate-100 text-slate-700',
  versendet:  'bg-blue-100 text-blue-700',
  bezahlt:    'bg-emerald-100 text-emerald-700',
  ueberfaellig: 'bg-red-100 text-red-700',
  storniert:  'bg-slate-100 text-slate-400 line-through',
  teilbezahlt:'bg-amber-100 text-amber-700',
};

const STATUS_LABELS: Record<InvoiceStatus, string> = {
  entwurf: 'Entwurf', versendet: 'Versendet', bezahlt: 'Bezahlt',
  ueberfaellig: 'Überfällig', storniert: 'Storniert', teilbezahlt: 'Teilbezahlt',
};

function fmtMoney(n: number) {
  return (n ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €';
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('de-DE');
}

export default function InvoiceListPage() {
  const { user } = useAuthStore();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('alle');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const canCreate = hasPermission(user?.permissions, 'rechnungen', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'rechnungen', 'bearbeiten');
  const canArchive = hasPermission(user?.permissions, 'rechnungen', 'bearbeiten');

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean> = { page, per_page: 15 };
      if (search) params.search = search;
      if (statusFilter !== 'alle') params.status = statusFilter;
      if (showArchived) params.archived = true;
      const res = await api.get('/invoices', { params });
      setInvoices(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch {
      toast.error('Fehler beim Laden der Rechnungen.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, showArchived]);

  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  const handleArchive = async (id: number) => {
    if (!confirm('Rechnung archivieren?')) return;
    try {
      await api.post(`/invoices/${id}/archive`);
      toast.success('Rechnung archiviert.');
      fetchInvoices();
    } catch {
      toast.error('Fehler beim Archivieren.');
    }
  };

  const handleUnarchive = async (id: number) => {
    try {
      await api.post(`/invoices/${id}/unarchive`);
      toast.success('Rechnung wiederhergestellt.');
      fetchInvoices();
    } catch {
      toast.error('Fehler beim Wiederherstellen.');
    }
  };

  const isOverdue = (inv: Invoice) =>
    inv.status !== 'bezahlt' && inv.status !== 'storniert' && new Date(inv.due_date) < new Date();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Rechnungen</h1>
          <p className="text-sm text-muted-foreground">{total} Rechnungen gesamt</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={showArchived ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setShowArchived(v => !v); setPage(1); }}
          >
            <Archive className="mr-1.5 h-3.5 w-3.5" />
            {showArchived ? 'Archiv aktiv' : 'Archiv'}
          </Button>
          <Button variant="outline" size="icon" onClick={fetchInvoices}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          {!showArchived && canCreate && (
            <Button asChild>
              <Link to="/rechnungen/neu">
                <Plus className="mr-2 h-4 w-4" /> Neue Rechnung
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Rechnungsnummer, Kunde..." value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v ?? 'alle'); setPage(1); }}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="alle">Alle Status</SelectItem>
              {(Object.keys(STATUS_LABELS) as InvoiceStatus[]).map((k) => (
                <SelectItem key={k} value={k}>{STATUS_LABELS[k]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Re.-Nr.</TableHead>
                <TableHead>Kunde</TableHead>
                <TableHead>Datum</TableHead>
                <TableHead>Fälligkeit</TableHead>
                <TableHead className="text-right">Brutto</TableHead>
                <TableHead className="text-right">Bezahlt</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground">Laden...</TableCell></TableRow>
              ) : invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                    <Receipt className="h-10 w-10 mx-auto mb-2 opacity-40" />
                    Keine Rechnungen gefunden.
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((inv) => (
                  <TableRow key={inv.id} className={`hover:bg-muted/30 ${isOverdue(inv) ? 'bg-red-50/50' : ''}`}>
                    <TableCell className="font-mono text-sm font-semibold">
                      <span className="flex items-center gap-1">
                        {isOverdue(inv) && <AlertCircle className="h-3.5 w-3.5 text-red-500" />}
                        {inv.invoice_number}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {inv.customer
                        ? inv.customer.company_name || `${inv.customer.first_name} ${inv.customer.last_name}`
                        : '—'}
                    </TableCell>
                    <TableCell className="text-sm">{fmtDate(inv.invoice_date)}</TableCell>
                    <TableCell className={`text-sm ${isOverdue(inv) ? 'text-red-600 font-semibold' : ''}`}>
                      {fmtDate(inv.due_date)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">{fmtMoney(inv.total_gross)}</TableCell>
                    <TableCell className="text-right text-sm text-emerald-600">
                      {fmtMoney(inv.total_paid ?? 0)}
                    </TableCell>
                    <TableCell>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLES[inv.status]}`}>
                        {STATUS_LABELS[inv.status]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/rechnungen/${inv.id}`}>Details</Link>
                        </Button>
                        {!(inv as any).archived_at && canEdit && (
                          <>
                            <Button variant="ghost" size="icon" asChild>
                              <Link to={`/rechnungen/${inv.id}/bearbeiten`}><Edit className="h-4 w-4" /></Link>
                            </Button>
                            {canArchive && (
                              <Button variant="ghost" size="icon"
                                className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                onClick={() => handleArchive(inv.id)}>
                                <Archive className="h-4 w-4" />
                              </Button>
                            )}
                          </>
                        )}
                        {(inv as any).archived_at && canArchive && (
                          <Button variant="ghost" size="icon"
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                            onClick={() => handleUnarchive(inv.id)}>
                            <ArchiveRestore className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {lastPage > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
          <span className="px-4 py-1.5 text-sm text-muted-foreground">Seite {page} von {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
        </div>
      )}
    </div>
  );
}
