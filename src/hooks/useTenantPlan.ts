import { useTenantStore } from '@/stores/tenant-store';

/**
 * Returns plan status and feature/limit helpers for the current tenant.
 */
export function useTenantPlan() {
  const {
    tenant,
    subscription,
    plan,
    usage,
    loading,
    hasFeature,
    isAtLimit,
    fetchUsage,
  } = useTenantStore();

  const isOnTrial = subscription?.status === 'trial';
  const isActive = subscription?.status === 'active' || isOnTrial;
  const trialDaysLeft = tenant?.trial_ends_at
    ? Math.max(0, Math.ceil((new Date(tenant.trial_ends_at).getTime() - Date.now()) / 86_400_000))
    : 0;

  return {
    tenant,
    subscription,
    plan,
    usage,
    loading,
    isOnTrial,
    isActive,
    trialDaysLeft,
    hasFeature,
    isAtLimit,
    fetchUsage,
  };
}
