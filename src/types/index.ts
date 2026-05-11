export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  is_active: boolean;
  tenant_id?: number | null;
  tenant_status?: 'active' | 'trial' | 'suspended' | 'cancelled' | null;
  is_tenant_read_only?: boolean;
  last_login_at: string | null;
  roles: string[];
  permissions: string[];
}

export interface Customer {
  id: number;
  customer_number: string;
  type: 'privat' | 'gewerblich';
  salutation: 'herr' | 'frau' | 'firma' | 'divers';
  first_name: string;
  last_name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  street: string | null;
  house_number: string | null;
  zip_code: string | null;
  city: string | null;
  country: string;
  tax_id: string | null;
  notes: string | null;
  vehicles_count?: number;
  orders_count?: number;
  created_at: string;
}

export interface Vehicle {
  id: number;
  customer_id: number;
  customer?: Customer;
  license_plate: string;
  vin: string | null;
  brand: string;
  model: string;
  year: number | null;
  color: string | null;
  engine_type: 'benzin' | 'diesel' | 'elektro' | 'hybrid' | 'gas';
  engine_displacement: number | null;
  power_hp: number | null;
  power_kw: number | null;
  first_registration: string | null;
  tuev_date: string | null;
  au_date: string | null;
  mileage: number | null;
  notes: string | null;
  orders_count?: number;
  created_at: string;
}

export type OrderStatus = 'neu' | 'angenommen' | 'diagnose' | 'in_bearbeitung' | 'wartend_auf_teile' | 'qualitaetskontrolle' | 'fertig' | 'abholbereit' | 'abgeholt' | 'storniert';
export type OrderType = 'inspektion' | 'reparatur' | 'tuev_hu_au' | 'reifenwechsel' | 'lackierung' | 'unfall' | 'sonstiges';
export type Priority = 'niedrig' | 'normal' | 'hoch' | 'dringend';

export interface Order {
  id: number;
  order_number: string;
  customer_id: number;
  customer?: Customer;
  vehicle_id: number;
  vehicle?: Vehicle;
  assigned_to: number | null;
  assigned_mechanic?: User;
  type: OrderType;
  status: OrderStatus;
  priority: Priority;
  title: string;
  description: string | null;
  internal_notes: string | null;
  estimated_hours: number | null;
  estimated_completion_date: string | null;
  sla_due_at?: string | null;
  waiting_parts_since?: string | null;
  is_sla_overdue?: boolean;
  actual_completion_date: string | null;
  total_labor: number;
  total_parts: number;
  total_net: number;
  total_gross: number;
  total_amount: number | null;
  created_at: string;
}

export type OrderImageType = 'vorher' | 'nachher' | 'dokument' | 'bericht' | 'sonstiges';

export interface OrderImage {
  id: number;
  order_id: number;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size: number;
  type: OrderImageType;
  description: string | null;
  url: string;
  is_image: boolean;
  uploaded_by: number | null;
  created_at: string;
}

export type AppointmentType = 'inspektion' | 'reparatur' | 'tuev' | 'beratung' | 'reifenwechsel' | 'sonstiges';
export type AppointmentStatus = 'geplant' | 'bestaetigt' | 'erschienen' | 'nicht_erschienen' | 'storniert';

export interface Appointment {
  id: number;
  customer_id: number;
  customer?: Customer;
  vehicle_id: number | null;
  vehicle?: Vehicle;
  user_id: number | null;
  type: AppointmentType;
  status: AppointmentStatus;
  title: string;
  description: string | null;
  start_datetime: string;
  end_datetime: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
  links: {
    first: string;
    last: string;
    prev: string | null;
    next: string | null;
  };
}

export interface DashboardStats {
  offene_auftraege: number;
  heutige_termine: number;
  kunden_gesamt: number;
  umsatz_monat: number;
  ueberfaellige_rechnungen: number;
  niedrige_lagerbestaende: number;
  neue_auftraege_heute: number;
  auftraege_in_bearbeitung: number;
}

// ─── Ersatzteile ──────────────────────────────────────────────
export interface PartCategory {
  id: number;
  name: string;
  parent_id: number | null;
}

export interface Supplier {
  id: number;
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  street: string | null;
  zip_code: string | null;
  city: string | null;
  country: string | null;
  website: string | null;
  payment_terms: string | null;
  notes: string | null;
  parts_count?: number;
  created_at: string;
  updated_at: string;
}

export type PartUnit = 'stueck' | 'liter' | 'meter' | 'kg' | 'satz';

export interface Part {
  id: number;
  article_number: string;
  oem_number: string | null;
  name: string;
  description: string | null;
  category_id: number | null;
  category?: PartCategory;
  manufacturer: string | null;
  supplier_id: number | null;
  supplier?: Supplier;
  purchase_price: number;
  selling_price: number;
  stock_quantity: number;
  min_stock_quantity: number;
  reorder_point: number;
  auto_reorder: boolean;
  notes: string | null;
  location: string | null;
  unit: PartUnit;
  is_active: boolean;
  created_at: string;
}

// ─── Kostenvoranschläge ─────────────────────────────────────────
export type QuotationStatus = 'entwurf' | 'gesendet' | 'akzeptiert' | 'abgelehnt' | 'in_auftrag';

