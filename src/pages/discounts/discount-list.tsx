import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Tag, Plus, Loader2, Search, X, Copy, CheckCircle2,
  ToggleLeft, ToggleRight, Trash2, Edit, Percent, Euro,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

interface DiscountCode {
  id: number;
  code: string;
  description: string | null;
  type: 'percent' | 'fixed';
  value: string;
  min_order_value: string | null;
  max_uses: number | null;
  uses_count: number;
  is_active: boolean;
  valid_from: string | null;
  valid_until: string | null;
  applicable_to: string;
  creator: { id: number; name: string } | null;
  created_at: string;
}

const BLANK: {
  code: string;
  description: string;
  type: 'percent' | 'fixed';
  value: string;
  min_order_value: string;
  max_uses: string;
  valid_from: string;
  valid_until: string;
  applicable_to: string;
  is_active: boolean;
} = {
  code: '', description: '', type: 'percent', value: '',
  min_order_value: '', max_uses: '', valid_from: '', valid_until: '',
  applicable_to: 'all', is_active: true,
};

export default function DiscountListPage() {
  const [codes, setCodes]       = useState<DiscountCode[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [showAdd, setShowAdd]   = useState(false);
  const [editCode, setEditCode] = useState<DiscountCode | null>(null);
  const [form, setForm]         = useState({ ...BLANK });
  const [saving, setSaving]     = useState(false);
  const [copied, setCopied]     = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    const params: Record<string, any> = { per_page: 50 };
    if (search.trim()) params.search = search.trim();
    api.get('/discount-codes', { params })
      .then(res => {
        setCodes(res.data.data ?? []);
        setTotal(res.data.total ?? 0);
      })
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm({ ...BLANK }); setEditCode(null); setShowAdd(true); };
  const openEdit = (c: DiscountCode) => {
    setEditCode(c);
    setForm({
      code: c.code, description: c.description ?? '',
      type: c.type, value: c.value,
      min_order_value: c.min_order_value ?? '',
      max_uses: c.max_uses ? String(c.max_uses) : '',
      valid_from: c.valid_from ?? '', valid_until: c.valid_until ?? '',
      applicable_to: c.applicable_to, is_active: c.is_active,
    });
    setShowAdd(true);
  };

  const handleSave = async () => {
    if (!form.value) { toast.error('Bitte einen Wert angeben.'); return; }
    setSaving(true);
    const payload = {
      ...form,
      value: parseFloat(form.value),
      min_order_value: form.min_order_value ? parseFloat(form.min_order_value) : null,
      max_uses: form.max_uses ? parseInt(form.max_uses) : null,
      valid_from: form.valid_from || null,
      valid_until: form.valid_until || null,
    };
    try {
      if (editCode) {
        await api.put(`/discount-codes/${editCode.id}`, payload);
        toast.success('Code aktualisiert.');
      } else {
        await api.post('/discount-codes', payload);
        toast.success('Code erstellt.');
      }
      setShowAdd(false);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler.');
    } finally { setSaving(false); }
  };

  const handleToggle = async (code: DiscountCode) => {
    try {
      await api.post(`/discount-codes/${code.id}/toggle`);
      setCodes(prev => prev.map(c => c.id === code.id ? { ...c, is_active: !c.is_active } : c));
      toast.success(code.is_active ? 'Deaktiviert.' : 'Aktiviert.');
    } catch { toast.error('Fehler.'); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Code löschen?')) return;
    try {
      await api.delete(`/discount-codes/${id}`);
      setCodes(prev => prev.filter(c => c.id !== id));
      toast.success('Gelöscht.');
    } catch { toast.error('Fehler.'); }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  const fmtValue = (c: DiscountCode) =>
    c.type === 'percent' ? `${c.value}%` : `${Number(c.value).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €`;

  const usageRatio = (c: DiscountCode) =>
    c.max_uses ? Math.min(100, Math.round((c.uses_count / c.max_uses) * 100)) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rabatte & Aktionen</h1>
          <p className="text-muted-foreground text-sm">{total} Gutscheincodes</p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4 mr-2" /> Neuer Code
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9 pr-8" placeholder="Code oder Beschreibung suchen…"
              value={search} onChange={e => setSearch(e.target.value)} />
            {search && (
              <button className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setSearch('')}><X className="h-3.5 w-3.5" /></button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : codes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Tag className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p>Noch keine Gutscheincodes erstellt.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={openAdd}>
                <Plus className="h-4 w-4 mr-1" /> Ersten Code erstellen
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="text-xs">Code</TableHead>
                  <TableHead className="text-xs">Beschreibung</TableHead>
                  <TableHead className="text-xs">Wert</TableHead>
                  <TableHead className="text-xs">Nutzung</TableHead>
                  <TableHead className="text-xs">Gültigkeit</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                  <TableHead className="text-xs text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {codes.map(code => {
                  const ratio = usageRatio(code);
                  return (
                    <TableRow key={code.id} className={cn(!code.is_active && 'opacity-50')}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-sm bg-slate-100 px-2 py-0.5 rounded">
                            {code.code}
                          </span>
                          <button onClick={() => copyCode(code.code)}
                            className="text-muted-foreground hover:text-foreground">
                            {copied === code.code
                              ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {code.description ?? '–'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {code.type === 'percent'
                            ? <Percent className="h-3.5 w-3.5 text-blue-500" />
                            : <Euro className="h-3.5 w-3.5 text-emerald-500" />}
                          <span className="font-semibold text-sm">{fmtValue(code)}</span>
                        </div>
                        {code.min_order_value && (
                          <p className="text-[11px] text-muted-foreground">
                            ab {Number(code.min_order_value).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <span className="font-semibold">{code.uses_count}</span>
                          {code.max_uses && <span className="text-muted-foreground"> / {code.max_uses}</span>}
                        </div>
                        {ratio !== null && (
                          <div className="mt-1 h-1.5 w-20 rounded-full bg-muted overflow-hidden">
                            <div
                              className={cn('h-full rounded-full', ratio >= 90 ? 'bg-red-500' : ratio >= 50 ? 'bg-amber-500' : 'bg-emerald-500')}
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {code.valid_from && <p>ab: {new Date(code.valid_from).toLocaleDateString('de-DE')}</p>}
                        {code.valid_until && <p>bis: {new Date(code.valid_until).toLocaleDateString('de-DE')}</p>}
                        {!code.valid_from && !code.valid_until && '–'}
                      </TableCell>
                      <TableCell>
                        <button onClick={() => handleToggle(code)}>
                          {code.is_active
                            ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 cursor-pointer text-xs">Aktiv</Badge>
                            : <Badge variant="secondary" className="cursor-pointer text-xs">Inaktiv</Badge>}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(code)}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={() => handleDelete(code.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editCode ? 'Code bearbeiten' : 'Neuer Gutscheincode'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Code {editCode ? '' : '(leer = automatisch)'}</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                  placeholder="z.B. SOMMER25"
                  disabled={!!editCode}
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Rabatttyp *</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Prozent (%)</SelectItem>
                    <SelectItem value="fixed">Festbetrag (€)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Wert * {form.type === 'percent' ? '(%)' : '(€)'}</Label>
                <Input type="number" step="0.01" min="0.01"
                  value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Mindestbestellwert (€)</Label>
                <Input type="number" step="0.01" min="0"
                  value={form.min_order_value}
                  onChange={e => setForm(f => ({ ...f, min_order_value: e.target.value }))}
                  placeholder="Optional" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Beschreibung</Label>
              <Input value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="z.B. Sommeraktion 2026" />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Max. Nutzungen</Label>
                <Input type="number" min={1}
                  value={form.max_uses} onChange={e => setForm(f => ({ ...f, max_uses: e.target.value }))}
                  placeholder="∞" />
              </div>
              <div className="space-y-1.5">
                <Label>Gültig ab</Label>
                <Input type="date" value={form.valid_from}
                  onChange={e => setForm(f => ({ ...f, valid_from: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Gültig bis</Label>
                <Input type="date" value={form.valid_until}
                  onChange={e => setForm(f => ({ ...f, valid_until: e.target.value }))} />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))}>
                {form.is_active
                  ? <ToggleRight className="h-6 w-6 text-emerald-500" />
                  : <ToggleLeft className="h-6 w-6 text-slate-400" />}
              </button>
              <Label>{form.is_active ? 'Aktiv' : 'Inaktiv'}</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Abbrechen</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editCode ? 'Speichern' : 'Erstellen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
