import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Car, Building2, User, Mail, Lock, Phone, MapPin, ChevronRight,
  ChevronLeft, CheckCircle2, Zap, Loader2, ArrowRight, Shield,
  Star, Crown, Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { SaasPlan } from '@/types';

// ─── Step indicator ────────────────────────────────────────────────────────
function StepIndicator({ step }: { step: 1 | 2 }) {
  const steps = [
    { n: 1, label: 'Werkstatt-Daten' },
    { n: 2, label: 'Tarif wählen' },
  ];
  return (
    <div className="flex items-center justify-center gap-0 mb-8">
      {steps.map((s, i) => (
        <div key={s.n} className="flex items-center">
          <div className="flex flex-col items-center gap-1">
            <div
              className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                step === s.n
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-200'
                  : step > s.n
                  ? 'bg-emerald-500 text-white'
                  : 'bg-gray-100 text-gray-400 border border-gray-200'
              }`}
            >
              {step > s.n ? <CheckCircle2 className="h-4 w-4" /> : s.n}
            </div>
            <span className={`text-xs font-medium ${step === s.n ? 'text-blue-600' : 'text-gray-400'}`}>
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`h-0.5 w-16 mx-2 mb-5 transition-all ${step > 1 ? 'bg-emerald-400' : 'bg-gray-200'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Plan icon ────────────────────────────────────────────────────────────
function PlanIcon({ slug }: { slug: string }) {
  if (slug === 'basic')            return <Zap className="h-5 w-5" />;
  if (slug === 'middle')           return <Star className="h-5 w-5" />;
  if (slug === 'premium')          return <Crown className="h-5 w-5" />;
  if (slug === 'enterprise-custom') return <Sparkles className="h-5 w-5" />;
  return <Zap className="h-5 w-5" />;
}

const PLAN_STYLE: Record<string, { border: string; badge: string; iconBg: string }> = {
  basic:            { border: 'border-gray-200 hover:border-gray-300',        badge: '',                                   iconBg: 'bg-gray-100 text-gray-600' },
  middle:           { border: 'border-blue-400 ring-2 ring-blue-400',          badge: 'bg-blue-600 text-white',              iconBg: 'bg-blue-100 text-blue-600' },
  premium:          { border: 'border-violet-400 hover:border-violet-500',      badge: 'bg-violet-600 text-white',            iconBg: 'bg-violet-100 text-violet-600' },
  'enterprise-custom': { border: 'border-amber-400 hover:border-amber-500',    badge: 'bg-amber-500 text-white',             iconBg: 'bg-amber-100 text-amber-600' },
};

// ─── Main component ───────────────────────────────────────────────────────
interface Step1Data {
  company_name: string;
  owner_name: string;
  email: string;
  password: string;
  password_confirm: string;
  phone: string;
  street: string;
  city: string;
}

export default function RegisterPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [yearly, setYearly] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SaasPlan | null>(null);

  const [form, setForm] = useState<Step1Data>({
    company_name: '',
    owner_name: '',
    email: '',
    password: '',
    password_confirm: '',
    phone: '',
    street: '',
    city: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof Step1Data, string>>>({});
  const [globalError, setGlobalError] = useState('');

  // Fetch plans when step 2 mounts and auto-select first plan
  useEffect(() => {
    if (step === 2 && plans.length === 0) {
      setPlansLoading(true);
      api.get('/saas/plans')
        .then((r) => {
          const loaded: SaasPlan[] = r.data.plans ?? [];
          setPlans(loaded);
          // Auto-select the recommended (middle) plan or the first one
          if (loaded.length > 0 && !selectedPlan) {
            const recommended = loaded.find((p) => p.slug === 'middle') ?? loaded[0];
            setSelectedPlan(recommended);
          }
        })
        .catch(() => { /* plans unavailable — allow trial-only flow */ })
        .finally(() => setPlansLoading(false));
    }
  }, [step]);

  const set = (field: keyof Step1Data) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  // ── Step 1 validation ─────────────────────────────────────────────────
  const validateStep1 = (): boolean => {
    const newErrors: Partial<Record<keyof Step1Data, string>> = {};
    if (!form.company_name.trim()) newErrors.company_name = 'Pflichtfeld';
    if (!form.owner_name.trim())   newErrors.owner_name   = 'Pflichtfeld';
    if (!form.email.trim())        newErrors.email        = 'Pflichtfeld';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Ungültige E-Mail-Adresse';
    if (!form.password)            newErrors.password     = 'Pflichtfeld';
    else if (form.password.length < 8) newErrors.password = 'Mindestens 8 Zeichen';
    if (form.password !== form.password_confirm) newErrors.password_confirm = 'Passwörter stimmen nicht überein';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNextStep = () => {
    if (validateStep1()) setStep(2);
  };

  // ── Final submit ──────────────────────────────────────────────────────
  const handleSubmit = async (plan: SaasPlan, cycle: 'monthly' | 'yearly') => {
    setSubmitting(true);
    setGlobalError('');
    try {
      // 1. Register tenant + admin user (creates 14-day trial)
      const regRes = await api.post('/saas/register', {
        company_name: form.company_name,
        owner_name:   form.owner_name,
        email:        form.email,
        password:     form.password,
        phone:        form.phone || undefined,
        street:       form.street || undefined,
        city:         form.city || undefined,
        plan:         plan.slug,
      });

      const { token, user } = regRes.data;

      // 2. Store auth token
      localStorage.setItem('token', token);
      if (user?.tenant_id) localStorage.setItem('tenant_id', String(user.tenant_id));
      useAuthStore.setState({ user, token, isAuthenticated: true });

      toast.success('Konto erfolgreich erstellt!');

      // 3. If plan has a Stripe price — go to Stripe Checkout
      const hasStripe = cycle === 'yearly'
        ? !!(plan as any).stripe_price_yearly
        : !!(plan as any).stripe_price_monthly;

      if (hasStripe) {
        try {
          const checkoutRes = await api.post('/stripe/checkout', {
            plan: plan.slug,
            billing_cycle: cycle,
          });
          window.location.href = checkoutRes.data.url;
        } catch {
          // Stripe failed — still registered, go to dashboard
          toast.info('Weiterleitung zu Stripe fehlgeschlagen. Sie können den Tarif später upgraden.');
          navigate('/dashboard');
        }
      } else {
        // No Stripe price configured — just go to dashboard (trial active)
        navigate('/dashboard');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message
        ?? Object.values(err?.response?.data?.errors ?? {}).flat().join(' ')
        ?? 'Registrierung fehlgeschlagen.';
      setGlobalError(String(msg));
    } finally {
      setSubmitting(false);
    }
  };

  // ── Trial only (skip payment) ─────────────────────────────────────────
  const handleTrialOnly = async () => {

    setSubmitting(true);
    setGlobalError('');
    try {
      const regRes = await api.post('/saas/register', {
        company_name: form.company_name,
        owner_name:   form.owner_name,
        email:        form.email,
        password:     form.password,
        phone:        form.phone || undefined,
        street:       form.street || undefined,
        city:         form.city || undefined,
        ...(selectedPlan ? { plan: selectedPlan.slug } : {}),
      });

      const { token, user } = regRes.data;
      localStorage.setItem('token', token);
      if (user?.tenant_id) localStorage.setItem('tenant_id', String(user.tenant_id));
      useAuthStore.setState({ user, token, isAuthenticated: true });

      toast.success('Konto erstellt! Ihre 14-tägige Testphase läuft.');
      navigate('/dashboard');
    } catch (err: any) {
      const status = err?.response?.status;
      const serverMsg: string =
        err?.response?.data?.message ??
        Object.values(err?.response?.data?.errors ?? {}).flat().join(' ') ??
        '';
      // 404 with SaasPlan hint → no plans in DB
      const msg =
        status === 404 && (serverMsg.toLowerCase().includes('saasplan') || serverMsg === '')
          ? 'Die Tarifdaten sind noch nicht in der Datenbank vorhanden. Bitte wenden Sie sich an den Administrator.'
          : serverMsg || 'Registrierung fehlgeschlagen.';
      setGlobalError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const yearlyDiscount = (p: SaasPlan) => {
    if (!p.price_monthly || !p.price_yearly) return 0;
    return Math.round((1 - p.price_yearly / (p.price_monthly * 12)) * 100);
  };

  // ═══════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 flex flex-col relative overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 pointer-events-none" style={{
        backgroundImage: `linear-gradient(rgba(99,102,241,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,.07) 1px,transparent 1px)`,
        backgroundSize: '60px 60px',
      }} />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="relative z-10 px-6 py-5 shrink-0">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-900/50 group-hover:bg-blue-500 transition-colors">
              <Car className="w-5 h-5 text-white" />
            </div>
            <span className="font-black text-lg text-white tracking-tight">KFZ<span className="text-blue-400">Plans</span></span>
          </Link>
          <Link to="/login" className="text-sm text-slate-400 hover:text-white transition-colors">
            Schon ein Konto?{' '}<span className="text-blue-400 font-semibold hover:text-blue-300">Anmelden →</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-start py-8 px-4">
      {/* Card */}
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl shadow-black/50 border border-slate-100 overflow-hidden">

        {/* Header gradient */}
        <div className="bg-gradient-to-r from-blue-600 to-violet-600 px-8 py-6 text-white">
          <h1 className="text-xl font-bold">
            {step === 1 ? 'Werkstatt registrieren' : 'Tarif auswählen'}
          </h1>
          <p className="text-sm text-white/70 mt-0.5">
            {step === 1
              ? 'Erstellen Sie Ihr Konto in wenigen Minuten.'
              : '14 Tage kostenlos testen — keine Kreditkarte erforderlich für die Testphase.'}
          </p>
        </div>

        <div className="px-8 py-7">
          <StepIndicator step={step} />

          {globalError && (
            <div className="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {globalError}
            </div>
          )}

          {/* ──────────── STEP 1 ──────────── */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Company + Owner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="company_name" className="flex items-center gap-1.5 text-sm font-medium">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> Firmenname <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="company_name"
                    placeholder="Muster Werkstatt GmbH"
                    value={form.company_name}
                    onChange={set('company_name')}
                    className={errors.company_name ? 'border-red-400 focus-visible:ring-red-300' : ''}
                  />
                  {errors.company_name && <p className="text-xs text-red-500">{errors.company_name}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="owner_name" className="flex items-center gap-1.5 text-sm font-medium">
                    <User className="h-3.5 w-3.5 text-muted-foreground" /> Inhaber Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="owner_name"
                    placeholder="Max Mustermann"
                    value={form.owner_name}
                    onChange={set('owner_name')}
                    className={errors.owner_name ? 'border-red-400 focus-visible:ring-red-300' : ''}
                  />
                  {errors.owner_name && <p className="text-xs text-red-500">{errors.owner_name}</p>}
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="flex items-center gap-1.5 text-sm font-medium">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" /> E-Mail-Adresse <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="inhaber@werkstatt.de"
                  value={form.email}
                  onChange={set('email')}
                  className={errors.email ? 'border-red-400 focus-visible:ring-red-300' : ''}
                />
                {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
              </div>

              {/* Passwords */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="flex items-center gap-1.5 text-sm font-medium">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" /> Passwort <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Mindestens 8 Zeichen"
                    value={form.password}
                    onChange={set('password')}
                    className={errors.password ? 'border-red-400 focus-visible:ring-red-300' : ''}
                  />
                  {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password_confirm" className="flex items-center gap-1.5 text-sm font-medium">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" /> Passwort bestätigen <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="password_confirm"
                    type="password"
                    placeholder="Passwort wiederholen"
                    value={form.password_confirm}
                    onChange={set('password_confirm')}
                    className={errors.password_confirm ? 'border-red-400 focus-visible:ring-red-300' : ''}
                  />
                  {errors.password_confirm && <p className="text-xs text-red-500">{errors.password_confirm}</p>}
                </div>
              </div>

              {/* Optional fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="flex items-center gap-1.5 text-sm font-medium">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Telefon
                  </Label>
                  <Input
                    id="phone"
                    placeholder="+49 123 456789"
                    value={form.phone}
                    onChange={set('phone')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="street" className="flex items-center gap-1.5 text-sm font-medium">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" /> Straße & Nr.
                  </Label>
                  <Input
                    id="street"
                    placeholder="Hauptstraße 1"
                    value={form.street}
                    onChange={set('street')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city" className="flex items-center gap-1.5 text-sm font-medium">
                    Stadt
                  </Label>
                  <Input
                    id="city"
                    placeholder="Berlin"
                    value={form.city}
                    onChange={set('city')}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2">
                <Link to="/login" className="text-sm text-muted-foreground hover:text-blue-600 transition-colors">
                  Schon ein Konto? Anmelden
                </Link>
                <Button onClick={handleNextStep} className="gap-2 bg-blue-600 hover:bg-blue-700 px-6">
                  Weiter
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ──────────── STEP 2 ──────────── */}
          {step === 2 && (
            <div className="space-y-5">

              {/* Billing toggle */}
              <div className="flex items-center justify-center gap-3 py-1">
                <span className={`text-sm font-medium ${!yearly ? 'text-gray-900' : 'text-gray-400'}`}>Monatlich</span>
                <Switch checked={yearly} onCheckedChange={setYearly} />
                <span className={`text-sm font-medium ${yearly ? 'text-gray-900' : 'text-gray-400'}`}>
                  Jährlich
                  <Badge variant="secondary" className="ml-2 bg-emerald-100 text-emerald-700 text-[10px] py-0">bis 17% sparen</Badge>
                </span>
              </div>

              {/* Trial note */}
              <div className="flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-100 px-4 py-2.5 text-sm text-blue-700">
                <Shield className="h-4 w-4 shrink-0" />
                <span><strong>14 Tage kostenlos testen</strong> — Sie können den Tarif auch nach der Registrierung wechseln.</span>
              </div>

              {/* Plan cards */}
              {plansLoading ? (
                <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm">Tarife werden geladen…</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {plans.map((plan) => {
                    const style = PLAN_STYLE[plan.slug] ?? PLAN_STYLE.basic;
                    const isSelected = selectedPlan?.id === plan.id;
                    const discount = yearlyDiscount(plan);
                    const isEnterprise = plan.slug === 'enterprise-custom';
                    const price = yearly ? plan.price_yearly : plan.price_monthly;

                    return (
                      <div
                        key={plan.id}
                        onClick={() => !isEnterprise && setSelectedPlan(plan)}
                        className={`relative rounded-xl border-2 p-4 cursor-pointer transition-all ${style.border} ${
                          isSelected ? 'ring-2 ring-offset-1 ring-blue-500 scale-[1.01]' : ''
                        } ${isEnterprise ? 'cursor-default opacity-80' : 'hover:shadow-md'}`}
                      >
                        {plan.slug === 'middle' && (
                          <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-bold bg-blue-600 text-white rounded-full px-3 py-0.5">
                            EMPFOHLEN
                          </span>
                        )}

                        <div className="flex items-start justify-between mb-3">
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${style.iconBg}`}>
                            <PlanIcon slug={plan.slug} />
                          </div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-blue-600 flex items-center justify-center">
                              <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                            </div>
                          )}
                        </div>

                        <p className="font-bold text-base">{plan.label}</p>

                        {isEnterprise ? (
                          <p className="text-sm text-muted-foreground mt-1">Individuelle Preisgestaltung</p>
                        ) : (
                          <div className="flex items-baseline gap-1 mt-1">
                            <span className="text-2xl font-black">{price.toFixed(0)}€</span>
                            <span className="text-xs text-muted-foreground">/{yearly ? 'Jahr' : 'Monat'}</span>
                            {yearly && discount > 0 && (
                              <Badge className="ml-1 bg-emerald-100 text-emerald-700 text-[10px] py-0">-{discount}%</Badge>
                            )}
                          </div>
                        )}

                        <ul className="mt-3 space-y-1">
                          {[
                            plan.max_users === -1   ? 'Unbegrenzte Nutzer'   : `${plan.max_users} Nutzer`,
                            plan.max_customers === -1 ? 'Unbegrenzte Kunden' : `${plan.max_customers} Kunden`,
                            plan.max_vehicles === -1  ? 'Unbegrenzte Fahrzeuge' : `${plan.max_vehicles} Fahrzeuge`,
                            `${plan.storage_gb} GB Speicher`,
                          ].map((f) => (
                            <li key={f} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                              {f}
                            </li>
                          ))}
                        </ul>

                        {isEnterprise && (
                          <Button size="sm" variant="outline" className="w-full mt-3 text-xs" disabled>
                            Kontakt aufnehmen
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep(1)}
                  className="gap-1.5 text-muted-foreground"
                  disabled={submitting}
                >
                  <ChevronLeft className="h-4 w-4" /> Zurück
                </Button>

                <div className="flex gap-2">
                  {/* Trial only */}
                  <Button
                    variant="outline"
                    onClick={handleTrialOnly}
                    disabled={submitting}
                    className="gap-1.5 text-sm"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Testphase starten
                  </Button>

                  {/* Paid checkout */}
                  <Button
                    onClick={() => selectedPlan && handleSubmit(selectedPlan, yearly ? 'yearly' : 'monthly')}
                    disabled={!selectedPlan || submitting}
                    className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-sm px-5"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    Weiter zur Zahlung
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Terms */}
      <p className="mt-4 text-xs text-slate-500 text-center max-w-sm">
        Mit der Registrierung stimmen Sie unseren{' '}
        <span className="underline cursor-pointer hover:text-slate-300 text-slate-400">Nutzungsbedingungen</span>{' '}
        und der{' '}
        <span className="underline cursor-pointer hover:text-slate-300 text-slate-400">Datenschutzerklärung</span>{' '}
        zu.
      </p>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-6 px-6 border-t border-white/5 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-600">© {new Date().getFullYear()} KFZPlans. Alle Rechte vorbehalten.</p>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <a href="#" className="hover:text-slate-400 transition-colors">Impressum</a>
            <a href="#" className="hover:text-slate-400 transition-colors">Datenschutz</a>
            <a href="#" className="hover:text-slate-400 transition-colors">AGB</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
