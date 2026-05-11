import type { ReactNode } from 'react';
import { Lock, ArrowUpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useTenantPlan } from '@/hooks/useTenantPlan';
import { useNavigate } from 'react-router-dom';

interface PlanGateProps {
  /** The feature key to check, e.g. 'employee_management' */
  feature: string;
  /** Content to show when the feature is available */
  children: ReactNode;
  /** Optional custom locked message */
  message?: string;
}

/**
 * Wraps any page/section that requires a specific plan feature.
 * Shows an upgrade prompt if the current plan doesn't include the feature.
 *
 * Usage:
 * <PlanGate feature="employee_management">
 *   <EmployeesPage />
 * </PlanGate>
 */
export function PlanGate({ feature, children, message }: PlanGateProps) {
  const { hasFeature, plan, loading } = useTenantPlan();
  const navigate = useNavigate();

  if (loading) return null;

  if (hasFeature(feature)) {
    return <>{children}</>;
  }

  return (
    <div className="flex items-center justify-center min-h-[60vh] p-8">
      <Card className="max-w-md w-full text-center shadow-lg border-2 border-muted">
        <CardContent className="pt-10 pb-8 flex flex-col items-center gap-4">
          <div className="p-4 bg-muted rounded-full">
            <Lock className="w-10 h-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold">Feature not available</h2>
          <p className="text-muted-foreground text-sm">
            {message ?? `This feature is not included in your current plan (${plan?.label ?? 'Basic'}).`}
          </p>
          <Button
            onClick={() => navigate('/billing/upgrade')}
            className="mt-2 gap-2"
          >
            <ArrowUpCircle className="w-4 h-4" />
            Upgrade Plan
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
