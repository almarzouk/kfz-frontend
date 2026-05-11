import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from './app-sidebar';
import { Toaster } from '@/components/ui/sonner';
import { NotificationBell } from './notification-bell';
import { ChevronDown, Eye, X, Sun, Moon, AlertTriangle } from 'lucide-react';
import { useAuthStore } from '@/stores/auth-store';
import { useRoleViewStore, ROLE_LABELS, type PreviewRole } from '@/stores/role-view-store';
import { useDarkMode } from '@/hooks/use-dark-mode';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Startseite',
  '/dashboard': 'Dashboard',
  '/kunden': 'Kunden',
  '/kunden/neu': 'Neuer Kunde',
  '/fahrzeuge': 'Fahrzeuge',
  '/fahrzeuge/neu': 'Neues Fahrzeug',
  '/auftraege': 'Aufträge',
  '/auftraege/kanban': 'Auftrags-Kanban',
  '/auftraege/neu': 'Neuer Auftrag',
  '/termine': 'Termine',
  '/termine/neu': 'Neuer Termin',
  '/ersatzteile': 'Ersatzteile',
  '/ersatzteile/neu': 'Neues Ersatzteil',
  '/kostenvoranschlaege': 'Kostenvoranschläge',
  '/kostenvoranschlaege/neu': 'Neuer KV',
  '/rechnungen': 'Rechnungen',
  '/rechnungen/neu': 'Neue Rechnung',
  '/mitarbeiter': 'Mitarbeiter',
  '/mitarbeiter/neu': 'Neuer Mitarbeiter',
  '/zeiterfassung': 'Zeiterfassung',
  '/urlaub': 'Urlaub & Krankmeldung',
  '/reifenlagerung': 'Reifenlagerung',
  '/einstellungen': 'Einstellungen',
  '/berichte': 'Berichte & Auswertungen',
};

function getPageTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.includes('/bearbeiten')) return 'Bearbeiten';
  if (pathname.startsWith('/kunden/')) return 'Kundendetails';
  if (pathname.startsWith('/fahrzeuge/')) return 'Fahrzeugdetails';
  if (pathname.startsWith('/auftraege/')) return 'Auftragsdetails';
  if (pathname.startsWith('/termine/')) return 'Termindetails';
  if (pathname.startsWith('/ersatzteile/')) return 'Ersatzteil';
  if (pathname.startsWith('/kostenvoranschlaege/')) return 'KV-Details';
  if (pathname.startsWith('/rechnungen/')) return 'Rechnungsdetails';
  if (pathname.startsWith('/mitarbeiter/')) return 'Mitarbeiterdetails';
  return '';
}

export function AppLayout() {
  const location = useLocation();
  const { user } = useAuthStore();
  const { previewRole, setPreviewRole } = useRoleViewStore();
  const { isDark, toggle } = useDarkMode();
  const pageTitle = getPageTitle(location.pathname);
  const isSuperAdmin = user?.roles?.includes('super-admin') === true;
  const isTenantReadOnly = user?.is_tenant_read_only === true && !user?.roles?.includes('super-admin');

  const allRoles: PreviewRole[] = [
    'super-admin', 'admin', 'werkstattleiter', 'mechaniker', 'empfang', 'buchhalter', 'kunde',
  ];

  const activeRole = previewRole ?? user?.roles?.[0];
  const isPreviewMode = previewRole !== null;
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);

  // Super-admin always has access — clear any previously set banner immediately.
  useEffect(() => {
    if (isSuperAdmin) setMaintenanceMessage(null);
  }, [isSuperAdmin]);

  const normalizeMaintenanceMessage = (message?: string) => {
    if (!message || message.trim() === '' || message.trim() === 'Scheduled maintenance in progress.') {
      return 'Wartungsarbeiten laufen. Bitte versuchen Sie es in wenigen Minuten erneut.';
    }

    return message;
  };

  useEffect(() => {
    const handler = (event: Event) => {
      if (isSuperAdmin) {
        setMaintenanceMessage(null);
        return;
      }

      const customEvent = event as CustomEvent<{ active?: boolean; message?: string }>;
      if (customEvent.detail?.active) {
        setMaintenanceMessage(normalizeMaintenanceMessage(customEvent.detail?.message));
      }
    };

    window.addEventListener('platform-maintenance', handler as EventListener);
    return () => {
      window.removeEventListener('platform-maintenance', handler as EventListener);
    };
  }, [isSuperAdmin]);

  return (
    <div className="flex h-screen bg-muted/30">
      <AppSidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Preview-Banner */}
        {isPreviewMode && (
          <div className="flex items-center justify-between bg-amber-500 px-6 py-1.5 text-xs font-medium text-white">
            <div className="flex items-center gap-2">
              <Eye className="h-3.5 w-3.5" />
              <span>Rollenvorschau aktiv — Ansicht als: <strong>{ROLE_LABELS[previewRole!]}</strong></span>
            </div>
            <button
              onClick={() => setPreviewRole(null)}
              className="flex items-center gap-1 rounded px-2 py-0.5 hover:bg-amber-600 transition-colors"
            >
              <X className="h-3 w-3" />
              Zurück zu eigener Ansicht
            </button>
          </div>
        )}

        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b bg-background px-6 shadow-sm">
          <div>
            <h2 className="text-base font-semibold">{pageTitle}</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggle}
              className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              title={isDark ? 'Helles Design' : 'Dunkles Design'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
              <NotificationBell />
            <div className="h-5 w-px bg-border" />
            <div className="flex items-center gap-2">
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-primary-foreground ${isPreviewMode ? 'bg-amber-500' : 'bg-primary'}`}>
                {user?.name?.charAt(0)?.toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold leading-none">{user?.name}</p>
                <p className="text-[11px] text-muted-foreground capitalize">{user?.roles?.[0]}</p>
              </div>
            </div>

            {/* Rollenvorschau Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent ${isPreviewMode ? 'border-amber-400 bg-amber-50 text-amber-700' : 'text-muted-foreground'}`}>
                <Eye className="h-3.5 w-3.5" />
                {isPreviewMode ? ROLE_LABELS[previewRole!] : 'Rollenansicht'}
                <ChevronDown className="h-3 w-3" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Dashboard-Perspektive</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {isPreviewMode && (
                  <>
                    <DropdownMenuItem
                      onClick={() => setPreviewRole(null)}
                      className="text-xs text-amber-600 font-medium"
                    >
                      <X className="mr-2 h-3.5 w-3.5" />
                      Eigene Ansicht ({user?.roles?.[0]})
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                {allRoles.map((role) => (
                  <DropdownMenuItem
                    key={role}
                    onClick={() => setPreviewRole(role)}
                    className={`text-xs ${activeRole === role ? 'bg-accent font-semibold' : ''}`}
                  >
                    {ROLE_LABELS[role!]}
                    {activeRole === role && !isPreviewMode && (
                      <span className="ml-auto text-[10px] text-muted-foreground">aktiv</span>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {isTenantReadOnly && (
          <div className="border-b border-amber-300 bg-amber-50 px-6 py-2 text-xs text-amber-800">
            Ihr Tarif ist aktuell deaktiviert. Die Werkstatt läuft im Nur-Lesen-Modus: Daten sind sichtbar, aber Änderungen sind gesperrt.
          </div>
        )}

        {maintenanceMessage && (
          <div className="border-b border-red-300 bg-red-50 px-6 py-2 text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{maintenanceMessage}</span>
          </div>
        )}

        {/* Content */}
        <main data-tenant-readonly={isTenantReadOnly ? 'true' : undefined} className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>

      <Toaster position="top-right" richColors />
    </div>
  );
}
