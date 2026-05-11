import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  ArrowUpCircle, CheckCircle2, Users, Car, UserCheck, HardDrive,
  Calendar, CreditCard, AlertCircle, AlertTriangle, Download,
  Receipt, TrendingUp, RefreshCw, Loader2, RotateCcw, PackageOpen,
  FileDown, ExternalLink,
} from 'lucide-react';
import { useTenantPlan } from '@/hooks/useTenantPlan';
import { useTenantStore } from '@/stores/tenant-store';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { PlanUsage } from '@/types';

const RESOURCE_META: Record<keyof PlanUsage, { label: string; icon: React.ElementType; color: string }> = {
  users:      { label: 'Nutzer',    icon: Users,     color: 'from-blue-500 to-blue-600' },
  customers:  { label: 'Kunden',    icon: UserCheck, color: 'from-emerald-500 to-teal-600' },
  vehicles:   { label: 'Fahrzeuge', icon: Car,       color: 'from-violet-500 to-purple-600' },
  storage_gb: { label: 'Speicher',  icon: HardDrive, color: 'from-orange-500 to-amber-600' },
};

const invoiceStatusMeta = (s: string) => {
  if (s === 'paid')    return { cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: 'Bezahlt' };
  if (s === 'overdue') return { cls: 'bg-red-100 text-red-700 border-red-200',             label: 'Überfällig' };
  if (s === 'issued')  return { cls: 'bg-blue-100 text-blue-700 border-blue-200',           label: 'Ausstehend' };
  return                      { cls: 'bg-gray-100 text-gray-500 border-gray-200',           label: 'Entwurf' };
};

const subscriptionStatusMeta = (s: string) => {
  if (s === 'active')    return { cls: 'bg-emerald-100 text-emerald-700', label: 'Aktiv' };
  if (s === 'trial')     return { cls: 'bg-blue-100 text-blue-700',       label: 'Testphase' };
  if (s === 'past_due')  return { cls: 'bg-amber-100 text-amber-700',     label: 'Überfällig' };
  if (s === 'cancelled') return { cls: 'bg-red-100 text-red-700',         label: 'Gekündigt' };
  return                        { cls: 'bg-gray-100 text-gray-600',       label: s };
};

