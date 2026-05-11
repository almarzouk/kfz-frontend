import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import SignaturePad from 'signature_pad';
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
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  ArrowLeft, Download, Plus, Trash2, PenLine, CheckCircle,
  Car, User, Fuel, FileText, Camera, X, Loader2,
  LogIn, LogOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const FUEL_LEVELS = ['empty', '1/4', '1/2', '3/4', 'full'];
const DAMAGE_POSITIONS = [
  'Vorne links', 'Vorne Mitte', 'Vorne rechts',
  'Seite links', 'Dach', 'Seite rechts',
  'Hinten links', 'Hinten Mitte', 'Hinten rechts',
  'Innenraum', 'Sonstiges',
];

const PHOTO_SLOTS = [
  { key: 'front',    label: 'Vorne'     },
  { key: 'back',     label: 'Hinten'    },
  { key: 'left',     label: 'Links'     },
  { key: 'right',    label: 'Rechts'    },
  { key: 'interior', label: 'Innenraum' },
];

interface Damage { position: string; description: string; }
interface Photos { front?: string; back?: string; left?: string; right?: string; interior?: string; }

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function HandoverFormPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isNew = !id || id === 'neu';

  // Form state
  const [customerId, setCustomerId] = useState(searchParams.get('customer_id') ?? '');
  const [vehicleId, setVehicleId]   = useState(searchParams.get('vehicle_id') ?? '');
  const [orderId]                   = useState(searchParams.get('order_id') ?? '');
  const [type, setType]             = useState<'intake' | 'return'>(
    searchParams.get('type') === 'return' ? 'return' : 'intake'
  );
  const [mileage, setMileage]             = useState('');
  const [fuelLevel, setFuelLevel]         = useState('1/2');
  const [conditionNotes, setConditionNotes] = useState('');
  const [internalNotes, setInternalNotes]   = useState('');
  const [damages, setDamages]             = useState<Damage[]>([]);
  const [photos, setPhotos]               = useState<Photos>({});
  const [signerName, setSignerName]       = useState('');
  const [savedId, setSavedId]             = useState<number | null>(null);

  const [showSignDialog, setShowSignDialog] = useState(false);
  const [isSaving, setIsSaving]     = useState(false);
  const [isSigning, setIsSigning]   = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  // Canvas & signature pad
  const sigCanvas = useRef<HTMLCanvasElement | null>(null);
  const sigPad    = useRef<SignaturePad | null>(null);
  const photoRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // canvas ref callback — initialises SignaturePad the moment the canvas mounts
  const canvasRef = useCallback((canvas: HTMLCanvasElement | null) => {
    sigCanvas.current = canvas;
    if (canvas) {
      // Small timeout so the Dialog animation completes before measuring
      setTimeout(() => {
        // Resize canvas to its displayed size to avoid blurry rendering
        const ratio  = Math.max(window.devicePixelRatio || 1, 1);
        const rect   = canvas.getBoundingClientRect();
        canvas.width  = rect.width  * ratio;
        canvas.height = rect.height * ratio;
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.scale(ratio, ratio);

        sigPad.current = new SignaturePad(canvas, {
          backgroundColor: 'rgb(255, 255, 255)',
          penColor: '#1e3a5f',
        });
      }, 100);
    }
  }, []);

  // Load existing protocol
  const { data: existing } = useQuery({
    queryKey: ['handover-protocol', id],
    queryFn: () => api.get(`/handover-protocols/${id}`).then(r => r.data),
    enabled: !isNew,
  });

  useEffect(() => {
    if (existing) {
      setSavedId(existing.id);
      setCustomerId(String(existing.customer_id ?? ''));
      setVehicleId(String(existing.vehicle_id ?? ''));
      setType(existing.type);
      setMileage(String(existing.mileage ?? ''));
      setFuelLevel(existing.fuel_level ?? '1/2');
      setConditionNotes(existing.condition_notes ?? '');
      setInternalNotes(existing.internal_notes ?? '');
      setDamages(existing.damages ?? []);
      setPhotos(existing.photos ?? {});
      setSignerName(existing.signer_name ?? '');
    }
  }, [existing]);

  // Customers list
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

  // Reset vehicle when customer changes (only on new protocols)
  const prevCustId = useRef(customerId);
  useEffect(() => {
    if (prevCustId.current !== customerId && isNew) setVehicleId('');
    prevCustId.current = customerId;
  }, [customerId]);

  // ─── Save ───
  const save = async (): Promise<number | null> => {
    if (!vehicleId || !customerId) {
      toast.error('Bitte zuerst Kunde und Fahrzeug wählen');
      return null;
    }
    setIsSaving(true);
    try {
      const payload = {
        vehicle_id:      Number(vehicleId),
        customer_id:     Number(customerId),
        order_id:        orderId ? Number(orderId) : null,
        type,
        mileage:         mileage ? Number(mileage) : null,
        fuel_level:      fuelLevel,
        condition_notes: conditionNotes,
        internal_notes:  internalNotes,
        damages,
        photos,
      };

      let result;
      const currentId = savedId ?? (isNew ? null : Number(id));
      if (!currentId) {
        result = await api.post('/handover-protocols', payload);
        toast.success('Protokoll erstellt');
        setSavedId(result.data.id);
        qc.invalidateQueries({ queryKey: ['handover-protocols'] });
        navigate(`/uebergabe/${result.data.id}`, { replace: true });
      } else {
        result = await api.put(`/handover-protocols/${currentId}`, payload);
        toast.success('Protokoll gespeichert');
        qc.invalidateQueries({ queryKey: ['handover-protocols'] });
        qc.invalidateQueries({ queryKey: ['handover-protocol', String(currentId)] });
      }
      return result.data.id;
    } catch {
      toast.error('Fehler beim Speichern');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Open sign dialog (auto-save first if needed) ───
  const openSignDialog = async () => {
    let protocolId = savedId ?? (isNew ? null : Number(id));
    if (!protocolId) {
      toast.info('Protokoll wird zuerst gespeichert...');
      protocolId = await save();
      if (!protocolId) return;
    }
    setShowSignDialog(true);
  };

  // ─── Submit signature ───
  const sign = async () => {
    if (!sigPad.current || sigPad.current.isEmpty()) {
      toast.error('Bitte unterschreiben Sie zuerst');
      return;
    }
    const protocolId = savedId ?? (isNew ? null : Number(id));
    if (!protocolId) { toast.error('Protokoll-ID fehlt'); return; }

    setIsSigning(true);
    try {
      const sigData = sigPad.current.toDataURL('image/png');
      await api.post(`/handover-protocols/${protocolId}/sign`, {
        signature_data: sigData,
        signer_name: signerName,
      });
      qc.invalidateQueries({ queryKey: ['handover-protocols'] });
      qc.invalidateQueries({ queryKey: ['handover-protocol', String(protocolId)] });
      toast.success('Protokoll unterzeichnet!');
      setShowSignDialog(false);
    } catch {
      toast.error('Fehler beim Unterzeichnen');
    } finally {
      setIsSigning(false);
    }
  };

  // ─── Download PDF with auth token ───
  const downloadPdf = async () => {
    let protocolId = savedId ?? (isNew ? null : Number(id));
    if (!protocolId) {
      toast.info('Protokoll wird zuerst gespeichert...');
      protocolId = await save();
      if (!protocolId) return;
    }
    setIsDownloading(true);
    try {
      const token = localStorage.getItem('token');
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';
      const res = await fetch(`${baseUrl}/handover-protocols/${protocolId}/pdf`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf' },
      });
      if (!res.ok) throw new Error('PDF-Fehler');
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `uebergabe-${protocolId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('PDF konnte nicht geladen werden');
    } finally {
      setIsDownloading(false);
    }
  };

  // ─── Photo capture ───
  const handlePhotoCapture = async (slotKey: string, file: File | null) => {
    if (!file) return;
    try {
      const b64 = await fileToBase64(file);
      setPhotos(prev => ({ ...prev, [slotKey]: b64 }));
    } catch {
      toast.error('Foto konnte nicht geladen werden');
    }
  };
  const removePhoto = (slotKey: string) => {
    setPhotos(prev => { const u = { ...prev }; delete (u as any)[slotKey]; return u; });
  };

  // ─── Damages ───
  const addDamage    = () => setDamages(d => [...d, { position: DAMAGE_POSITIONS[0], description: '' }]);
  const removeDamage = (i: number) => setDamages(d => d.filter((_, idx) => idx !== i));
  const updateDamage = (i: number, field: keyof Damage, val: string) =>
    setDamages(d => d.map((item, idx) => idx === i ? { ...item, [field]: val } : item));

  const currentProtocol = existing;
  const isSigned = currentProtocol?.status === 'signed' || currentProtocol?.status === 'completed';

  const vehicleList: any[] = Array.isArray(customerVehicles)
    ? customerVehicles : customerVehicles?.data ?? [];
  const customerList: any[] = Array.isArray(customers)
    ? customers : customers?.data ?? [];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">

      {/* ─── Header ─── */}
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="sm" onClick={() => navigate('/uebergabe')}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Zurück
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">
            {isNew ? 'Neues Übergabeprotokoll' : `Protokoll #${id}`}
          </h1>
          {isSigned && (
            <Badge className="bg-green-100 text-green-800 mt-1">
              <CheckCircle className="w-3 h-3 mr-1" />
              Unterzeichnet von {currentProtocol?.signer_name}
            </Badge>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Sign button — always visible, auto-saves if needed */}
          {!isSigned && (
            <Button
              variant="outline"
              className="border-indigo-400 text-indigo-700 hover:bg-indigo-50"
              onClick={openSignDialog}
              disabled={isSaving || isSigning}
            >
              <PenLine className="w-4 h-4 mr-2" />
              Unterzeichnen
            </Button>
          )}
          {/* PDF button — always visible, auto-saves if needed */}
          <Button
            variant="outline"
            onClick={downloadPdf}
            disabled={isSaving || isDownloading}
          >
            {isDownloading
              ? <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              : <Download className="w-4 h-4 mr-2" />}
            PDF
          </Button>
          <Button onClick={() => save()} disabled={isSaving}>
            {isSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Speichern...</> : 'Speichern'}
          </Button>
        </div>
      </div>

      {/* ─── Typ ─── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4" /> Protokoll-Typ
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            {(['intake', 'return'] as const).map(t => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={cn(
                  'flex-1 py-4 rounded-xl border-2 font-semibold transition-all text-sm',
                  type === t
                    ? t === 'intake'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-green-500 bg-green-50 text-green-700'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300',
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  {t === 'intake'
                    ? <><LogIn className="w-4 h-4" /> Fahrzeugübernahme</>
                    : <><LogOut className="w-4 h-4" /> Fahrzeugrückgabe</>}
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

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
            <p className="text-sm text-gray-400 text-center py-4">Kein Fahrzeug für diesen Kunden gefunden</p>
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

      {/* ─── Fahrzeugzustand ─── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Fuel className="w-4 h-4" /> Fahrzeugzustand
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kilometerstand</Label>
              <Input
                type="number"
                placeholder="z.B. 45000"
                value={mileage}
                onChange={e => setMileage(e.target.value)}
              />
            </div>
            <div>
              <Label>Tankfüllstand</Label>
              <div className="flex gap-1 mt-2">
                {FUEL_LEVELS.map((lvl, i) => (
                  <button
                    key={lvl}
                    onClick={() => setFuelLevel(lvl)}
                    className={cn(
                      'flex-1 h-9 rounded-lg text-xs font-bold transition-all',
                      FUEL_LEVELS.indexOf(fuelLevel) >= i
                        ? 'bg-green-500 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-400 hover:bg-gray-200',
                    )}
                    title={lvl}
                  >
                    {i === 0 ? 'E' : i === 4 ? 'F' : ''}
                  </button>
                ))}
              </div>
              <div className="text-xs text-gray-500 mt-1 text-center font-medium">{fuelLevel}</div>
            </div>
          </div>
          <div>
            <Label>Allgemeiner Zustand / Bemerkungen</Label>
            <Textarea
              placeholder="Sauberkeit, sichtbare Schäden, Geruch, Ausstattung..."
              value={conditionNotes}
              onChange={e => setConditionNotes(e.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* ─── Fahrzeugfotos ─── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Camera className="w-4 h-4 text-violet-600" />
            Fahrzeugfotos — alle Seiten
            <span className="text-xs font-normal text-gray-400 ml-1">
              ({Object.keys(photos).length}/{PHOTO_SLOTS.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {PHOTO_SLOTS.map(slot => {
              const photoSrc = (photos as any)[slot.key];
              return (
                <div key={slot.key} className="flex flex-col items-center gap-1">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    ref={el => { photoRefs.current[slot.key] = el; }}
                    onChange={e => handlePhotoCapture(slot.key, e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    onClick={() => photoRefs.current[slot.key]?.click()}
                    className={cn(
                      'w-full aspect-square rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all overflow-hidden',
                      photoSrc
                        ? 'border-violet-400'
                        : 'border-gray-200 bg-gray-50 hover:border-violet-400 hover:bg-violet-50',
                    )}
                  >
                    {photoSrc ? (
                      <img src={photoSrc} alt={slot.label} className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-6 h-6 text-gray-400" />
                    )}
                  </button>
                  <div className="flex items-center gap-1 w-full justify-center">
                    <span className="text-xs text-gray-600 font-medium">{slot.label}</span>
                    {photoSrc && (
                      <button type="button" onClick={() => removePhoto(slot.key)} className="text-red-400 hover:text-red-600">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-gray-400 mt-3 text-center">
            Auf ein Feld tippen — Kamera öffnet sich automatisch
          </p>
        </CardContent>
      </Card>

      {/* ─── Schäden ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Schäden / Mängel</CardTitle>
            <Button size="sm" variant="outline" onClick={addDamage}>
              <Plus className="w-3 h-3 mr-1" /> Schaden hinzufügen
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {damages.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4">Keine Schäden erfasst</p>
          )}
          {damages.map((dmg, i) => (
            <div key={i} className="flex gap-2 items-start p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex-1 grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Position</Label>
                  <Select value={dmg.position} onValueChange={v => updateDamage(i, 'position', v ?? '')}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DAMAGE_POSITIONS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Beschreibung</Label>
                  <Input
                    className="h-8 text-sm"
                    placeholder="Kratzer, Delle, Riss..."
                    value={dmg.description}
                    onChange={e => updateDamage(i, 'description', e.target.value)}
                  />
                </div>
              </div>
              <Button size="sm" variant="ghost" className="text-red-500 mt-5" onClick={() => removeDamage(i)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ─── Interne Notizen ─── */}
      <Card>
        <CardHeader><CardTitle className="text-base">Interne Notizen</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            placeholder="Nur für interne Zwecke (erscheint nicht im PDF)..."
            value={internalNotes}
            onChange={e => setInternalNotes(e.target.value)}
            rows={2}
          />
        </CardContent>
      </Card>

      {/* ─── Unterschrift Dialog ─── */}
      <Dialog open={showSignDialog} onOpenChange={open => { if (!isSigning) setShowSignDialog(open); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PenLine className="w-5 h-5 text-indigo-600" /> Unterschrift des Kunden
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name des Unterzeichners</Label>
              <Input
                placeholder="Vor- und Nachname"
                value={signerName}
                onChange={e => setSignerName(e.target.value)}
              />
            </div>
            <div>
              <Label className="mb-1 block">Unterschrift</Label>
              <div
                className="border-2 border-dashed border-indigo-300 rounded-xl bg-white overflow-hidden"
                style={{ height: 180 }}
              >
                <canvas
                  ref={canvasRef}
                  className="w-full h-full touch-none"
                  style={{ cursor: 'crosshair', display: 'block' }}
                />
              </div>
              <p className="text-xs text-gray-400 mt-1">Mit Maus oder Finger unterschreiben</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => sigPad.current?.clear()}
                disabled={isSigning}
              >
                Löschen
              </Button>
              <Button
                className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                onClick={sign}
                disabled={isSigning}
              >
                {isSigning
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Speichern...</>
                  : <><CheckCircle className="w-4 h-4 mr-2" />Bestätigen</>}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
