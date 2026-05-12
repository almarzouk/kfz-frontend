import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth-store';

interface SectionGuardProps {
  section: string;
}

const BYPASS_ROLES = ['owner', 'admin', 'super-admin'];

export function SectionGuard({ section }: SectionGuardProps) {
  const { user, isLoading } = useAuthStore();

  if (isLoading) return null;

  // Owners and admins always have full access
  if (user?.roles?.some((r) => BYPASS_ROLES.includes(r))) {
    return <Outlet />;
  }

  // Dashboard is accessible to all authenticated users
  if (section === 'dashboard') {
    return <Outlet />;
  }

  // Check if the user has any permission for this section (e.g. "kunden.lesen")
  const hasAccess = user?.permissions?.some((p) => p.startsWith(`${section}.`));

  if (!hasAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
