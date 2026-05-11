import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, Download, CheckCircle, AlertTriangle, XCircle,
  ShieldCheck, ChevronDown, ChevronUp, Car, User, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type ItemStatus = 'ok' | 'attention' | 'critical';

interface CheckItem {
  category: string;
  name: string;
  status: ItemStatus;
  notes: string;
}

const statusConfig = {
  ok:        { label: 'OK',       icon: CheckCircle,   color: 'bg-green-100 text-green-700 border-green-300', ring: 'ring-2 ring-green-500' },
  attention: { label: 'Achtung',  icon: AlertTriangle, color: 'bg-amber-100 text-amber-700 border-amber-300',  ring: 'ring-2 ring-amber-500' },
  critical:  { label: 'Kritisch', icon: XCircle,       color: 'bg-red-100 text-red-700 border-red-300',        ring: 'ring-2 ring-red-500' },
};

export default function InspectionFormPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isNew = !id || id === 'neu';

  const [customerId, setCustomerId] = useState(searchParams.get('customer_id') ?? '');
  const [vehicleId, setVehicleId]   = useState(searchParams.get('vehicle_id') ?? '');
  const [orderId]                   = useState(searchParams.get('order_id') ?? '');
  const [mileage, setMileage]       = useState('');
  const [items, setItems]           = useState<CheckItem[]>([]);
  const [overallNotes, setOverallNotes]       = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [status, setStatus]         = useState<'draft' | 'completed'>('draft');
  const [isSaving, setIsSaving]     = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [expanded, setExpanded]     = useState<Record<string, boolean>>({});

  const prevCustId = useRef(customerId);

  // Default checklist
  const { data: defaults } = useQuery({
    queryKey: ['checklist-defaults'],
    queryFn: () => api.get('/inspection-protocols/checklist-defaults').then(r => r.data),
  });

  // Existing protocol
  const { data: existing } = useQuery({
    queryKey: ['inspection-protocol', id],
    queryFn: () => api.get(`/inspection-protocols/${id}`).then(r => r.data),
    enabled: !isNew,
  });

  // Customers
  const { data: customers } = useQuery({
    queryKey: ['customers-simple'],
    queryFn: () => api.get('/customers', { params: { per_page: 300 } }).then(r => r.data.data ?? r.data),
  });

  // Vehicles filtered by customer
  const { data: customerVehicles } = useQuery({
    queryKey: ['vehicles-by-customer', customerId],
    queryFn: () => api.get('/vehicles', { params: { customer_id: customerId, per_page: 100 } }).then(r => r.data.data ?? r.data),
    enabled: !!customerId,
  });

  // Reset vehicle when customer changes (new only)
  useEffect(() => {
    if (prevCustId.current !== customerId && isNew) setVehicleId('');
    prevCustId.current = customerId;
  }, [customerId]);

  // Init default items
  useEffect(() => {
    if (isNew && defaults?.categories && items.length === 0) {
      const defaultItems: CheckItem[] = [];
      const initExpanded: Record<string, boolean> = {};
      defaults.categories.forEach((cat: any) => {
        initExpanded[cat.name] = true;
        cat.items.forEach((name: string) => {
          defaultItems.push({ category: cat.name, name, status: 'ok', notes: '' });
        });
      });
      setItems(defaultItems);
      setExpanded(initExpanded);
    }
  }, [defaults, isNew]);

  // Load existing
  useEffect(() => {
    if (existing) {
      setCustomerId(String(existing.customer_id ?? ''));
      setVehicleId(String(existing.vehicle_id ?? ''));
      setMileage(String(existing.mileage ?? ''));
      setItems(existing.items ?? []);
      setOverallNotes(existing.overall_notes ?? '');
      setRecommendations(existing.recommendations ?? '');
      setStatus(existing.status ?? 'draft');

      const cats = [...new Set((existing.items ?? []).map((i: CheckItem) => i.category))];
      const initExp: Record<string, boolean> = {};
      cats.forEach(c => { initExp[c as string] = true; });
      setExpanded(initExp);
    }
  }, [existing]);

  const setItemStatus = (index: number, s: ItemStatus) =>
    setItems(prev => prev.map((item, i) => i === index ? { ...item, status: s } : item));
  const setItemNotes = (index: number, n: string) =>
    setItems(prev => prev.map((item, i) => i === index ? { ...item, notes: n } : item));

  const getOverallResult = (): ItemStatus => {
    if (items.some(i => i.status === 'critical')) return 'critical';
    if (items.some(i => i.status === 'attention')) return 'attention';
    return 'ok';
  };

  const save = async (finalStatus?: 'draft' | 'completed') => {
    if (!vehicleId || !customerId) {
      toast.error('Bitte zuerst Kunde und Fahrzeug wählen');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        vehicle_id:    Number(vehicleId),
        customer_id:   Number(customerId),
        order_id:      orderId ? Number(orderId) : null,
        mileage:       mileage ? Number(mileage) : null,
        items,
        overall_notes: overallNotes,
        recommendations,
        status:        finalStatus ?? status,
      };

      if (isNew) {
        const res = await api.post('/inspection-protocols', payload);
        qc.invalidateQueries({ queryKey: ['inspection-protocols'] });
        toast.success('Prüfprotokoll erstellt');
        navigate(`/pruefprotokoll/${res.data.id}`, { replace: true });
      } else {
        await api.put(`/inspection-protocols/${id}`, payload);
        qc.invalidateQueries({ queryKey: ['inspection-protocols'] });
        qc.invalidateQueries({ queryKey: ['inspection-protocol', id] });
        toast.success('Gespeichert');
      }
    } catch {
      toast.error('Fehler beim Speichern');
    } finally {
      setIsSaving(false);
    }
  };

  const downloadPdf = async () => {
    if (isNew) { toast.error('Bitte zuerst speichern'); return; }
    setIsDownloading(true);
    try {
      const token   = localStorage.getItem('token');
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';
      const res = await fetch(`${baseUrl}/inspection-protocols/${id}/pdf`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf' },
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `pruefprotokoll-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('PDF konnte nicht geladen werden');
    } finally {
      setIsDownloading(false);
    }
  };

  const overallResult = getOverallResult();
  const rc   = statusConfig[overallResult];
  const Icon = rc.icon;

  const grouped = items.reduce<Record<string, { item: CheckItem; index: number }[]>>((acc, item, i) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push({ item, index: i });
    return acc;
  }, {});

  const criticalCount  = items.filter(i => i.status === 'critical').length;
  const attentionCount = items.filter(i => i.status === 'attention').length;
  const okCount        = items.filter(i => i.status === 'ok').length;

  const vehicleList: any[] = Array.isArray(customerVehicles) ? customerVehicles : customerVehicles?.data ?? [];
  const customerList: any[] = Array.isArray(customers) ? customers : customers?.data ?? [];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">

      {/* ─── Header ─── */}
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="ghost" size="sm" onClick={() => navigate('/pruefprotokoll')}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Zurück
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
            {isNew ? 'Neue Inspektion' : `Prüfprotokoll ${existing?.protocol_number ?? ''}`}
          </h1>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={downloadPdf}
            disabled={isNew || isDownloading}
          >
            {isDownloading
              ? <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              : <Download className="w-4 h-4 mr-2" />}
            PDF
          </Button>
          <Button variant="outline" onClick={() => save('draft')} disabled={isSaving}>Entwurf</Button>
          <Button
            onClick={() => save('completed')}
            disabled={isSaving}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            {isSaving
              ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Speichern...</>
              : 'Abschließen'}
          </Button>
        </div>
      </div>

      {/* ─── Overall Result ─── */}
      {items.length > 0 && (
        <div className={cn(
          'p-4 rounded-xl border-2 flex items-center justify-between',
          overallResult === 'ok'        ? 'border-green-400 bg-green-50'
            : overallResult === 'attention' ? 'border-amber-400 bg-amber-50'
            : 'border-red-400 bg-red-50',
        )}>
          <div className="flex items-center gap-3">
            <Icon className={cn('w-6 h-6',
              overallResult === 'ok'        ? 'text-green-600'
                : overallResult === 'attention' ? 'text-amber-600'
                : 'text-red-600',
            )} />
            <div>
              <div className="font-bold text-sm">{rc.label} — Gesamtergebnis</div>
              <div className="text-xs text-gray-600">{items.length} Prüfpunkte</div>
            </div>
          </div>
          <div className="flex gap-3 text-sm font-semibold">
            <span className="flex items-center gap-1 text-green-700">
              <CheckCircle className="w-3.5 h-3.5" /> {okCount}
            </span>
            <span className="flex items-center gap-1 text-amber-600">
              <AlertTriangle className="w-3.5 h-3.5" /> {attentionCount}
            </span>
            <span className="flex items-center gap-1 text-red-600">
              <XCircle className="w-3.5 h-3.5" /> {criticalCount}
            </span>
          </div>
        </div>
      )}

      {/* ─── Schritt 1: Kunde ─── */}
      <Card className={cn('border-l-4', customerId ? 'border-l-green-500' : 'border-l-blue-400')}>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600" />
            Schritt 1 — Kunde wählen
            {customerId && <CheckCircle className="w-4 h-4 text-green-500 ml-auto" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={customerId} onValueChange={(v) => setCustomerId(v ?? '')}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Kunde auswählen..." />
            </SelectTrigger>
            <SelectContent>
              {customerList.map((c: any) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.company_name || `${c.first_name} ${c.last_name}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* ─── Schritt 2: Fahrzeug ─── */}
      <Card className={cn(
        'border-l-4 transition-all',
        !customerId ? 'border-l-gray-200 opacity-50 pointer-events-none'
          : vehicleId ? 'border-l-green-500' : 'border-l-blue-400',
      )}>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Car className="w-4 h-4 text-emerald-600" />
            Schritt 2 — Fahrzeug des Kunden wählen
            {vehicleId && <CheckCircle className="w-4 h-4 text-green-500 ml-auto" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {customerId && vehicleList.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-3">
              Kein Fahrzeug für diesen Kunden gefunden
            </p>
          ) : (
            <Select value={vehicleId} onValueChange={(v) => setVehicleId(v ?? '')} disabled={!customerId}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder={customerId ? 'Fahrzeug auswählen...' : 'Zuerst Kunde wählen'} />
              </SelectTrigger>
              <SelectContent>
                {vehicleList.map((v: any) => (
                  <SelectItem key={v.id} value={String(v.id)}>
                    <span className="font-semibold">{v.license_plate}</span>
                    <span className="text-gray-500 ml-2">{v.brand} {v.model}{v.year ? ` (${v.year})` : ''}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {/* ─── Kilometerstand ─── */}
      <div className="max-w-xs">
        <Label>Kilometerstand</Label>
        <Input
          type="number"
          placeholder="z.B. 45000"
          value={mileage}
          onChange={e => setMileage(e.target.value)}
        />
      </div>

      {/* ─── Checkliste ─── */}
      {Object.entries(grouped).map(([category, entries]) => {
        const catCritical  = entries.filter(e => e.item.status === 'critical').length;
        const catAttention = entries.filter(e => e.item.status === 'attention').length;
        const isOpen = expanded[category] !== false;

        return (
          <Card key={category} className={cn(
            'border-l-4',
            catCritical  > 0 ? 'border-l-red-500'
              : catAttention > 0 ? 'border-l-amber-500'
              : 'border-l-green-500',
          )}>
            <CardHeader
              className="pb-2 cursor-pointer select-none"
              onClick={() => setExpanded(prev => ({ ...prev, [category]: !isOpen }))}
            >
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  {category}
                  <span className="text-xs font-normal text-gray-400">({entries.length} Punkte)</span>
                  {catCritical > 0 && (
                    <Badge className="bg-red-100 text-red-700 text-xs px-1.5 flex items-center gap-0.5">
                      <XCircle className="w-3 h-3" /> {catCritical}
                    </Badge>
                  )}
                  {catAttention > 0 && (
                    <Badge className="bg-amber-100 text-amber-700 text-xs px-1.5 flex items-center gap-0.5">
                      <AlertTriangle className="w-3 h-3" /> {catAttention}
                    </Badge>
                  )}
                </CardTitle>
                {isOpen
                  ? <ChevronUp className="w-4 h-4 text-gray-400" />
                  : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </div>
            </CardHeader>

            {isOpen && (
              <CardContent className="space-y-3 pt-0">
                {entries.map(({ item, index }) => (
                  <div
                    key={index}
                    className={cn(
                      'p-3 rounded-lg border transition-all',
                      item.status === 'critical'  ? 'bg-red-50 border-red-200'
                        : item.status === 'attention' ? 'bg-amber-50 border-amber-200'
                        : 'bg-white border-gray-100',
                    )}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-medium text-sm flex-1">{item.name}</span>
                      <div className="flex gap-1">
                        {(['ok', 'attention', 'critical'] as ItemStatus[]).map(s => {
                          const sc   = statusConfig[s];
                          const SIcon = sc.icon;
                          return (
                            <button
                              key={s}
                              onClick={() => setItemStatus(index, s)}
                              className={cn(
                                'px-2 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-all',
                                item.status === s
                                  ? cn(sc.color, sc.ring)
                                  : 'border-gray-200 text-gray-400 hover:border-gray-300',
                              )}
                            >
                              <SIcon className="w-3 h-3" />
                              {sc.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {(item.status !== 'ok' || item.notes) && (
                      <Input
                        className="h-7 text-xs"
                        placeholder="Bemerkung..."
                        value={item.notes}
                        onChange={e => setItemNotes(index, e.target.value)}
                      />
                    )}
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        );
      })}

      {/* ─── Notizen ─── */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Empfehlungen</Label>
          <Textarea
            placeholder="Empfohlene Reparaturen, nächste Wartung..."
            value={recommendations}
            onChange={e => setRecommendations(e.target.value)}
            rows={3}
          />
        </div>
        <div>
          <Label>Allgemeine Anmerkungen</Label>
          <Textarea
            placeholder="Weitere Hinweise..."
            value={overallNotes}
            onChange={e => setOverallNotes(e.target.value)}
            rows={3}
          />
        </div>
      </div>
    </div>
  );
}
