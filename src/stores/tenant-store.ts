import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Tenant, TenantSubscription, SaasPlan, PlanUsage } from '@/types';
import api from '@/lib/api';

export interface PlatformInvoice {
  id: number;
  invoice_number: string;
  period_month: string;
  amount_gross: string;
  status: 'draft' | 'issued' | 'paid' | 'overdue';
  issued_at: string | null;
  due_date: string | null;
  paid_at: string | null;
}

interface TenantState {
  tenant: Tenant | null;
  subscription: TenantSubscription | null;
  plan: SaasPlan | null;
  usage: PlanUsage | null;
  platformInvoices: PlatformInvoice[];
  loading: boolean;

  fetchSubscription: () => Promise<void>;
  fetchUsage: () => Promise<void>;
  hasFeature: (feature: string) => boolean;
  isAtLimit: (resource: keyof PlanUsage) => boolean;
  getLimit: (resource: keyof PlanUsage) => number;
  clear: () => void;
}

export const useTenantStore = create<TenantState>()(
  persist(
    (set, get) => ({
      tenant: null,
      subscription: null,
      plan: null,
      usage: null,
      platformInvoices: [],
      loading: false,

      fetchSubscription: async () => {
        set({ loading: true });
        try {
          const res = await api.get('/saas/subscription');
          set({
            tenant: res.data.tenant,
            subscription: res.data.subscription,
            plan: res.data.plan,
            platformInvoices: res.data.invoices ?? [],
          });
        } finally {
          set({ loading: false });
        }
      },

      fetchUsage: async () => {
        try {
          const res = await api.get('/saas/usage');
          set({ usage: res.data.usage });
        } catch {
          // non-critical
        }
      },

      hasFeature: (feature: string) => {
        const plan = get().plan;
        if (!plan) return false;
        return plan.features.includes(feature);
      },

      isAtLimit: (resource: keyof PlanUsage) => {
        const usage = get().usage;
        if (!usage) return false;
        const item = usage[resource];
        if (item.max === -1) return false; // unlimited
        return item.current >= item.max;
      },

      getLimit: (resource: keyof PlanUsage) => {
        return get().plan?.[resource as keyof SaasPlan] as number ?? -1;
      },

      clear: () => set({ tenant: null, subscription: null, plan: null, usage: null, platformInvoices: [] }),
    }),
    {
      name: 'tenant-storage',
      partialize: (s) => ({ tenant: s.tenant, subscription: s.subscription, plan: s.plan }),
    }
  )
);