export interface QuotationLaborItem {
  id: number;
  description: string;
  hours: number;
  hourly_rate: number;
  total: number;
  sort_order: number;
}

export interface QuotationPartItem {
  id: number;
  part_id: number | null;
  part?: Part;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  total: number;
  sort_order: number;
}

export interface Quotation {
  id: number;
  quotation_number: string;
  customer_id: number;
  customer?: Customer;
  vehicle_id: number | null;
  vehicle?: Vehicle;
  status: QuotationStatus;
  title: string;
  description: string | null;
  valid_until: string | null;
  total_labor_cost: number;
  total_parts_cost: number;
  total_net: number;
  total_tax: number;
  total_gross: number;
  labor_items?: QuotationLaborItem[];
  part_items?: QuotationPartItem[];
  converted_order?: { id: number; order_number: string; status: string } | null;
  converted_order_id?: number | null;
  created_at: string;
}

// ─── Rechnungen ─────────────────────────────────────────────────
export type InvoiceStatus = 'entwurf' | 'versendet' | 'bezahlt' | 'ueberfaellig' | 'storniert' | 'teilbezahlt';
export type InvoiceType = 'abschlussrechnung' | 'teilrechnung' | 'gutschrift' | 'storno';
export type PaymentMethod = 'bar' | 'ec_karte' | 'kreditkarte' | 'ueberweisung' | 'paypal' | 'sonstiges';

export interface InvoiceItem {
  id: number;
  type: 'labor' | 'part' | 'other';
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  tax_rate: number;
  discount_percent: number;
  total_net: number;
  total_gross: number;
  sort_order: number;
}

export interface Payment {
  id: number;
  invoice_id: number;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  reference: string | null;
  notes: string | null;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  order_id: number | null;
  order?: Order;
  customer_id: number;
  customer?: Customer;
  type: InvoiceType;
  status: InvoiceStatus;
  invoice_date: string;
  due_date: string;
  total_net: number;
  total_tax: number;
  total_gross: number;
  total_discount: number;
  total_paid: number;
  payment_terms: string | null;
  notes: string | null;
  items?: InvoiceItem[];
  payments?: Payment[];
  created_at: string;
}

export type SubscriptionType = 'waschen' | 'reifenwechsel' | 'kombi';
export type SubscriptionInterval = 'monthly' | 'quarterly' | 'annual';
export type SubscriptionStatus = 'active' | 'paused' | 'cancelled' | 'expired';

export interface SubscriptionPlan {
  id: number;
  name: string;
  type: SubscriptionType;
  interval: SubscriptionInterval;
  price: number;
  description: string | null;
  features: string[] | null;
  max_uses_per_interval: number;
  is_active: boolean;
  includes_tire_storage: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionUsage {
  id: number;
  subscription_id: number;
  used_at: string;
  service_type: string | null;
  notes: string | null;
  recorded_by: number | null;
  recorder?: { id: number; name: string };
  created_at: string;
}

export interface Subscription {
  id: number;
  subscription_number: string;
  customer_id: number;
  customer?: Customer;
  vehicle_id: number | null;
  vehicle?: Vehicle;
  plan_id: number;
  plan?: SubscriptionPlan;
  status: SubscriptionStatus;
  start_date: string;
  end_date: string | null;
  next_billing_date: string | null;
  price_override: number | null;
  uses_this_interval: number;
  notes: string | null;
  stores_tires: boolean;
  usages?: SubscriptionUsage[];
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: number;
  type: 'low_stock' | 'order_status' | 'sla_overdue' | 'appointment' | 'invoice' | 'reminder' | 'user' | 'general' | 'platform_message' | 'platform_announcement';
  title: string;
  message: string | null;
  data: Record<string, unknown> | null;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

// ─── SaaS Multi-Tenancy ──────────────────────────────────────────

export interface SaasPlan {
  id: number;
  name: 'basic' | 'middle' | 'premium';
  label: string;
  slug: string;
  price_monthly: number;
  price_yearly: number;
  max_users: number;       // -1 = unlimited
  max_customers: number;
  max_vehicles: number;
  max_orders_per_month: number;
  storage_gb: number;
  features: string[];
  is_active: boolean;
  sort_order: number;
}

export interface Tenant {
  id: number;
  name: string;
  slug: string;
  email: string;
  phone: string | null;
  logo: string | null;
  status: 'trial' | 'active' | 'suspended' | 'cancelled';
  trial_ends_at: string | null;
  timezone: string;
  locale: string;
  created_at: string;
}

export interface TenantSubscription {
  id: number;
  tenant_id: number;
  saas_plan_id: number;
  saas_plan?: SaasPlan;
  status: 'trial' | 'active' | 'past_due' | 'cancelled';
  billing_cycle: 'monthly' | 'yearly';
  price?: number | string;
  starts_at: string | null;
  ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  trial_ends_at: string | null;
  cancelled_at: string | null;
  cancel_at_period_end?: boolean;
  cancel_reason?: string | null;
  stripe_subscription_id?: string | null;
}

export interface PlanUsageItem {
  current: number;
  max: number; // -1 = unlimited
}

export interface PlanUsage {
  users: PlanUsageItem;
  customers: PlanUsageItem;
  vehicles: PlanUsageItem;
  storage_gb: PlanUsageItem;
}