export default function BillingPage() {
  const { subscription, plan, usage, isOnTrial, trialDaysLeft, loading } = useTenantPlan();
  const { fetchSubscription, fetchUsage, platformInvoices } = useTenantStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [initLoaded, setInitLoaded] = useState(false);

  // Cancel dialog
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Action loading states
  const [exporting, setExporting] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [activating, setActivating] = useState(false);

  useEffect(() => {
    Promise.all([fetchSubscription(), fetchUsage()]).finally(() => setInitLoaded(true));

    // Handle Stripe return — poll until webhook activates the subscription
    const stripeStatus = searchParams.get('stripe');
    if (stripeStatus === 'success') {
      setSearchParams({});
      toast.success('Zahlung erfolgreich! Abonnement wird aktiviert…');
      setActivating(true);
      let attempts = 0;
      const pollId = setInterval(async () => {
        attempts++;
        await fetchSubscription();

        // Check if subscription now has a stripe_subscription_id (webhook arrived)
        const sub = useTenantStore.getState().subscription;
        if (sub?.stripe_subscription_id) {
          clearInterval(pollId);
          setActivating(false);
          toast.success('Abonnement wurde erfolgreich aktiviert!');
          return;
        }

        // Give up after 10 attempts (~30s)
        if (attempts >= 10) {
          clearInterval(pollId);
          setActivating(false);
        }
      }, 3000);
    }
  }, []);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await api.post('/saas/cancel', { reason: cancelReason, immediate: false });
      toast.success(res.data.message ?? 'Kündigung wurde vorgemerkt.');
      setShowCancelDialog(false);
      setCancelReason('');
      await fetchSubscription();
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Kündigung fehlgeschlagen.');
    } finally {
      setCancelling(false);
    }
  };

  const handleUndoCancel = async () => {
    setUndoing(true);
    try {
      await api.delete('/saas/cancel');
      toast.success('Kündigung widerrufen. Ihr Abonnement läuft weiter.');
      await fetchSubscription();
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Widerruf fehlgeschlagen.');
    } finally {
      setUndoing(false);
    }
  };

  const handleOpenBillingPortal = async () => {
    setOpeningPortal(true);
    try {
      const res = await api.post('/stripe/portal');
      window.location.href = res.data.url;
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Stripe-Portal konnte nicht geöffnet werden.');
      setOpeningPortal(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const res = await api.post('/export/company-data', {}, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
      const a   = document.createElement('a');
      a.href = url;
      const disposition = (res.headers['content-disposition'] as string) ?? '';
      const match = disposition.match(/filename="?([^";\n]+)"?/);
      a.download = match?.[1] ?? 'KFZ_Datenexport.zip';
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Export erfolgreich heruntergeladen.');
    } catch {
      toast.error('Export fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      setExporting(false);
    }
  };

  if (!initLoaded || loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span className="text-sm">Abrechnungsdaten werden geladen…</span>
      </div>
    );
  }

  const subStatus = subscription?.status ?? 'unknown';
  const statusMeta = subscriptionStatusMeta(subStatus);
  const isPendingCancel = !!(subscription as any)?.cancel_at_period_end;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">

      {/* ── Gradient Header ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-violet-600 to-purple-700 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/5 blur-2xl" />
        <div className="absolute -bottom-8 left-1/3 h-32 w-32 rounded-full bg-white/5 blur-xl" />
        <div className="relative z-10 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="h-4 w-4 text-white/80" />
              <span className="text-sm font-medium text-white/80">Mein Konto</span>
            </div>
            <h1 className="text-2xl font-black">Abrechnung &amp; Abonnement</h1>
            <p className="mt-1 text-sm text-white/60">Tarif · Ressourcennutzung · Rechnungshistorie · Datenverwaltung</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={handleOpenBillingPortal} disabled={openingPortal}
              className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
              {openingPortal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
              Stripe-Portal
            </Button>
            <Button size="sm" variant="ghost" onClick={() => Promise.all([fetchSubscription(), fetchUsage()])}
              className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Aktualisieren
            </Button>
          </div>
        </div>
      </div>

      {/* ── Activating Banner ── */}
      {activating && (
        <Card className="border-emerald-300 bg-emerald-50 shadow-sm">
          <CardContent className="pt-4 flex items-center gap-3">
            <Loader2 className="text-emerald-600 shrink-0 h-5 w-5 animate-spin" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-emerald-900">Abonnement wird aktiviert…</p>
              <p className="text-sm text-emerald-700 mt-0.5">
                Zahlung bestätigt. Die Seite aktualisiert sich automatisch sobald Ihr neues Abonnement aktiv ist.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Trial Banner ── */}
      {isOnTrial && (
        <Card className="border-blue-300 bg-blue-50 shadow-sm">
          <CardContent className="pt-4 flex flex-wrap items-center gap-3">
            <AlertCircle className="text-blue-600 shrink-0 h-5 w-5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-blue-900">
                Testphase läuft — noch {trialDaysLeft} {trialDaysLeft === 1 ? 'Tag' : 'Tage'}
              </p>
              <p className="text-sm text-blue-700 mt-0.5">
                Wählen Sie jetzt einen Tarif, um nach der Testphase nahtlos weiterzuarbeiten.
              </p>
            </div>
            <Button size="sm" onClick={() => navigate('/billing/upgrade')} className="shrink-0">
              Tarif jetzt wählen
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Pending Cancel Banner ── */}
      {isPendingCancel && (
        <Card className="border-amber-300 bg-amber-50 shadow-sm">
          <CardContent className="pt-4 flex flex-wrap items-center gap-3">
            <AlertTriangle className="text-amber-600 shrink-0 h-5 w-5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-amber-900">Kündigung vorgemerkt</p>
              <p className="text-sm text-amber-700 mt-0.5">
                Ihr Zugang läuft bis Ende der aktuellen Abrechnungsperiode. Danach wird das Konto gesperrt.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={handleUndoCancel} disabled={undoing}
              className="shrink-0 border-amber-400 text-amber-700 hover:bg-amber-100 gap-1.5">
              {undoing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
              Kündigung widerrufen
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Current Plan ── */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between flex-wrap gap-2">
            <div>
              <CardTitle>Aktuelles Abonnement</CardTitle>
              <CardDescription>Details zu Ihrem aktiven Tarif</CardDescription>
            </div>
            <Badge className={statusMeta.cls}>{statusMeta.label}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-3xl font-black">{plan?.label ?? '—'}</p>
              <p className="text-muted-foreground text-sm mt-0.5">
                {subscription?.billing_cycle === 'yearly'
                  ? `${Number(plan?.price_yearly ?? 0).toFixed(2)} €/Jahr`
                  : `${Number(plan?.price_monthly ?? 0).toFixed(2)} €/Monat`}
              </p>
            </div>
            <Button onClick={() => navigate('/billing/upgrade')} className="gap-2">
              <ArrowUpCircle className="w-4 h-4" />
              Tarif wechseln
            </Button>
          </div>

          <Separator />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2">
              <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Beginn der Periode</p>
                <p className="font-semibold">
                  {subscription?.current_period_start
                    ? format(new Date(subscription.current_period_start), 'dd. MMMM yyyy', { locale: de })
                    : subscription?.starts_at
                    ? format(new Date(subscription.starts_at), 'dd. MMMM yyyy', { locale: de })
                    : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2">
              <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Aktuelle Periode bis</p>
                <p className="font-semibold">
                  {subscription?.current_period_end
                    ? format(new Date(subscription.current_period_end), 'dd. MMMM yyyy', { locale: de })
                    : subscription?.ends_at
                    ? format(new Date(subscription.ends_at), 'dd. MMMM yyyy', { locale: de })
                    : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2">
              <TrendingUp className="w-4 h-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Abrechnungszyklus</p>
                <p className="font-semibold capitalize">
                  {subscription?.billing_cycle === 'yearly'
                    ? 'Jährlich'
                    : subscription?.billing_cycle === 'monthly'
                    ? 'Monatlich' : '—'}
                </p>
              </div>
            </div>
          </div>

          {plan?.features && plan.features.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Enthaltene Features
              </p>
              <div className="flex flex-wrap gap-1.5">
                {plan.features.map((f) => (
                  <span key={f} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    {f.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Resource Usage ── */}
      {usage && (
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle>Ressourcennutzung</CardTitle>
            <CardDescription>Aktuelle Nutzung im Vergleich zu Ihrem Tarif</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(Object.keys(RESOURCE_META) as (keyof PlanUsage)[]).map((key) => {
                const meta = RESOURCE_META[key];
                const item = usage[key];
                if (!item) return null;
                const isUnlimited = item.max === -1;
                const percent = !isUnlimited && item.max > 0
                  ? Math.min(100, Math.round((item.current / item.max) * 100))
                  : 0;
                const Icon = meta.icon;
                const danger = !isUnlimited && percent >= 90;
                const warn   = !isUnlimited && percent >= 75 && percent < 90;

                return (
                  <div key={key} className="rounded-xl border p-4 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${meta.color} shadow-sm`}>
                        <Icon className="h-4 w-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{meta.label}</p>
                        <p className={`text-xs font-medium ${danger ? 'text-red-500' : warn ? 'text-amber-500' : 'text-muted-foreground'}`}>
                          {isUnlimited ? `${item.current} von ∞` : `${item.current} von ${item.max}`}
                        </p>
                      </div>
                      {!isUnlimited && (
                        <span className={`text-sm font-bold ${danger ? 'text-red-500' : warn ? 'text-amber-500' : 'text-muted-foreground'}`}>
                          {percent}%
                        </span>
                      )}
                    </div>
                    {!isUnlimited && (
                      <Progress
                        value={percent}
                        className={`h-1.5 ${danger ? '[&>div]:bg-red-500' : warn ? '[&>div]:bg-amber-500' : ''}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Platform Invoice History ── */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4" /> Rechnungshistorie
          </CardTitle>
          <CardDescription>Ihre letzten Plattform-Rechnungen</CardDescription>
        </CardHeader>
        <CardContent>
          {platformInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
              <PackageOpen className="h-8 w-8 opacity-40" />
              <p className="text-sm">Keine Rechnungen vorhanden</p>
              <p className="text-xs">Rechnungen erscheinen hier nach dem ersten Abrechnungszyklus.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {platformInvoices.map((inv) => {
                const sm = invoiceStatusMeta(inv.status);
                return (
                  <div key={inv.id}
                    className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm hover:bg-muted/30 transition-colors">
                    <div className="min-w-0">
                      <p className="font-semibold">{inv.invoice_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {inv.period_month
                          ? format(new Date(inv.period_month), 'MMMM yyyy', { locale: de })
                          : '—'}
                        {inv.issued_at ? ` · Ausgestellt: ${format(new Date(inv.issued_at), 'dd.MM.yyyy')}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-bold">{Number(inv.amount_gross).toFixed(2)} €</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sm.cls}`}>
                        {sm.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Data Export ── */}
      <Card className="shadow-sm border-emerald-200/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileDown className="h-4 w-4 text-emerald-600" /> Unternehmensdaten exportieren
          </CardTitle>
          <CardDescription>
            Laden Sie alle Ihre Daten als ZIP-Archiv herunter (Kunden, Fahrzeuge, Aufträge, Rechnungen, u.v.m.)
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between flex-wrap gap-3">
          <ul className="text-xs text-muted-foreground space-y-0.5">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" /> Kunden, Fahrzeuge, Aufträge, Rechnungen</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" /> Ersatzteile, Lieferanten, Termine, Zahlungen</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" /> CSV-Dateien (Excel-kompatibel) + Einstellungen als JSON</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" /> DSGVO-konform – keine Passwörter enthalten</li>
          </ul>
          <Button onClick={handleExportData} disabled={exporting} className="gap-1.5 shrink-0">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? 'Wird exportiert…' : 'Alle Daten exportieren (ZIP)'}
          </Button>
        </CardContent>
      </Card>

      {/* ── Danger Zone ── */}
      {!isPendingCancel && subStatus !== 'cancelled' && (
        <Card className="shadow-sm border-destructive/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-destructive text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Abonnement kündigen
            </CardTitle>
            <CardDescription>
              Ihr Konto wird am Ende der aktuellen Abrechnungsperiode gesperrt.
              Sie können die Kündigung jederzeit bis dahin widerrufen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" size="sm" onClick={() => setShowCancelDialog(true)}>
              Abonnement kündigen
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Cancel Dialog ── */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" /> Abonnement kündigen
            </DialogTitle>
            <DialogDescription>
              Ihr Zugang bleibt bis zum Ende der aktuellen Abrechnungsperiode aktiv.
              Danach wird Ihr Konto gesperrt.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
              Aktiv bis: <strong>
                {subscription?.current_period_end
                  ? format(new Date(subscription.current_period_end), 'dd. MMMM yyyy', { locale: de })
                  : '—'}
              </strong>
            </div>
            <div>
              <Label htmlFor="cancelReason">Kündigungsgrund (optional)</Label>
              <Textarea
                id="cancelReason"
                className="mt-1"
                placeholder="Warum möchten Sie kündigen?"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Abbrechen
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelling} className="gap-1.5">
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Jetzt kündigen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
