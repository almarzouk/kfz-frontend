import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  BookOpen, Plus, TrendingUp, TrendingDown, Euro, Loader2, Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface CashBookEntry {
  id: number;
  date: string;
  type: 'einnahme' | 'ausgabe';
  amount: number;
  description: string;
  payment_id?: number;
  created_at: string;
  creator?: { name: string };
}

interface Stats {
  total_einnahmen: number;
  total_ausgaben: number;
  balance: number;
  month_einnahmen: number;
  month_ausgaben: number;
  month_balance: number;
}

export default function CashbookPage() {
  const [entries, setEntries] = useState<CashBookEntry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [addDialog, setAddDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    type: 'einnahme',
    amount: '',
    description: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, per_page: 25 };
      if (typeFilter !== 'all') params.type = typeFilter;
      if (from) params.from = from;
      if (to) params.to = to;
      const r = await api.get('/cash-book', { params });
      setEntries(r.data.entries.data);
      setLastPage(r.data.entries.last_page);
      setStats(r.data.stats);
    } catch {
      toast.error('Fehler beim Laden.');
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, from, to]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async () => {
    if (!form.description || !form.amount) {
      toast.error('Bitte alle Pflichtfelder ausfüllen.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/cash-book', {
        ...form,
        amount: Number(form.amount),
      });
      toast.success('Kassenbucheintrag erstellt.');
      setAddDialog(false);
      setForm({ date: new Date().toISOString().split('T')[0], type: 'einnahme', amount: '', description: '' });
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/cash-book/${deleteId}`);
      toast.success('Eintrag gelöscht.');
      setDeleteId(null);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler beim Löschen.');
    }
  };

  const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kassenbuch</h1>
          <p className="text-muted-foreground text-sm">Einnahmen und Ausgaben im Überblick</p>
        </div>
        <Button onClick={() => setAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" /> Eintrag hinzufügen
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <Card className="col-span-2 md:col-span-1 lg:col-span-2">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-500/10">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Gesamt Einnahmen</p>
                <p className="text-xl font-bold text-green-600">{fmt(stats.total_einnahmen)} €</p>
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-2 md:col-span-1 lg:col-span-2">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10">
                <TrendingDown className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Gesamt Ausgaben</p>
                <p className="text-xl font-bold text-red-600">{fmt(stats.total_ausgaben)} €</p>
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-2 lg:col-span-2">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${stats.balance >= 0 ? 'bg-primary/10' : 'bg-red-500/10'}`}>
                <Euro className={`h-5 w-5 ${stats.balance >= 0 ? 'text-primary' : 'text-red-600'}`} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Saldo</p>
                <p className={`text-xl font-bold ${stats.balance >= 0 ? 'text-primary' : 'text-red-600'}`}>
                  {fmt(stats.balance)} €
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* This month summary */}
      {stats && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground uppercase tracking-wide">Dieser Monat</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-8">
              <div>
                <p className="text-xs text-muted-foreground">Einnahmen</p>
                <p className="text-lg font-bold text-green-600">{fmt(stats.month_einnahmen)} €</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Ausgaben</p>
                <p className="text-lg font-bold text-red-600">{fmt(stats.month_ausgaben)} €</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Saldo</p>
                <p className={`text-lg font-bold ${stats.month_balance >= 0 ? 'text-primary' : 'text-red-600'}`}>
                  {fmt(stats.month_balance)} €
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <Select value={typeFilter} onValueChange={(v) => { if (!v) return; setTypeFilter(v); setPage(1); }}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle</SelectItem>
              <SelectItem value="einnahme">Einnahmen</SelectItem>
              <SelectItem value="ausgabe">Ausgaben</SelectItem>
            </SelectContent>
          </Select>
          <Input type="date" className="w-40" placeholder="Von" value={from}
            onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <Input type="date" className="w-40" placeholder="Bis" value={to}
            onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          {(typeFilter !== 'all' || from || to) && (
            <Button variant="ghost" onClick={() => { setTypeFilter('all'); setFrom(''); setTo(''); setPage(1); }}>
              Zurücksetzen
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <BookOpen className="h-10 w-10 opacity-20" />
              <p className="text-sm">Keine Einträge gefunden</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Datum</TableHead>
                  <TableHead>Typ</TableHead>
                  <TableHead>Beschreibung</TableHead>
                  <TableHead className="text-right">Betrag</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-sm">
                      {new Date(entry.date).toLocaleDateString('de-DE')}
                    </TableCell>
                    <TableCell>
                      {entry.type === 'einnahme' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 px-2.5 py-0.5 text-xs font-medium">
                          <TrendingUp className="h-3 w-3" /> Einnahme
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200 px-2.5 py-0.5 text-xs font-medium">
                          <TrendingDown className="h-3 w-3" /> Ausgabe
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm max-w-xs truncate">{entry.description}</TableCell>
                    <TableCell className={`text-right font-bold ${entry.type === 'einnahme' ? 'text-green-600' : 'text-red-600'}`}>
                      {entry.type === 'einnahme' ? '+' : '-'}{fmt(Number(entry.amount))} €
                    </TableCell>
                    <TableCell>
                      {!entry.payment_id && (
                        <Button variant="ghost" size="icon" className="text-destructive"
                          onClick={() => setDeleteId(entry.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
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

      {/* Add Entry Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Kassenbucheintrag hinzufügen</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Datum *</Label>
                <Input type="date" value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Typ *</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v ?? '' }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="einnahme">Einnahme</SelectItem>
                    <SelectItem value="ausgabe">Ausgabe</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Betrag (€) *</Label>
              <Input type="number" step="0.01" min={0} placeholder="0,00"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Beschreibung *</Label>
              <Textarea value={form.description} rows={3}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>Abbrechen</Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Hinzufügen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Eintrag löschen?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Dieser manuelle Eintrag wird dauerhaft gelöscht.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Abbrechen</Button>
            <Button className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleDelete}>Löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
