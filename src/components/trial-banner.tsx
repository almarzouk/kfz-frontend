import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useTenantPlan } from '@/hooks/useTenantPlan';
import { useNavigate } from 'react-router-dom';

/**
 * Shown in the app header/layout when tenant is on a trial.
 */
export function TrialBanner() {
  const { isOnTrial, trialDaysLeft, subscription } = useTenantPlan();
  const navigate = useNavigate();

  if (!isOnTrial || !subscription) return null;

  const isExpired = trialDaysLeft === 0;

  return (
    <Alert
      variant={isExpired ? 'destructive' : 'default'}
      className="rounded-none border-x-0 border-t-0 py-2"
    >
      <AlertCircle className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between gap-4">
        <span>
          {isExpired
            ? 'Ihre Testphase ist abgelaufen. Bitte wechseln Sie auf einen Tarif, um alle Funktionen weiter zu nutzen.'
            : `Ihre kostenlose Testphase endet in ${trialDaysLeft} ${trialDaysLeft === 1 ? 'Tag' : 'Tagen'}.`}
        </span>
        <Button size="sm" onClick={() => navigate('/billing/upgrade')} className="shrink-0">
          Tarif auswählen
        </Button>
      </AlertDescription>
    </Alert>
  );
}
