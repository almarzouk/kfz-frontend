import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import {
  Download, Database, Shield, Bell, Wrench, Receipt, Save,
  PlusCircle, RefreshCw, Package, Settings, CheckCircle,
  AlertTriangle, BarChart3, Users, Server, HardDrive, ChevronDown, ChevronUp,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface TenantOption { id: number; name: string; status: string }

interface PlanRow {
  id: number;
  label: string;
  name: string;
  slug: string;
  price_monthly: number;
  price_yearly: number;
  max_users: number;
  max_customers: number;
  max_vehicles: number;
  max_orders_per_month: number;
  storage_gb: number;
  features: string[];
  is_active: boolean;
  sort_order: number;
}

interface InvoiceRow {
  id: number;
  invoice_number: string;
  status: string;
  amount_gross: number;
  amount_net: number;
  due_date: string | null;
  issued_at: string | null;
  tenant?: { name: string };
}

interface PaymentSummary {
  paid_total: number;
  open_total: number;
  overdue_count: number;
  issued_count: number;
}

interface BackupRow {
  file: string;
  size_kb: number;
  last_modified: string;
  download_url: string;
}

interface RoleRow {
  id: number;
  name: string;
  permissions: string[];
  users_count: number;
}

// ─── Feature definitions ─────────────────────────────────────────────────────

const FEATURE_CATEGORIES = [
  { key: 'core',          label: 'Basis-Features' },
  { key: 'management',    label: 'Verwaltung' },
  { key: 'analytics',     label: 'Analytics & Berichte' },
  { key: 'communication', label: 'Kommunikation' },
  { key: 'enterprise',    label: 'Enterprise' },
  { key: 'support',       label: 'Support-Level' },
] as const;

const AVAILABLE_FEATURES: { key: string; label: string; category: string }[] = [
  { key: 'invoices_pdf',           label: 'PDF Rechnungen',          category: 'core' },
  { key: 'appointments',           label: 'Terminverwaltung',        category: 'core' },
  { key: 'dashboard',              label: 'Dashboard',               category: 'core' },
  { key: 'customer_portal',        label: 'Kundenportal',            category: 'core' },
  { key: 'quotations',             label: 'Angebote',                category: 'core' },
  { key: 'employee_management',    label: 'Mitarbeiterverwaltung',   category: 'management' },
  { key: 'inventory_management',   label: 'Lagerverwaltung',         category: 'management' },
  { key: 'time_tracking',          label: 'Zeiterfassung',           category: 'management' },
  { key: 'tire_storage',           label: 'Reifeneinlagerung',       category: 'management' },
  { key: 'purchase_orders',        label: 'Bestellwesen',            category: 'management' },
  { key: 'cashbook',               label: 'Kassenbuch',              category: 'management' },
  { key: 'reports',                label: 'Standardberichte',        category: 'analytics' },
  { key: 'advanced_reports',       label: 'Erw. Berichte',           category: 'analytics' },
  { key: 'data_export',            label: 'Datenexport',             category: 'analytics' },
  { key: 'audit_logs',             label: 'Audit-Protokoll',         category: 'analytics' },
  { key: 'email_invoices',         label: 'E-Mail Rechnungen',       category: 'communication' },
  { key: 'auto_reminders',         label: 'Auto-Erinnerungen',       category: 'communication' },
  { key: 'sms_notifications',      label: 'SMS-Benachrichtigungen',  category: 'communication' },
  { key: 'customer_subscriptions', label: 'Kunden-Abonnements',      category: 'communication' },
  { key: 'multi_branch',           label: 'Multi-Filiale',           category: 'enterprise' },
  { key: 'custom_branding',        label: 'Custom Branding',         category: 'enterprise' },
  { key: 'api_access',             label: 'API-Zugang',              category: 'enterprise' },
  { key: 'white_label',            label: 'White Label',             category: 'enterprise' },
  { key: 'custom_integrations',    label: 'Custom Integrationen',    category: 'enterprise' },
  { key: 'dedicated_support',      label: 'Ded. Support',            category: 'support' },
  { key: 'priority_support',       label: 'Prioritäts-Support',      category: 'support' },
  { key: 'sla_guarantee',          label: 'SLA-Garantie',            category: 'support' },
  { key: 'onboarding',             label: 'Onboarding-Service',      category: 'support' },
  { key: 'training',               label: 'Schulungen',              category: 'support' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const invoiceStatusClass = (s: string) => {
  if (s === 'paid')    return 'bg-green-100 text-green-700 border-green-200';
  if (s === 'overdue') return 'bg-red-100 text-red-700 border-red-200';
  if (s === 'issued')  return 'bg-blue-100 text-blue-700 border-blue-200';
  if (s === 'draft')   return 'bg-gray-100 text-gray-600 border-gray-200';
  return 'bg-gray-100 text-gray-500 border-gray-200';
};

const tenantStatusClass = (s: string) => {
  if (s === 'active')    return 'text-green-600 border-green-200';
  if (s === 'trial')     return 'text-blue-600 border-blue-200';
  if (s === 'suspended') return 'text-red-500 border-red-200';
  return 'text-gray-400 border-gray-200';
};

const defaultPlanForm = {
  name: '',
  label: '',
  slug: '',
  price_monthly: '199',
  price_yearly: '1990',
  max_users: '-1',
  max_customers: '-1',
  max_vehicles: '-1',
  max_orders_per_month: '-1',
  storage_gb: '250',
  features: [] as string[],
};

// ─── Feature Badge Picker ─────────────────────────────────────────────────────

function FeaturePicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (features: string[]) => void;
}) {
  const toggle = (key: string) => {
    onChange(
      selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key],
    );
  };

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
      {FEATURE_CATEGORIES.map((cat) => {
        const catFeatures = AVAILABLE_FEATURES.filter((f) => f.category === cat.key);
        return (
          <div key={cat.key}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              {cat.label}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {catFeatures.map((f) => {
                const active = selected.includes(f.key);
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => toggle(f.key)}
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-all cursor-pointer border select-none ${
                      active
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background text-muted-foreground border-border hover:border-primary/60 hover:text-foreground'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="text-right text-[10px] text-muted-foreground pt-1 border-t">
        {selected.length} von {AVAILABLE_FEATURES.length} Features gewählt
      </p>
    </div>
  );
}

// ─── Plan Feature Display ─────────────────────────────────────────────────────

function PlanFeatureList({ features }: { features: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? features : features.slice(0, 6);
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        {visible.map((f) => {
          const feat = AVAILABLE_FEATURES.find((x) => x.key === f);
          return (
            <span
              key={f}
              className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-medium"
            >
              {feat?.label ?? f}
            </span>
          );
        })}
      </div>
      {features.length > 6 && (
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-foreground"
        >
          {expanded ? (
            <><ChevronUp className="h-3 w-3" /> Weniger anzeigen</>
          ) : (
            <><ChevronDown className="h-3 w-3" /> +{features.length - 6} weitere</>
          )}
        </button>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdminOperationsPage() {
  const [tenants,        setTenants]        = useState<TenantOption[]>([]);
  const [plans,          setPlans]          = useState<PlanRow[]>([]);
  const [invoices,       setInvoices]       = useState<InvoiceRow[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary | null>(null);
  const [mrr,            setMrr]            = useState<number>(0);
  const [backups,        setBackups]        = useState<BackupRow[]>([]);
  const [roles,          setRoles]          = useState<RoleRow[]>([]);
  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [loading,        setLoading]        = useState(true);

  // Plans
  const [planForm,       setPlanForm]       = useState(defaultPlanForm);
  const [showCreatePlan, setShowCreatePlan] = useState(false);

  // Billing
  const [issueTenantId,  setIssueTenantId]  = useState('');
  const [issuePeriod,    setIssuePeriod]    = useState(new Date().toISOString().slice(0, 7));
  const [invoiceFilter,  setInvoiceFilter]  = useState('all');

  // Maintenance
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('Scheduled maintenance in progress.');

  // Role permissions
  const [selectedRole, setSelectedRole] = useState('');
  const [rolePerms,    setRolePerms]    = useState<string[]>([]);

  // Notifications
  const [notifyTenantId, setNotifyTenantId] = useState('all');
  const [notifyRole,     setNotifyRole]     = useState('all');
  const [notifyType,     setNotifyType]     = useState('info');
  const [notifyTitle,    setNotifyTitle]    = useState('');
  const [notifyMessage,  setNotifyMessage]  = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tenantsRes, plansRes, paymentsRes, backupsRes, maintenanceRes, rolesRes, statsRes] =
        await Promise.all([
          api.get('/super-admin/tenants', { params: { per_page: 200 } }),
          api.get('/super-admin/plans'),
          api.get('/super-admin/payments', { params: { per_page: 100 } }),
          api.get('/super-admin/backups'),
          api.get('/super-admin/maintenance'),
          api.get('/super-admin/roles-permissions'),
          api.get('/super-admin/stats'),
        ]);

      setTenants(tenantsRes.data.data ?? []);
      setPlans(plansRes.data.plans ?? []);
      setInvoices(paymentsRes.data.invoices?.data ?? []);
      setPaymentSummary(paymentsRes.data.summary ?? null);
      setMrr(statsRes.data.mrr ?? 0);
      setBackups(backupsRes.data.backups ?? []);
      setMaintenanceEnabled(maintenanceRes.data.enabled ?? false);
      setMaintenanceMessage(maintenanceRes.data.message ?? 'Scheduled maintenance in progress.');

      const roleRows: RoleRow[] = rolesRes.data.roles ?? [];
      setRoles(roleRows);
      setAllPermissions(rolesRes.data.permissions ?? []);

      if (!selectedRole && roleRows.length) {
        setSelectedRole(roleRows[0].name);
        setRolePerms(roleRows[0].permissions);
      }
    } catch {
      toast.error('Fehler beim Laden der Operations-Daten.');
    } finally {
      setLoading(false);
    }
  }, [selectedRole]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const role = roles.find((r) => r.name === selectedRole);
    if (role) setRolePerms(role.permissions);
  }, [selectedRole, roles]);

  // ── Plan actions ──────────────────────────────────────────────────────────

  const createPlan = async () => {
    if (!planForm.name || !planForm.label || !planForm.slug) {
      toast.error('Name, Label und Slug sind erforderlich.');
      return;
    }
    try {
      await api.post('/super-admin/plans', {
        ...planForm,
        price_monthly:        Number(planForm.price_monthly),
        price_yearly:         Number(planForm.price_yearly),
        max_users:            Number(planForm.max_users),
        max_customers:        Number(planForm.max_customers),
        max_vehicles:         Number(planForm.max_vehicles),
        max_orders_per_month: Number(planForm.max_orders_per_month),
        storage_gb:           Number(planForm.storage_gb),
        is_active:            true,
      });
      toast.success('Neuer Plan erstellt.');
      setPlanForm(defaultPlanForm);
      setShowCreatePlan(false);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Plan konnte nicht erstellt werden.');
    }
  };

  const togglePlanActive = async (plan: PlanRow) => {
    try {
      await api.put(`/super-admin/plans/${plan.id}`, { is_active: !plan.is_active });
      toast.success(`Plan "${plan.label}" ${plan.is_active ? 'deaktiviert' : 'aktiviert'}.`);
      load();
    } catch {
      toast.error('Aktion fehlgeschlagen.');
    }
  };

  // ── Billing actions ───────────────────────────────────────────────────────

  const issueInvoice = async () => {
    if (!issueTenantId) { toast.error('Bitte Workshop auswählen.'); return; }
    try {
      await api.post('/super-admin/invoices/issue', {
        tenant_id:    Number(issueTenantId),
        period_month: issuePeriod,
      });
      toast.success('Rechnung ausgestellt.');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Rechnung konnte nicht ausgestellt werden.');
    }
  };

  const markPaid = async (invoiceId: number) => {
    try {
      await api.post(`/super-admin/invoices/${invoiceId}/paid`);
      toast.success('Rechnung als bezahlt markiert.');
      load();
    } catch {
      toast.error('Aktion fehlgeschlagen.');
    }
  };

  const filteredInvoices = useMemo(
    () => invoiceFilter === 'all' ? invoices : invoices.filter((i) => i.status === invoiceFilter),
    [invoices, invoiceFilter],
  );

  // ── Export / Backup actions ───────────────────────────────────────────────

  const exportDataset = async (dataset: string) => {
    try {
      const res = await api.get(`/super-admin/export/${dataset}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a   = document.createElement('a');
      a.href = url; a.download = `${dataset}-export.csv`; a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Export gespeichert.');
    } catch { toast.error('Export fehlgeschlagen.'); }
  };

  const exportDatabase = async () => {
    try {
      const res = await api.post('/super-admin/export/database');
      toast.success('DB-Snapshot erstellt.');
      window.open(res.data.download_url, '_blank');
      load();
    } catch { toast.error('DB Export fehlgeschlagen.'); }
  };

  const createBackup = async () => {
    try {
      await api.post('/super-admin/backups');
      toast.success('Backup erstellt.');
      load();
    } catch { toast.error('Backup fehlgeschlagen.'); }
  };

  // ── System actions ────────────────────────────────────────────────────────

  const saveMaintenance = async () => {
    try {
      await api.put('/super-admin/maintenance', { enabled: maintenanceEnabled, message: maintenanceMessage });
      toast.success('Wartungsmodus gespeichert.');
    } catch { toast.error('Konnte nicht gespeichert werden.'); }
  };

  const togglePerm = (perm: string) => {
    setRolePerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const saveRolePermissions = async () => {
    const role = roles.find((r) => r.name === selectedRole);
    if (!role) return;
    try {
      await api.put(`/super-admin/roles/${role.id}/permissions`, { permissions: rolePerms });
      toast.success('Rollenrechte aktualisiert.');
      load();
    } catch { toast.error('Rollenrechte konnten nicht gespeichert werden.'); }
  };

  // ── Notification action ───────────────────────────────────────────────────

  const sendNotification = async () => {
    if (!notifyTitle || !notifyMessage) { toast.error('Titel und Nachricht sind erforderlich.'); return; }
    try {
      await api.post('/super-admin/notifications/send', {
        tenant_id: notifyTenantId === 'all' ? undefined : Number(notifyTenantId),
        roles:     notifyRole === 'all' ? ['admin', 'werkstattleiter', 'mechaniker'] : [notifyRole],
        title:     notifyTitle,
        message:   notifyMessage,
        type:      notifyType,
      });
      toast.success('Benachrichtigung gesendet.');
      setNotifyTitle('');
      setNotifyMessage('');
    } catch { toast.error('Senden fehlgeschlagen.'); }
  };

  // ─────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground animate-pulse">
        Operations-Daten werden geladen…
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-screen-2xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wrench className="h-6 w-6 text-primary" /> Admin Operations
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Pläne · Abrechnung · Backups · Wartung · Rollen &amp; Benachrichtigungen
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={load}>
          <RefreshCw className="h-4 w-4" /> Aktualisieren
        </Button>
      </div>

      {/* ── Quick Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground">Bezahlt (gesamt)</p>
            <p className="text-2xl font-bold text-green-600">
              {Number(paymentSummary?.paid_total ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 0 })} €
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground">Offen / Fällig</p>
            <p className="text-2xl font-bold text-blue-600">
              {Number(paymentSummary?.open_total ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 0 })} €
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground">Überfällig (Anz.)</p>
            <p className="text-2xl font-bold text-red-600">{paymentSummary?.overdue_count ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground">MRR (aktiv)</p>
            <p className="text-2xl font-bold text-purple-600">
              {Number(mrr).toLocaleString('de-DE', { minimumFractionDigits: 0 })} €
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="plans" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/40 p-1 rounded-lg">
          <TabsTrigger value="plans" className="gap-1.5">
            <Package className="h-3.5 w-3.5" /> SaaS Pläne
          </TabsTrigger>
          <TabsTrigger value="billing" className="gap-1.5">
            <Receipt className="h-3.5 w-3.5" /> Abrechnung
          </TabsTrigger>
          <TabsTrigger value="export" className="gap-1.5">
            <Database className="h-3.5 w-3.5" /> Export &amp; Backup
          </TabsTrigger>
          <TabsTrigger value="system" className="gap-1.5">
            <Settings className="h-3.5 w-3.5" /> System
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-1.5">
            <Bell className="h-3.5 w-3.5" /> Benachrichtigungen
          </TabsTrigger>
        </TabsList>

        {/* ══════════════ TAB: SaaS Plans ══════════════ */}
        <TabsContent value="plans" className="space-y-4 mt-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-lg">SaaS Pläne</h2>
              <p className="text-xs text-muted-foreground">{plans.length} Pläne konfiguriert</p>
            </div>
            <Button
              onClick={() => { setShowCreatePlan((p) => !p); setPlanForm(defaultPlanForm); }}
              variant={showCreatePlan ? 'secondary' : 'default'}
              className="gap-1.5"
            >
              <PlusCircle className="h-4 w-4" />
              {showCreatePlan ? 'Formular schließen' : 'Neuen Plan erstellen'}
            </Button>
          </div>

          {/* Existing plans grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <Card key={plan.id} className={`flex flex-col ${!plan.is_active ? 'opacity-55 border-dashed' : ''}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{plan.label}</CardTitle>
                      <code className="text-[10px] text-muted-foreground bg-muted px-1 rounded">{plan.slug}</code>
                    </div>
                    <Badge
                      variant="outline"
                      className={plan.is_active ? 'text-green-600 border-green-300 shrink-0' : 'text-gray-400 shrink-0'}
                    >
                      {plan.is_active ? 'Aktiv' : 'Inaktiv'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col flex-1 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-muted/50 px-3 py-2">
                      <p className="text-[10px] text-muted-foreground">Monatlich</p>
                      <p className="font-bold text-sm">{Number(plan.price_monthly).toFixed(2)} €</p>
                    </div>
                    <div className="rounded-lg bg-muted/50 px-3 py-2">
                      <p className="text-[10px] text-muted-foreground">Jährlich</p>
                      <p className="font-bold text-sm">{Number(plan.price_yearly).toFixed(2)} €</p>
                    </div>
                  </div>
                  <div className="text-xs space-y-1 text-muted-foreground">
                    {[
                      { label: 'Nutzer',      val: plan.max_users },
                      { label: 'Kunden',      val: plan.max_customers },
                      { label: 'Fahrzeuge',   val: plan.max_vehicles },
                      { label: 'Aufträge/Mo', val: plan.max_orders_per_month },
                      { label: 'Speicher',    val: `${plan.storage_gb} GB` },
                    ].map((row) => (
                      <div key={row.label} className="flex justify-between">
                        <span>{row.label}</span>
                        <span className="font-medium text-foreground">
                          {row.val === -1 ? '∞' : row.val}
                        </span>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex-1">
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                      Features ({(plan.features ?? []).length})
                    </p>
                    <PlanFeatureList features={plan.features ?? []} />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full mt-auto"
                    onClick={() => togglePlanActive(plan)}
                  >
                    {plan.is_active ? 'Deaktivieren' : 'Aktivieren'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Create New Plan Form */}
          {showCreatePlan && (
            <Card className="border-primary/40 bg-primary/5 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <PlusCircle className="h-4 w-4 text-primary" /> Neuen SaaS-Plan erstellen
                </CardTitle>
                <CardDescription>
                  Plan wird sofort aktiv. Mit -1 als Limit = unbegrenzt.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Allgemein</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <Label>Interner Name *</Label>
                      <Input className="mt-1" value={planForm.name}
                        onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                        placeholder="enterprise_custom" />
                    </div>
                    <div>
                      <Label>Anzeigename *</Label>
                      <Input className="mt-1" value={planForm.label}
                        onChange={(e) => setPlanForm({ ...planForm, label: e.target.value })}
                        placeholder="Enterprise Custom" />
                    </div>
                    <div>
                      <Label>Slug *</Label>
                      <Input className="mt-1" value={planForm.slug}
                        onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
                        placeholder="enterprise-custom" />
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Preise &amp; Limits</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    <div>
                      <Label>Monat (€)</Label>
                      <Input className="mt-1" type="number" value={planForm.price_monthly}
                        onChange={(e) => setPlanForm({ ...planForm, price_monthly: e.target.value })} />
                    </div>
                    <div>
                      <Label>Jahr (€)</Label>
                      <Input className="mt-1" type="number" value={planForm.price_yearly}
                        onChange={(e) => setPlanForm({ ...planForm, price_yearly: e.target.value })} />
                    </div>
                    <div>
                      <Label>Max. Nutzer</Label>
                      <Input className="mt-1" type="number" value={planForm.max_users}
                        onChange={(e) => setPlanForm({ ...planForm, max_users: e.target.value })}
                        placeholder="-1 = ∞" />
                    </div>
                    <div>
                      <Label>Max. Kunden</Label>
                      <Input className="mt-1" type="number" value={planForm.max_customers}
                        onChange={(e) => setPlanForm({ ...planForm, max_customers: e.target.value })}
                        placeholder="-1 = ∞" />
                    </div>
                    <div>
                      <Label>Speicher (GB)</Label>
                      <Input className="mt-1" type="number" value={planForm.storage_gb}
                        onChange={(e) => setPlanForm({ ...planForm, storage_gb: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Features auswählen
                  </p>
                  <FeaturePicker
                    selected={planForm.features}
                    onChange={(features) => setPlanForm({ ...planForm, features })}
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <Button onClick={createPlan} className="gap-1.5">
                    <PlusCircle className="h-4 w-4" /> Plan erstellen
                  </Button>
                  <Button variant="ghost" onClick={() => { setShowCreatePlan(false); setPlanForm(defaultPlanForm); }}>
                    Abbrechen
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ══════════════ TAB: Billing ══════════════ */}
        <TabsContent value="billing" className="space-y-4 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Receipt className="h-4 w-4" /> Rechnung ausstellen
                </CardTitle>
                <CardDescription>Manuelle Plattform-Rechnung für einen Workshop</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Workshop auswählen</Label>
                  <Select value={issueTenantId} onValueChange={setIssueTenantId}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Workshop wählen" /></SelectTrigger>
                    <SelectContent>
                      {tenants.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name}
                          <span className={`ml-2 text-xs ${t.status === 'active' ? 'text-green-600' : 'text-muted-foreground'}`}>
                            ({t.status})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Periode (YYYY-MM)</Label>
                  <Input className="mt-1" value={issuePeriod} onChange={(e) => setIssuePeriod(e.target.value)} placeholder="2026-04" />
                </div>
                <Button onClick={issueInvoice} className="w-full">Rechnung ausstellen</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" /> Workshop-Status
                </CardTitle>
                <CardDescription>Überblick über alle Tenants und ihren Status</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1.5 max-h-64 overflow-auto">
                  {tenants.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                      <span className="font-medium">{t.name}</span>
                      <Badge variant="outline" className={tenantStatusClass(t.status)}>{t.status}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Rechnungsübersicht</CardTitle>
                <CardDescription>{filteredInvoices.length} Rechnungen</CardDescription>
              </div>
              <Select value={invoiceFilter} onValueChange={setInvoiceFilter}>
                <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle</SelectItem>
                  <SelectItem value="draft">Entwurf</SelectItem>
                  <SelectItem value="issued">Ausgestellt</SelectItem>
                  <SelectItem value="paid">Bezahlt</SelectItem>
                  <SelectItem value="overdue">Überfällig</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-96 overflow-auto">
                {filteredInvoices.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-10">Keine Rechnungen gefunden</p>
                )}
                {filteredInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm hover:bg-muted/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{inv.invoice_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {inv.tenant?.name ?? '—'} · Fällig: {inv.due_date ?? '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-bold">{Number(inv.amount_gross).toFixed(2)} €</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${invoiceStatusClass(inv.status)}`}>
                        {inv.status}
                      </span>
                      {inv.status !== 'paid' && (
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={() => markPaid(inv.id)}>
                          Bezahlt
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════ TAB: Export & Backup ══════════════ */}
        <TabsContent value="export" className="space-y-4 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Download className="h-4 w-4" /> CSV Daten-Export
                </CardTitle>
                <CardDescription>Exportiere Plattformdaten als CSV-Dateien</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { key: 'tenants',           label: 'Workshops / Tenants',   icon: '🏢' },
                  { key: 'users',             label: 'Alle Benutzer',         icon: '👥' },
                  { key: 'subscriptions',     label: 'Abonnements',           icon: '📋' },
                  { key: 'plans',             label: 'SaaS Pläne',            icon: '💎' },
                  { key: 'platform_invoices', label: 'Plattform-Rechnungen',  icon: '🧾' },
                ].map((ds) => (
                  <div key={ds.key} className="flex items-center justify-between rounded-lg border px-4 py-2.5">
                    <div className="flex items-center gap-2.5 text-sm">
                      <span className="text-lg">{ds.icon}</span>
                      <span className="font-medium">{ds.label}</span>
                    </div>
                    <Button size="sm" variant="outline" className="gap-1.5 h-7 text-xs" onClick={() => exportDataset(ds.key)}>
                      <Download className="h-3 w-3" /> CSV
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <HardDrive className="h-4 w-4" /> Datenbank &amp; Backups
                </CardTitle>
                <CardDescription>JSON-Snapshots und vollständige Systembackups</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Button onClick={exportDatabase} variant="outline" className="h-16 flex-col gap-1 text-xs">
                    <Database className="h-5 w-5" />
                    DB Export (JSON)
                  </Button>
                  <Button onClick={createBackup} className="h-16 flex-col gap-1 text-xs">
                    <HardDrive className="h-5 w-5" />
                    Backup erstellen
                  </Button>
                </div>
                <Separator />
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Vorhandene Backups ({backups.length})
                </p>
                <div className="space-y-1.5 max-h-52 overflow-auto">
                  {backups.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-6">Keine Backups vorhanden</p>
                  )}
                  {backups.map((b) => (
                    <div key={b.file} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs bg-muted/20">
                      <div className="min-w-0">
                        <p className="font-mono truncate">{b.file}</p>
                        <p className="text-muted-foreground">{b.size_kb} KB · {b.last_modified}</p>
                      </div>
                      <a href={b.download_url} target="_blank" rel="noreferrer"
                        className="shrink-0 text-primary underline underline-offset-2 ml-3">
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ══════════════ TAB: System ══════════════ */}
        <TabsContent value="system" className="space-y-4 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Wrench className="h-4 w-4" /> Wartungsmodus
                </CardTitle>
                <CardDescription>Plattform-weiter Wartungsmodus für alle Tenants</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <p className="font-semibold text-sm">Wartungsmodus</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {maintenanceEnabled
                        ? 'Aktiv — alle Nutzer sehen den Wartungshinweis'
                        : 'Inaktiv — normaler Plattformbetrieb'}
                    </p>
                  </div>
                  <Switch checked={maintenanceEnabled} onCheckedChange={setMaintenanceEnabled} />
                </div>
                {maintenanceEnabled && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-amber-700">
                      Wartungsmodus ist <strong>aktiv</strong>. Alle Benutzer sehen den Wartungshinweis.
                    </p>
                  </div>
                )}
                <div>
                  <Label>Wartungsnachricht</Label>
                  <Textarea
                    className="mt-1 min-h-[80px]"
                    value={maintenanceMessage}
                    onChange={(e) => setMaintenanceMessage(e.target.value)}
                    placeholder="Nachricht für den Wartungshinweis…"
                  />
                </div>
                <Button onClick={saveMaintenance} className="gap-1.5">
                  <Save className="h-4 w-4" /> Einstellungen speichern
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Shield className="h-4 w-4" /> Rollenrechte
                </CardTitle>
                <CardDescription>Berechtigungen pro Rolle konfigurieren</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Rolle auswählen</Label>
                  <Select value={selectedRole} onValueChange={setSelectedRole}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Rolle wählen" /></SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={r.name}>
                          {r.name}
                          <span className="text-muted-foreground ml-2">({r.users_count} Nutzer)</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selectedRole && (
                  <>
                    <div className="rounded-lg border p-3 max-h-64 overflow-auto space-y-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Verfügbare Berechtigungen ({allPermissions.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {allPermissions.map((perm) => {
                          const active = rolePerms.includes(perm);
                          return (
                            <button
                              key={perm}
                              type="button"
                              onClick={() => togglePerm(perm)}
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-all cursor-pointer border select-none ${
                                active
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'bg-background text-muted-foreground border-border hover:border-primary/60'
                              }`}
                            >
                              {perm}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        {rolePerms.length} / {allPermissions.length} aktiv
                      </p>
                      <Button size="sm" onClick={saveRolePermissions} className="gap-1.5">
                        <Save className="h-4 w-4" /> Speichern
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Server className="h-4 w-4" /> Plattform-Übersicht
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                {[
                  { label: 'Aktive Tenants',    val: tenants.filter((t) => t.status === 'active').length,    cls: 'text-green-600' },
                  { label: 'Trial',             val: tenants.filter((t) => t.status === 'trial').length,     cls: 'text-blue-600' },
                  { label: 'Suspendiert',       val: tenants.filter((t) => t.status === 'suspended').length, cls: 'text-red-500' },
                  { label: 'SaaS Pläne',        val: plans.length,                                           cls: 'text-primary' },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border p-4 text-center">
                    <p className={`text-2xl font-bold ${s.cls}`}>{s.val}</p>
                    <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════ TAB: Notifications ══════════════ */}
        <TabsContent value="notifications" className="space-y-4 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Bell className="h-4 w-4" /> Plattformnachricht senden
                </CardTitle>
                <CardDescription>Benachrichtigungen an Workshop-Benutzer senden</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Ziel-Workshop</Label>
                    <Select value={notifyTenantId} onValueChange={setNotifyTenantId}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Alle" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Alle Workshops</SelectItem>
                        {tenants.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Ziel-Rolle</Label>
                    <Select value={notifyRole} onValueChange={setNotifyRole}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Alle Rollen</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="werkstattleiter">Werkstattleiter</SelectItem>
                        <SelectItem value="mechaniker">Mechaniker</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Nachrichtentyp</Label>
                  <Select value={notifyType} onValueChange={setNotifyType}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">ℹ Info</SelectItem>
                      <SelectItem value="warning">⚠️ Warnung</SelectItem>
                      <SelectItem value="success">✅ Erfolg</SelectItem>
                      <SelectItem value="error">❌ Dringend</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Titel *</Label>
                  <Input className="mt-1" value={notifyTitle}
                    onChange={(e) => setNotifyTitle(e.target.value)}
                    placeholder="z.B. Geplante Wartung" />
                </div>
                <div>
                  <Label>Nachricht *</Label>
                  <Textarea className="mt-1 min-h-[100px]" value={notifyMessage}
                    onChange={(e) => setNotifyMessage(e.target.value)}
                    placeholder="Nachrichtentext eingeben…" />
                </div>
                <Button onClick={sendNotification} className="w-full gap-1.5">
                  <Bell className="h-4 w-4" /> Benachrichtigung senden
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4" /> Empfänger-Übersicht
                </CardTitle>
                <CardDescription>
                  {notifyTenantId === 'all'
                    ? `Alle ${tenants.length} Workshops werden benachrichtigt`
                    : '1 Workshop ausgewählt'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1.5 max-h-80 overflow-auto">
                  {tenants.map((t) => {
                    const isTarget = notifyTenantId === 'all' || notifyTenantId === String(t.id);
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                          isTarget ? 'bg-primary/5 border-primary/20' : 'opacity-40'
                        }`}
                      >
                        <span className="font-medium">{t.name}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={tenantStatusClass(t.status)}>
                            {t.status}
                          </Badge>
                          {isTarget && <CheckCircle className="h-4 w-4 text-green-500" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
