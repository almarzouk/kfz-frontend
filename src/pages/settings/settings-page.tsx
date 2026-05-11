import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  Loader2, Save, Building2, Clock, Wrench, Euro,
  CheckCircle2, AlertCircle, Car, CalendarClock, Phone,
  Mail, Globe, CreditCard, Hash, FileText, Palette, Eye,
  Shield, Send,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface SettingItem {
  key: string;
  value: string;
  type: string;
  label: string;
}
interface SettingsMap {
  [group: string]: SettingItem[];
}

const WORK_DAYS_OPTIONS = [
  { value: '0', label: 'Mo' },
  { value: '1', label: 'Di' },
  { value: '2', label: 'Mi' },
  { value: '3', label: 'Do' },
  { value: '4', label: 'Fr' },
  { value: '5', label: 'Sa' },
  { value: '6', label: 'So' },
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activeSection, setActiveSection] = useState('firma');

  useEffect(() => {
    api.get('/settings')
      .then((r) => setSettings(r.data.settings))
      .catch(() => toast.error('Fehler beim Laden der Einstellungen.'))
      .finally(() => setLoading(false));
  }, []);

  const getValue = (group: string, key: string): string =>
    settings[group]?.find((s) => s.key === key)?.value ?? '';

  const setValue = (group: string, key: string, value: string) => {
    setSettings((prev) => ({
      ...prev,
      [group]: (prev[group] ?? []).map((s) =>
        s.key === key ? { ...s, value } : s
      ),
    }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload: { group: string; key: string; value: string }[] = [];
    for (const [group, items] of Object.entries(settings)) {
      for (const item of items) {
        payload.push({ group, key: item.key, value: item.value });
      }
    }
    try {
      await api.post('/settings', { settings: payload });
      setSaved(true);
      toast.success('Einstellungen gespeichert.');
      setTimeout(() => setSaved(false), 3000);
    } catch {
      toast.error('Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const nav = [
    { key: 'firma',         label: 'Firmendaten',        icon: Building2  },
    { key: 'oeffnungszeiten', label: 'Öffnungszeiten',   icon: Clock      },
    { key: 'werkstatt',     label: 'Werkstatt',          icon: Wrench     },
    { key: 'preise',        label: 'Preise & Steuern',   icon: Euro       },
    { key: 'email',         label: 'E-Mail / SMTP',      icon: Mail       },
    { key: 'dokumente',     label: 'Dokumente & Design', icon: FileText   },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Einstellungen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Werkstatt-Konfiguration und Firmendaten</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saved ? 'Gespeichert' : 'Speichern'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar Nav */}
        <div className="lg:col-span-1">
          <nav className="space-y-1 sticky top-6">
            {nav.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveSection(key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  activeSection === key
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="lg:col-span-3 space-y-6">
          {activeSection === 'firma' && (
            <FirmaSection
              getValue={(k) => getValue('firma', k)}
              setValue={(k, v) => setValue('firma', k, v)}
            />
          )}
          {activeSection === 'oeffnungszeiten' && (
            <OeffnungszeitenSection
              items={settings['oeffnungszeiten'] ?? []}
              getValue={(k) => getValue('oeffnungszeiten', k)}
              setValue={(k, v) => setValue('oeffnungszeiten', k, v)}
            />
          )}
          {activeSection === 'werkstatt' && (
            <WerkstattSection
              getValue={(k) => getValue('werkstatt', k)}
              setValue={(k, v) => setValue('werkstatt', k, v)}
              getOeffnung={(k) => getValue('oeffnungszeiten', k)}
            />
          )}
          {activeSection === 'preise' && (
            <PreiseSection
              getValue={(k) => getValue('preise', k)}
              setValue={(k, v) => setValue('preise', k, v)}
            />
          )}
          {activeSection === 'email' && (
            <EmailSection
              getValue={(k) => getValue('email', k)}
              setValue={(k, v) => setValue('email', k, v)}
            />
          )}
          {activeSection === 'dokumente' && (
            <DokumenteSection
              getValue={(k) => getValue('dokumente', k)}
              setValue={(k, v) => setValue('dokumente', k, v)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Firmendaten ─────────────────────────────────────────────────────────────
function FirmaSection({
  getValue, setValue,
}: { getValue: (k: string) => string; setValue: (k: string, v: string) => void }) {
  const f = (key: string) => ({
    value: getValue(key),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(key, e.target.value),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" /> Firma & Kontakt
          </CardTitle>
          <CardDescription>Erscheint auf Rechnungen, Kostenvoranschlägen und Dokumenten</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Firmenname <span className="text-red-500">*</span></Label>
              <Input placeholder="Muster Werkstatt" {...f('company_name')} />
            </div>
            <div className="space-y-1.5">
              <Label>Rechtsform</Label>
              <Input placeholder="GmbH, GbR, e.K. …" {...f('legal_form')} />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Geschäftsführer / Inhaber</Label>
              <Input placeholder="Max Mustermann" {...f('managing_director')} />
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Telefon
              </Label>
              <Input placeholder="+49 30 123456" type="tel" {...f('company_phone')} />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Fax
              </Label>
              <Input placeholder="+49 30 123457" type="tel" {...f('company_fax')} />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" /> E-Mail
              </Label>
              <Input placeholder="info@kfz.de" type="email" {...f('company_email')} />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-muted-foreground" /> Website
              </Label>
              <Input placeholder="https://www.kfz.de" type="url" {...f('company_website')} />
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3 space-y-1.5">
              <Label>Straße & Hausnummer</Label>
              <Input placeholder="Werkstattstraße 1" {...f('company_address')} />
            </div>
            <div className="space-y-1.5">
              <Label>PLZ</Label>
              <Input placeholder="12345" {...f('company_zip')} />
            </div>
            <div className="space-y-1.5">
              <Label>Stadt</Label>
              <Input placeholder="Berlin" {...f('company_city')} />
            </div>
            <div className="space-y-1.5">
              <Label>Land</Label>
              <Input placeholder="Deutschland" {...f('company_country')} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Hash className="h-4 w-4 text-primary" /> Steuer & Handelsregister
          </CardTitle>
          <CardDescription>Erscheint im Dokumentenfußbereich (gesetzlich vorgeschrieben)</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Steuernummer</Label>
            <Input placeholder="12/345/67890" {...f('tax_number')} />
          </div>
          <div className="space-y-1.5">
            <Label>USt-IdNr.</Label>
            <Input placeholder="DE123456789" {...f('vat_id')} />
          </div>
          <div className="space-y-1.5">
            <Label>Finanzamt</Label>
            <Input placeholder="Finanzamt Berlin-Mitte" {...f('tax_office')} />
          </div>
          <div className="space-y-1.5">
            <Label>Handelsregisternummer</Label>
            <Input placeholder="HRB 12345 B" {...f('registration_number')} />
          </div>
          <div className="space-y-1.5">
            <Label>Amtsgericht</Label>
            <Input placeholder="Amtsgericht Berlin-Charlottenburg" {...f('registration_court')} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4 text-primary" /> Bankverbindung
          </CardTitle>
          <CardDescription>Wird automatisch auf Rechnungen gedruckt (wenn aktiviert)</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Kontoinhaber</Label>
            <Input placeholder="Max Mustermann" {...f('account_holder')} />
          </div>
          <div className="space-y-1.5">
            <Label>Bank</Label>
            <Input placeholder="Deutsche Bank" {...f('bank_name')} />
          </div>
          <div className="space-y-1.5">
            <Label>IBAN</Label>
            <Input placeholder="DE89 3704 0044 0532 0130 00" {...f('iban')} />
          </div>
          <div className="space-y-1.5">
            <Label>BIC / SWIFT</Label>
            <Input placeholder="COBADEFFXXX" {...f('bic')} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Öffnungszeiten ───────────────────────────────────────────────────────────
function OeffnungszeitenSection({
  getValue, setValue,
}: {
  items: { key: string; value: string; type: string; label: string }[];
  getValue: (k: string) => string;
  setValue: (k: string, v: string) => void;
}) {
  const workDaysStr = getValue('work_days');
  const workDays = workDaysStr ? workDaysStr.split(',').map((d) => d.trim()) : ['0', '1', '2', '3', '4'];

  const toggleDay = (day: string) => {
    const current = new Set(workDays);
    if (current.has(day)) current.delete(day); else current.add(day);
    setValue('work_days', Array.from(current).sort((a, b) => Number(a) - Number(b)).join(','));
  };

  const workStart = getValue('work_start') || '08:00';
  const workEnd = getValue('work_end') || '17:00';
  const lunchStart = getValue('lunch_start') || '12:00';
  const lunchEnd = getValue('lunch_end') || '13:00';
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const totalMinutes = toMin(workEnd) - toMin(workStart) - (toMin(lunchEnd) - toMin(lunchStart));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4 text-primary" /> Arbeitstage & Zeiten
          </CardTitle>
          <CardDescription>Grundlage für die automatische Terminvergabe</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Arbeitstage</Label>
            <div className="flex gap-2 flex-wrap">
              {WORK_DAYS_OPTIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  className={`h-10 w-12 rounded-xl border-2 text-sm font-semibold transition-all ${
                    workDays.includes(d.value)
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-background text-muted-foreground border-border hover:border-primary/50'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{workDays.length} Arbeitstage pro Woche</p>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4">
            {[
              { key: 'work_start',  label: 'Arbeitsbeginn', color: 'bg-green-500' },
              { key: 'work_end',    label: 'Arbeitsende',   color: 'bg-red-500' },
              { key: 'lunch_start', label: 'Pause Beginn',  color: 'bg-amber-500' },
              { key: 'lunch_end',   label: 'Pause Ende',    color: 'bg-green-500' },
            ].map(({ key, label, color }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key} className="flex items-center gap-1.5">
                  <span className={`inline-block w-2.5 h-2.5 rounded-full ${color}`} /> {label}
                </Label>
                <Input
                  id={key}
                  type="time"
                  value={getValue(key)}
                  onChange={(e) => setValue(key, e.target.value)}
                  className="font-mono"
                />
              </div>
            ))}
          </div>

          {/* Visual timeline preview */}
          <div className="rounded-xl border bg-muted/30 p-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Tagesvorschau</p>
            <div className="relative h-8 bg-background rounded-lg border overflow-hidden">
              <div
                className="absolute top-0 h-full bg-emerald-500/25 border-r border-emerald-500/50"
                style={{
                  left: `${Math.max(0, (toMin(workStart) - 420) / 720 * 100)}%`,
                  right: `${100 - Math.min(100, (toMin(lunchStart) - 420) / 720 * 100)}%`,
                }}
              />
              <div
                className="absolute top-0 h-full bg-amber-500/25 border-r border-amber-500/50"
                style={{
                  left: `${Math.max(0, (toMin(lunchStart) - 420) / 720 * 100)}%`,
                  right: `${100 - Math.min(100, (toMin(lunchEnd) - 420) / 720 * 100)}%`,
                }}
              />
              <div
                className="absolute top-0 h-full bg-emerald-500/25"
                style={{
                  left: `${Math.max(0, (toMin(lunchEnd) - 420) / 720 * 100)}%`,
                  right: `${100 - Math.min(100, (toMin(workEnd) - 420) / 720 * 100)}%`,
                }}
              />
              {['07:00','09:00','11:00','13:00','15:00','17:00','19:00'].map((t) => (
                <div
                  key={t}
                  className="absolute top-0 h-full border-l border-border/40 flex items-end pb-0.5"
                  style={{ left: `${(toMin(t) - 420) / 720 * 100}%` }}
                >
                  <span className="text-[9px] text-muted-foreground/50 mx-0.5">{t.slice(0,2)}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-emerald-500/40 inline-block" /> Arbeitszeit
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-amber-500/40 inline-block" /> Mittagspause
              </span>
              <span className="ml-auto font-medium text-foreground">
                {Math.floor(totalMinutes / 60)}h {totalMinutes % 60 > 0 ? `${totalMinutes % 60}min` : ''} Nettoarbeitszeit
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Werkstatt-Kapazität ──────────────────────────────────────────────────────
function WerkstattSection({
  getValue, setValue, getOeffnung,
}: {
  getValue: (k: string) => string;
  setValue: (k: string, v: string) => void;
  getOeffnung: (k: string) => string;
}) {
  const maxCars = parseInt(getValue('max_cars_per_day') || '6');
  const slotMin = parseInt(getValue('appointment_slot_min') || '60');
  const bays = parseInt(getValue('work_bays') || '3');

  const workStart = getOeffnung('work_start') || '08:00';
  const workEnd = getOeffnung('work_end') || '17:00';
  const lunchStart = getOeffnung('lunch_start') || '12:00';
  const lunchEnd = getOeffnung('lunch_end') || '13:00';
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const workMinutes = toMin(workEnd) - toMin(workStart) - (toMin(lunchEnd) - toMin(lunchStart));
  const slotsPerDay = slotMin > 0 ? Math.floor(workMinutes / slotMin) : 0;
  const carsPerBay = bays > 0 ? Math.ceil(maxCars / bays) : maxCars;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wrench className="h-4 w-4 text-primary" /> Kapazitätskonfiguration
          </CardTitle>
          <CardDescription>Bestimmt wie viele Termine und Fahrzeuge pro Tag bearbeitet werden</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="max_cars" className="flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-muted-foreground" /> Max. Fahrzeuge / Tag
              </Label>
              <Input
                id="max_cars"
                type="number"
                min="1"
                max="50"
                value={getValue('max_cars_per_day')}
                onChange={(e) => setValue('max_cars_per_day', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slot_min" className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" /> Terminlänge (Min.)
              </Label>
              <Input
                id="slot_min"
                type="number"
                min="15"
                step="15"
                value={getValue('appointment_slot_min')}
                onChange={(e) => setValue('appointment_slot_min', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="work_bays">Hebebühnen</Label>
              <Input
                id="work_bays"
                type="number"
                min="1"
                value={getValue('work_bays')}
                onChange={(e) => setValue('work_bays', e.target.value)}
              />
            </div>
          </div>

          <Separator />

          {/* Capacity preview */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Kapazität pro Arbeitstag</p>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border bg-blue-50 dark:bg-blue-950/30 p-3 text-center">
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{maxCars}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Max. Fahrzeuge</p>
              </div>
              <div className="rounded-xl border bg-emerald-50 dark:bg-emerald-950/30 p-3 text-center">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{slotsPerDay}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Terminslots</p>
              </div>
              <div className="rounded-xl border bg-violet-50 dark:bg-violet-950/30 p-3 text-center">
                <p className="text-2xl font-bold text-violet-600 dark:text-violet-400">{carsPerBay}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Autos / Hebebühne</p>
              </div>
            </div>
            {slotsPerDay < maxCars && slotsPerDay > 0 && (
              <div className="mt-3 flex items-center gap-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2 border border-amber-200 dark:border-amber-800">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                Terminslots ({slotsPerDay}) sind weniger als max. Fahrzeuge ({maxCars}). Evtl. Terminlänge verkürzen.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Preise & Steuern ─────────────────────────────────────────────────────────
function PreiseSection({
  getValue, setValue,
}: { getValue: (k: string) => string; setValue: (k: string, v: string) => void }) {
  const hourlyRate = parseFloat(getValue('hourly_rate') || '50');
  const tax = parseFloat(getValue('tax_rate') || '19');
  const smallParts = parseFloat(getValue('small_parts_percent') || '5');
  const exampleNet = hourlyRate + (hourlyRate * smallParts / 100);
  const exampleGross = exampleNet * (1 + tax / 100);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Euro className="h-4 w-4 text-primary" /> Preise & Steuern
          </CardTitle>
          <CardDescription>Standardwerte für Rechnungen und Kostenvoranschläge</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="hourly_rate">Stundensatz (€)</Label>
              <div className="relative">
                <Input
                  id="hourly_rate"
                  type="number"
                  min="0"
                  step="0.5"
                  value={getValue('hourly_rate')}
                  onChange={(e) => setValue('hourly_rate', e.target.value)}
                  className="pr-7"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">€</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tax_rate">MwSt.-Satz</Label>
              <div className="relative">
                <Input
                  id="tax_rate"
                  type="number"
                  min="0"
                  max="100"
                  value={getValue('tax_rate')}
                  onChange={(e) => setValue('tax_rate', e.target.value)}
                  className="pr-7"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="small_parts">Kleinteile-Pauschale</Label>
              <div className="relative">
                <Input
                  id="small_parts"
                  type="number"
                  min="0"
                  max="100"
                  value={getValue('small_parts_percent')}
                  onChange={(e) => setValue('small_parts_percent', e.target.value)}
                  className="pr-7"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Beispielrechnung (1 Stunde)</p>
            <div className="rounded-xl border bg-muted/30 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Arbeitsleistung (1h)</span>
                <span>{hourlyRate.toFixed(2)} €</span>
              </div>
              {smallParts > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Kleinteile ({smallParts}%)</span>
                  <span>+ {(hourlyRate * smallParts / 100).toFixed(2)} €</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Netto</span>
                <span className="font-medium">{exampleNet.toFixed(2)} €</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">MwSt. ({tax}%)</span>
                <span>+ {(exampleNet * tax / 100).toFixed(2)} €</span>
              </div>
              <div className="flex justify-between pt-1 border-t font-bold text-base">
                <span>Gesamt (Brutto)</span>
                <span className="text-primary">{exampleGross.toFixed(2)} €</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── E-Mail / SMTP ────────────────────────────────────────────────────────────
function EmailSection({
  getValue, setValue,
}: { getValue: (k: string) => string; setValue: (k: string, v: string) => void }) {
  const [testing, setTesting] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  const handleTest = async () => {
    if (!testEmail) { toast.error('Bitte Test-E-Mail-Adresse eingeben.'); return; }
    setTesting(true);
    try {
      await api.post('/settings/test-email', { to: testEmail });
      toast.success('Test-E-Mail wurde versendet!');
    } catch {
      toast.error('E-Mail-Versand fehlgeschlagen. Bitte Einstellungen prüfen.');
    } finally {
      setTesting(false);
    }
  };

  const f = (key: string) => ({
    value: getValue(key),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(key, e.target.value),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Send className="h-4 w-4 text-primary" /> SMTP-Einstellungen
          </CardTitle>
          <CardDescription>
            Diese E-Mail-Adresse wird für alle ausgehenden Benachrichtigungen verwendet
            (Mahnungen, Terminbestätigungen, Mitarbeiter-Einladungen, Auto-Erinnerungen).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Absender-E-Mail <span className="text-red-500">*</span></Label>
              <Input placeholder="info@meine-werkstatt.de" type="email" {...f('mail_from_address')} />
            </div>
            <div className="space-y-1.5">
              <Label>Absendername</Label>
              <Input placeholder="Muster Werkstatt" {...f('mail_from_name')} />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <Label>SMTP-Host <span className="text-red-500">*</span></Label>
              <Input placeholder="smtp.gmail.com / smtp.ionos.de / mail.example.com" {...f('mail_host')} />
            </div>
            <div className="space-y-1.5">
              <Label>SMTP-Port</Label>
              <Input placeholder="587 (TLS) / 465 (SSL)" {...f('mail_port')} />
            </div>
            <div className="space-y-1.5">
              <Label>Verschlüsselung</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={getValue('mail_encryption')}
                onChange={(e) => setValue('mail_encryption', e.target.value)}
              >
                <option value="tls">TLS (empfohlen, Port 587)</option>
                <option value="ssl">SSL (Port 465)</option>
                <option value="">Keine</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>SMTP-Benutzername</Label>
              <Input placeholder="info@meine-werkstatt.de" {...f('mail_username')} />
            </div>
            <div className="space-y-1.5">
              <Label>SMTP-Passwort</Label>
              <Input type="password" placeholder="••••••••" {...f('mail_password')} />
            </div>
          </div>

          <Separator />

          <div className="rounded-xl border bg-blue-50 dark:bg-blue-950/30 p-4 space-y-3">
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-2">
              <Shield className="h-4 w-4" /> Test-E-Mail senden
            </p>
            <p className="text-xs text-muted-foreground">Sendet eine Test-E-Mail, um die SMTP-Konfiguration zu prüfen.</p>
            <div className="flex gap-2">
              <Input
                placeholder="test@example.com"
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="max-w-xs"
              />
              <Button onClick={handleTest} disabled={testing} variant="outline" className="gap-2 shrink-0">
                {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Testen
              </Button>
            </div>
          </div>

          <div className="rounded-xl border bg-muted/40 p-4 text-xs text-muted-foreground space-y-1">
            <p className="font-semibold">Beliebte SMTP-Anbieter:</p>
            <p>• <strong>Gmail:</strong> smtp.gmail.com · Port 587 · TLS (App-Passwort erforderlich)</p>
            <p>• <strong>IONOS:</strong> smtp.ionos.de · Port 587 · TLS</p>
            <p>• <strong>Outlook/Office365:</strong> smtp.office365.com · Port 587 · TLS</p>
            <p>• <strong>Strato:</strong> smtp.strato.de · Port 465 · SSL</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Dokumente & Design ───────────────────────────────────────────────────────
const TEMPLATES = [
  {
    id: 'classic',
    name: 'Klassisch',
    desc: 'Sauber, professionell — Standard für alle Werkstätten',
    preview: 'bg-gradient-to-br from-gray-50 to-gray-100 border-gray-300',
    accent: '#111827',
  },
  {
    id: 'modern',
    name: 'Modern',
    desc: 'Akzentuierte Farbe im Header, zeitgemäßes Layout',
    preview: 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-300',
    accent: '#1d4ed8',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    desc: 'Reduziert und elegant — für gehobene Ansprüche',
    preview: 'bg-gradient-to-br from-slate-50 to-slate-100 border-slate-400',
    accent: '#334155',
  },
];

function TemplateCard({
  template,
  selected,
  onSelect,
  accentColor,
}: {
  template: typeof TEMPLATES[0];
  selected: boolean;
  onSelect: () => void;
  accentColor: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative rounded-xl border-2 p-3 text-left transition-all hover:shadow-md ${
        selected ? 'border-primary shadow-md ring-2 ring-primary/20' : 'border-border hover:border-primary/40'
      }`}
    >
      {selected && (
        <div className="absolute top-2 right-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
          <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" />
        </div>
      )}
      <div className={`rounded-lg border h-20 mb-3 p-2 ${template.preview}`}>
        <div className="flex justify-between items-start mb-1.5">
          <div className="space-y-0.5">
            <div className="h-1.5 w-12 rounded bg-gray-400" />
            <div className="h-1 w-8 rounded bg-gray-300" />
          </div>
          <div
            className="h-4 w-14 rounded text-[6px] font-bold flex items-center justify-center text-white"
            style={{ backgroundColor: accentColor }}
          >
            RECHNUNG
          </div>
        </div>
        <div className="space-y-0.5 mt-1">
          <div className="h-0.5 w-full rounded bg-gray-200" />
          <div className="h-0.5 w-3/4 rounded bg-gray-200" />
          <div className="h-0.5 w-1/2 rounded bg-gray-200" />
        </div>
      </div>
      <p className="text-xs font-bold text-foreground">{template.name}</p>
      <p className="text-[10px] text-muted-foreground mt-0.5">{template.desc}</p>
    </button>
  );
}

function DokumenteSection({
  getValue, setValue,
}: { getValue: (k: string) => string; setValue: (k: string, v: string) => void }) {
  const invoiceTemplate   = getValue('invoice_template')   || 'classic';
  const quotationTemplate = getValue('quotation_template') || 'classic';
  const invoiceAccent     = getValue('invoice_accent_color')   || '#111827';
  const quotationAccent   = getValue('quotation_accent_color') || '#0f4c81';
  const showBank = getValue('show_bank_on_invoice') !== '0';
  const showTax  = getValue('show_tax_on_invoice')  !== '0';

  const ta = (key: string) => ({
    value: getValue(key),
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setValue(key, e.target.value),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-primary" /> Rechnungs-Design
          </CardTitle>
          <CardDescription>Wählen Sie das Layout für Ihre Rechnungen (PDF)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {TEMPLATES.map((t) => (
              <TemplateCard
                key={t.id}
                template={t}
                selected={invoiceTemplate === t.id}
                onSelect={() => setValue('invoice_template', t.id)}
                accentColor={invoiceTemplate === t.id ? invoiceAccent : t.accent}
              />
            ))}
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-muted-foreground" /> Akzentfarbe (Rechnung)
            </Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={invoiceAccent}
                onChange={(e) => setValue('invoice_accent_color', e.target.value)}
                className="h-9 w-14 rounded-md border border-input cursor-pointer"
              />
              <Input
                placeholder="#111827"
                value={invoiceAccent}
                onChange={(e) => setValue('invoice_accent_color', e.target.value)}
                className="font-mono max-w-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-primary" /> Angebots-Design
          </CardTitle>
          <CardDescription>Wählen Sie das Layout für Ihre Kostenvoranschläge (PDF)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {TEMPLATES.map((t) => (
              <TemplateCard
                key={t.id}
                template={t}
                selected={quotationTemplate === t.id}
                onSelect={() => setValue('quotation_template', t.id)}
                accentColor={quotationTemplate === t.id ? quotationAccent : t.accent}
              />
            ))}
          </div>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-muted-foreground" /> Akzentfarbe (Angebot)
            </Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={quotationAccent}
                onChange={(e) => setValue('quotation_accent_color', e.target.value)}
                className="h-9 w-14 rounded-md border border-input cursor-pointer"
              />
              <Input
                placeholder="#0f4c81"
                value={quotationAccent}
                onChange={(e) => setValue('quotation_accent_color', e.target.value)}
                className="font-mono max-w-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-primary" /> Texte & Hinweise
          </CardTitle>
          <CardDescription>Diese Texte erscheinen automatisch auf den entsprechenden Dokumenten</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Zahlungsbedingungen (Rechnung)</Label>
            <Textarea
              placeholder="Zahlbar innerhalb von 14 Tagen nach Rechnungseingang."
              className="resize-none"
              rows={2}
              {...ta('invoice_payment_terms')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Standard-Notiz (Rechnung)</Label>
            <Textarea
              placeholder="Vielen Dank für Ihren Auftrag!"
              className="resize-none"
              rows={2}
              {...ta('invoice_notes_default')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Fußzeile Rechnung</Label>
            <Textarea
              placeholder="z.B. Mitglied im ZDK · Zertifizierter Fachbetrieb"
              className="resize-none"
              rows={2}
              {...ta('invoice_footer_text')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Fußzeile Angebot</Label>
            <Textarea
              placeholder="z.B. Kostenvoranschlag unverbindlich gemäß §632 BGB"
              className="resize-none"
              rows={2}
              {...ta('quotation_footer_text')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Gültigkeit Angebot (Tage)</Label>
            <Input
              type="number"
              min="1"
              placeholder="30"
              value={getValue('quotation_validity_days')}
              onChange={(e) => setValue('quotation_validity_days', e.target.value)}
              className="max-w-xs"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-4 w-4 text-primary" /> Anzeige-Optionen
          </CardTitle>
          <CardDescription>Legen Sie fest, welche Informationen auf Dokumenten erscheinen</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            { key: 'show_bank_on_invoice', label: 'Bankverbindung auf Rechnungen anzeigen',       checked: showBank },
            { key: 'show_tax_on_invoice',  label: 'Steuernummer / USt-IdNr. auf Rechnungen anzeigen', checked: showTax  },
          ].map(({ key, label, checked }) => (
            <label key={key} className="flex items-center gap-3 cursor-pointer group">
              <div
                onClick={() => setValue(key, checked ? '0' : '1')}
                className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer ${
                  checked ? 'bg-primary' : 'bg-muted-foreground/30'
                }`}
              >
                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                  checked ? 'translate-x-5' : 'translate-x-1'
                }`} />
              </div>
              <span className="text-sm font-medium group-hover:text-primary transition-colors">{label}</span>
            </label>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
