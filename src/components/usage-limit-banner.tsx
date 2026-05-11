import { AlertTriangle, ArrowUpCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useTenantPlan } from '@/hooks/useTenantPlan';
import { useNavigate } from 'react-router-dom';
import type { PlanUsage } from '@/types';
import { cn } from '@/lib/utils';

interface UsageLimitBannerProps {
  /** The resource key, e.g. 'users', 'customers', 'vehicles' */
  resource: keyof PlanUsage;
  /** Show when usage is >= this percentage of limit (default 80) */
  warnAt?: number;
  className?: string;
}

const RESOURCE_LABELS: Record<keyof PlanUsage, string> = {
  users: 'Benutzer',
  customers: 'Kunden',
  vehicles: 'Fahrzeuge',
  storage_gb: 'Speicher',
};

/**
 * Shows a warning banner when a resource is close to or at the plan limit.
 *
 * Usage:
 * <UsageLimitBanner resource="users" />
 */
export function UsageLimitBanner({ resource, warnAt = 80, className }: UsageLimitBannerProps) {
  const { usage, isAtLimit } = useTenantPlan();
  const navigate = useNavigate();

  if (!usage) return null;

  const item = usage[resource];
  if (!item || item.max === -1) return null; // unlimited, no banner

  const percent = item.max > 0 ? Math.round((item.current / item.max) * 100) : 0;
  const atLimit = isAtLimit(resource);
  const nearLimit = percent >= warnAt;

  if (!nearLimit && !atLimit) return null;

  const label = RESOURCE_LABELS[resource];

  return (
    <Alert
      variant={atLimit ? 'destructive' : 'default'}
      className={cn('border-yellow-400 bg-yellow-50 text-yellow-800', atLimit && 'border-red-400 bg-red-50 text-red-800', className)}
    >
      <AlertTriangle className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between gap-4">
        <span>
          {atLimit
            ? `Sie haben das Limit für ${label} erreicht (${item.current}/${item.max}). Bitte upgraden Sie, um mehr zu nutzen.`
            : `Sie nutzen ${item.current} von ${item.max} ${label} (${percent}%).`}
        </span>
        <Button
          size="sm"
          variant={atLimit ? 'destructive' : 'outline'}
          className="shrink-0 gap-1"
          onClick={() => navigate('/billing/upgrade')}
        >
          <ArrowUpCircle className="w-3 h-3" />
          Upgrade
        </Button>
      </AlertDescription>
    </Alert>
  );
}
