import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  AlertTriangle,
  Package,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Part, PartCategory } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const UNIT_LABELS: Record<string, string> = {
  stueck: 'Stk.', liter: 'L', meter: 'm', kg: 'kg', satz: 'Satz',
};

function fmt(n: number) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function PartListPage() {
  const { user } = useAuthStore();
  const [parts, setParts] = useState<Part[]>([]);
  const [categories, setCategories] = useState<PartCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('alle');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const canCreate = hasPermission(user?.permissions, 'ersatzteile', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'ersatzteile', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'ersatzteile', 'loeschen');

  const fetchParts = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean> = { page, per_page: 20 };
      if (search) params.search = search;
      if (categoryFilter !== 'alle') params.category_id = categoryFilter;
      if (lowStockOnly) params.low_stock = true;
      const res = await api.get('/parts', { params });
      setParts(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch {
      toast.error('Fehler beim Laden der Ersatzteile.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, lowStockOnly]);

  useEffect(() => {
    api.get('/part-categories')
      .then((res) => setCategories(res.data.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => { fetchParts(); }, [fetchParts]);

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    if (!confirm('Ersatzteil wirklich löschen?')) return;
    try {
      await api.delete(`/parts/${id}`);
      toast.success('Ersatzteil gelöscht.');
      fetchParts();
    } catch {
      toast.error('Fehler beim Löschen.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Ersatzteile</h1>
          <p className="text-sm text-muted-foreground">{total} Artikel im Lager</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={fetchParts}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button variant="outline" asChild>
            <Link to="/ersatzteile/bestellvorschlaege">
              <ShoppingCart className="mr-2 h-4 w-4" /> Bestellvorschläge
            </Link>
          </Button>
          {canCreate && (
            <Button asChild>
              <Link to="/ersatzteile/neu">
                <Plus className="mr-2 h-4 w-4" /> Neues Teil
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Artikelnummer, Name, OEM..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v ?? 'alle'); setPage(1); }}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Kategorie" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alle">Alle Kategorien</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={lowStockOnly ? 'destructive' : 'outline'}
            onClick={() => { setLowStockOnly((v) => !v); setPage(1); }}
            className="gap-2"
          >
            <AlertTriangle className="h-4 w-4" />
            Niedriger Bestand
          </Button>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Artikelnr.</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead className="text-right">Bestand</TableHead>
                <TableHead className="text-right">EK</TableHead>
                <TableHead className="text-right">VK</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                    Laden...
                  </TableCell>
                </TableRow>
              ) : parts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                    <Package className="h-10 w-10 mx-auto mb-2 opacity-40" />
                    Keine Ersatzteile gefunden.
                  </TableCell>
                </TableRow>
              ) : (
                parts.map((part) => {
                  const isLow = part.stock_quantity <= part.min_stock_quantity;
                  return (
                    <TableRow key={part.id} className="hover:bg-muted/30">
                      <TableCell className="font-mono text-sm">{part.article_number}</TableCell>
                      <TableCell>
                        <div className="font-medium">{part.name}</div>
                        {part.manufacturer && (
                          <div className="text-xs text-muted-foreground">{part.manufacturer}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{part.category?.name ?? '—'}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={`font-semibold ${isLow ? 'text-red-600' : ''}`}>
                          {part.stock_quantity} {UNIT_LABELS[part.unit] ?? part.unit}
                        </span>
                        {isLow && <AlertTriangle className="inline ml-1 h-3.5 w-3.5 text-red-500" />}
                      </TableCell>
                      <TableCell className="text-right text-sm">{fmt(part.purchase_price)} €</TableCell>
                      <TableCell className="text-right font-semibold">{fmt(part.selling_price)} €</TableCell>
                      <TableCell>
                        {part.is_active ? (
                          <Badge variant="outline" className="text-emerald-600 border-emerald-300">Aktiv</Badge>
                        ) : (
                          <Badge variant="outline" className="text-slate-500">Inaktiv</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/ersatzteile/${part.id}`}>Details</Link>
                          </Button>
                          {canEdit && (
                            <Button variant="ghost" size="icon" asChild>
                              <Link to={`/ersatzteile/${part.id}/bearbeiten`}>
                                <Edit className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(part.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {lastPage > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Zurück
          </Button>
          <span className="px-4 py-1.5 text-sm text-muted-foreground">
            Seite {page} von {lastPage}
          </span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
            Weiter
          </Button>
        </div>
      )}
    </div>
  );
}
