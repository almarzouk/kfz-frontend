import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Schützt alle /admin/* Routen — nur super-admin darf rein.
 * Alle anderen werden auf /dashboard umgeleitet.
 */
export function SuperAdminGuard() {
  const { user, isLoading } = useAuthStore();

  if (isLoading) return null;

  if (!user?.roles?.includes('super-admin')) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
