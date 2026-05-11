import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ArrowLeft,
  Loader2,
  Pencil,
  Trash2,
  Package,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  ClipboardList,
  ShoppingCart,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Part } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

interface StockMovement {
  id: number;
  type: string;
  quantity: number;
  notes: string | null;
  performed_by: number;
  created_at: string;
}

const UNIT_LABELS: Record<string, string> = {
  stueck: 'Stk.', liter: 'L', meter: 'm', kg: 'kg', satz: 'Satz',
};

const MOVEMENT_TYPES: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  eingang:  { label: 'Eingang',   icon: TrendingUp,   color: 'text-emerald-600' },
  ausgang:  { label: 'Ausgang',   icon: TrendingDown, color: 'text-red-500' },
  korrektur:{ label: 'Korrektur', icon: RotateCcw,    color: 'text-blue-500' },
  inventur: { label: 'Inventur',  icon: ClipboardList,color: 'text-violet-600' },
};

export default function PartDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [part, setPart] = useState<Part & { stockMovements?: StockMovement[] } | null>(null);
  const [loading, setLoading] = useState(true);

  const canEdit   = hasPermission(user?.permissions, 'ersatzteile', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'ersatzteile', 'loeschen');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.get(`/parts/${id}`)
      .then((res) => setPart(res.data.part))
      .catch(() => toast.error('Fehler beim Laden des Ersatzteils.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!confirm('Ersatzteil wirklich löschen?')) return;
    try {
      await api.delete(`/parts/${id}`);
      toast.success('Ersatzteil gelöscht.');
      navigate('/ersatzteile');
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

  if (!part) return null;

  const isLowStock = part.stock_quantity <= part.min_stock_quantity;
  const needsReorder = part.reorder_point > 0 && part.stock_quantity <= part.reorder_point;
  const unit = UNIT_LABELS[part.unit] ?? part.unit;
  const margin = part.purchase_price > 0
    ? (((part.selling_price - part.purchase_price) / part.purchase_price) * 100).toFixed(1)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/ersatzteile')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold">{part.name}</h1>
              {!part.is_active && <Badge variant="outline" className="text-muted-foreground">Inaktiv</Badge>}
              {isLowStock && (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="h-3 w-3" /> Niedriger Bestand
                </Badge>
              )}
              {needsReorder && !isLowStock && (
                <Badge variant="secondary" className="gap-1 border-amber-300 text-amber-700 bg-amber-50">
                  <ShoppingCart className="h-3 w-3" /> Bestellpunkt erreicht
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              {part.article_number}
              {part.oem_number && ` · OEM: ${part.oem_number}`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Button variant="outline" asChild>
              <Link to={`/ersatzteile/${id}/bearbeiten`}>
                <Pencil className="mr-2 h-4 w-4" /> Bearbeiten
              </Link>
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" onClick={handleDelete}>
              <Trash2 className="mr-2 h-4 w-4" /> Löschen
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Stock Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              {
                label: 'Aktueller Bestand',
                value: `${part.stock_quantity} ${unit}`,
                color: isLowStock ? 'text-red-600' : 'text-emerald-600',
                bg: isLowStock ? 'bg-red-50' : 'bg-emerald-50',
                icon: Package,
              },
              {
                label: 'Mindestbestand',
                value: `${part.min_stock_quantity} ${unit}`,
                color: 'text-slate-700',
                bg: 'bg-slate-50',
                icon: AlertTriangle,
              },
              {
                label: 'Einkaufspreis',
                value: Number(part.purchase_price).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }),
                color: 'text-blue-700',
                bg: 'bg-blue-50',
                icon: TrendingDown,
              },
              {
                label: 'Verkaufspreis',
                value: Number(part.selling_price).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }),
                color: 'text-purple-700',
                bg: 'bg-purple-50',
                icon: TrendingUp,
              },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="pt-5">
                  <div className={`inline-flex rounded-lg p-2 ${s.bg} mb-2`}>
                    <s.icon className={`h-4 w-4 ${s.color}`} />
                  </div>
                  <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Details */}
          <Card>
            <CardHeader><CardTitle className="text-base">Stammdaten</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {([
                  ['Hersteller', part.manufacturer],
                  ['Kategorie', part.category?.name],
                  ['Lieferant', part.supplier?.name],
                  ['Lagerort', part.location],
                  ['Einheit', unit],
                  ['Bestellpunkt', part.reorder_point > 0 ? `${part.reorder_point} ${unit}` : '–'],
                  ['Auto-Nachbestellung', part.auto_reorder ? 'Ja' : 'Nein'],
                  margin ? ['Marge', `${margin} %`] : null,
                ] as Array<[string, string | number | null | undefined] | null>)
                  .filter((row): row is [string, string | number | null | undefined] => row !== null)
                  .map(([label, value]) => (
                  <div key={label as string}>
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{value || '–'}</dd>
                  </div>
                ))}
              </dl>
              {part.description && (
                <div className="mt-4 border-t pt-4">
                  <p className="text-xs text-muted-foreground mb-1">Beschreibung</p>
                  <p className="text-sm whitespace-pre-wrap">{part.description}</p>
                </div>
              )}
              {part.notes && (
                <div className="mt-4 border-t pt-4">
                  <p className="text-xs text-muted-foreground mb-1">Interne Notizen</p>
                  <p className="text-sm whitespace-pre-wrap">{part.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: stock movements */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Letzte Lagerbewegungen
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!part.stockMovements || part.stockMovements.length === 0 ? (
              <p className="text-sm text-muted-foreground px-4 pb-4">Keine Bewegungen vorhanden.</p>
            ) : (
              <div className="divide-y">
                {part.stockMovements.map((mv) => {
                  const meta = MOVEMENT_TYPES[mv.type] ?? { label: mv.type, icon: RotateCcw, color: 'text-muted-foreground' };
                  const Icon = meta.icon;
                  const isPositive = mv.quantity > 0;
                  return (
                    <div key={mv.id} className="flex items-start gap-3 px-4 py-3">
                      <div className="mt-0.5">
                        <Icon className={`h-4 w-4 ${meta.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{meta.label}</span>
                          <span className={`text-sm font-bold ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                            {isPositive ? '+' : ''}{mv.quantity} {unit}
                          </span>
                        </div>
                        {mv.notes && (
                          <p className="text-xs text-muted-foreground truncate">{mv.notes}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(mv.created_at).toLocaleString('de-DE', {
                            day: '2-digit', month: '2-digit', year: 'numeric',
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
