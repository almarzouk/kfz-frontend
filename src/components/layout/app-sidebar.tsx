import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Car,
  ClipboardList,
  CalendarDays,
  Wrench,
  FileText,
  Receipt,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  UserCircle,
  Clock,
  Truck,
  RefreshCcw,
  Package,
  Activity,
  Umbrella,
  Shield,
  ShoppingCart,
  BookOpen,
  Bell,
  UserCog,
  Tag,
  ClipboardCheck,
  ShieldCheck,
  Mail,
  Building2,
  BellRing,
  TrendingUp,
  Server,
  Megaphone,
  PieChart,
  Play,
  BadgeDollarSign,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { useRoleViewStore, canViewSection } from '@/stores/role-view-store';

type NavItem = { title: string; url: string; icon: React.ElementType; section: string };
type NavGroup = { label: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    label: 'Übersicht',
    items: [
      { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard, section: 'dashboard' },
    ],
  },
  {
    label: 'Verwaltung',
    items: [
      { title: 'Kunden', url: '/kunden', icon: Users, section: 'kunden' },
      { title: 'Fahrzeuge', url: '/fahrzeuge', icon: Car, section: 'fahrzeuge' },
      { title: 'Aufträge', url: '/auftraege', icon: ClipboardList, section: 'auftraege' },
      { title: 'Termine', url: '/termine', icon: CalendarDays, section: 'termine' },
    ],
  },
  {
    label: 'Finanzen',
    items: [
      { title: 'Kostenvoranschläge', url: '/kostenvoranschlaege', icon: FileText, section: 'kostenvoranschlaege' },
      { title: 'Rechnungen', url: '/rechnungen', icon: Receipt, section: 'rechnungen' },
      { title: 'Zahlungen', url: '/zahlungen', icon: CreditCard, section: 'zahlungen' },
      { title: 'Kassenbuch', url: '/kassenbuch', icon: BookOpen, section: 'kassenbuch' },
      { title: 'Mahnungen', url: '/mahnungen', icon: Bell, section: 'mahnungen' },
    ],
  },
  {
    label: 'Personal',
    items: [
      { title: 'Mitarbeiter', url: '/mitarbeiter', icon: UserCircle, section: 'mitarbeiter' },
      { title: 'Zeiterfassung', url: '/zeiterfassung', icon: Clock, section: 'zeiterfassung' },
      { title: 'Urlaub & Krankmeldung', url: '/urlaub', icon: Umbrella, section: 'urlaub' },
    ],
  },
  {
    label: 'Werkstatt',
    items: [
      { title: 'Mechaniker-Ansicht', url: '/werkstatt', icon: Wrench, section: 'auftraege' },
      { title: 'Übergabeprotokoll', url: '/uebergabe', icon: ClipboardCheck, section: 'auftraege' },
      { title: 'Prüfprotokoll', url: '/pruefprotokoll', icon: ShieldCheck, section: 'auftraege' },
      { title: 'Rabatte & Aktionen', url: '/rabatte', icon: Tag, section: 'dashboard' },
      { title: 'Ersatzteile', url: '/ersatzteile', icon: Wrench, section: 'ersatzteile' },
      { title: 'Lieferanten', url: '/lieferanten', icon: Truck, section: 'lieferanten' },
      { title: 'Einkaufsbestellungen', url: '/bestellungen', icon: ShoppingCart, section: 'bestellungen' },
      { title: 'Abonnements', url: '/abonnements', icon: RefreshCcw, section: 'abonnements' },
      { title: 'Abo-Pakete', url: '/abo-pakete', icon: Package, section: 'abonnements' },
      { title: 'Reifenlagerung', url: '/reifenlagerung', icon: Package, section: 'reifenlagerung' },
    ],
  },
  {
    label: 'Kommunikation',
    items: [
      { title: 'Nachrichten', url: '/nachrichten', icon: Mail, section: 'dashboard' },
      { title: 'E-Mail-Vorlagen', url: '/email-vorlagen', icon: Mail, section: 'einstellungen' },
      { title: 'Auto-Erinnerungen', url: '/erinnerungen', icon: BellRing, section: 'einstellungen' },
    ],
  },
  {
    label: 'System',
    items: [
      { title: 'Berichte', url: '/berichte', icon: BarChart3, section: 'berichte' },
      { title: 'Aktivitätslog', url: '/aktivitaetslog', icon: Activity, section: 'aktivitaetslog' },
      { title: 'Benutzer', url: '/benutzer', icon: UserCog, section: 'benutzer' },
      { title: 'Berechtigungen', url: '/berechtigungen', icon: Shield, section: 'berechtigungen' },
      { title: 'Einstellungen', url: '/einstellungen', icon: Settings, section: 'einstellungen' },
    ],
  },
];

// Super-admin nav items (shown separately, outside navGroups)
const adminNavItems = [
  { title: 'Übersicht',     url: '/admin',                icon: Building2  },
  { title: 'Werkstätten',   url: '/admin/tenants',        icon: Building2  },
  { title: 'SaaS-Pakete',   url: '/admin/plans',          icon: CreditCard },
  { title: 'Abonnements',   url: '/admin/subscriptions',  icon: Play       },
  { title: 'Analysen',      url: '/admin/analytics',      icon: PieChart   },
  { title: 'Umsatz',        url: '/admin/revenue',        icon: TrendingUp },
  { title: 'Ankündigungen', url: '/admin/announcements',  icon: Megaphone  },
  { title: 'Nachrichten',   url: '/admin/messages',       icon: Mail       },
  { title: 'Benutzer',      url: '/admin/users',          icon: UserCog    },
  { title: 'Aktivitätslog', url: '/admin/activity-logs',  icon: Activity   },
  { title: 'System',        url: '/admin/system',         icon: Server     },
  { title: 'Betrieb',       url: '/admin/operations',     icon: Wrench     },
];

export function AppSidebar() {
  const location = useLocation();
  const { logout, user } = useAuthStore();
  const { previewRole } = useRoleViewStore();

  const isSuperAdmin = user?.roles?.includes('super-admin');

  const isActive = (url: string) => {
    if (url === '/') return location.pathname === '/';
    if (url === '/admin') return location.pathname === '/admin';
    return location.pathname === url || location.pathname.startsWith(`${url}/`);
  };

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        canViewSection(previewRole, user?.roles?.[0], item.section, user?.permissions ?? [])
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside className="flex h-screen w-56 flex-col border-r bg-background">
      {/* Logo */}
      <div className="flex items-center gap-3 border-b px-4 py-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Car className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-tight">KFZ Verwaltung</p>
          <p className="text-[10px] text-muted-foreground">Werkstattsystem</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <div className="space-y-4">
          {/* Super Admin Section */}
          {isSuperAdmin && (
            <div>
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-amber-500/80">
                Super-Admin
              </p>
              <div className="space-y-0.5">
                {adminNavItems.map((item) => {
                  const active = isActive(item.url);
                  return (
                    <Link
                      key={item.url}
                      to={item.url}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-amber-500 text-white'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Workshop nav — hidden for super-admin (platform owner has no workshop) */}
          {!isSuperAdmin && visibleGroups.map((group) => (
            <div key={group.label}>
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.url);
                  return (
                    <Link
                      key={item.url}
                      to={item.url}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      )}
                    >
                      <item.icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary-foreground' : 'text-muted-foreground/70')} />
                      <span className="truncate">{item.title}</span>
                      {active && (
                        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-primary-foreground/70" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Abonnement & Konto — nur für Workshop-Admin sichtbar */}
          {!isSuperAdmin && user?.roles?.includes('admin') && (
            <div>
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-violet-600/70">
                Mein Konto
              </p>
              <div className="space-y-0.5">
                {[
                  { title: 'Abonnement & Tarif', url: '/billing',         icon: BadgeDollarSign },
                  { title: 'Tarif wechseln',     url: '/billing/upgrade', icon: TrendingUp      },
                ].map((item) => {
                  const active = isActive(item.url);
                  return (
                    <Link
                      key={item.url}
                      to={item.url}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-violet-600 text-white'
                          : 'text-muted-foreground hover:bg-violet-50 hover:text-violet-700'
                      )}
                    >
                      <item.icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-violet-400')} />
                      <span className="truncate">{item.title}</span>
                      {active && (
                        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white/70" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t p-3">
        <Link
          to="/profil"
          className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-accent transition-colors group"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{user?.name}</p>
            <p className="truncate text-[10px] text-muted-foreground capitalize">{user?.roles?.[0]}</p>
          </div>
          <button
            onClick={(e) => { e.preventDefault(); logout(); }}
            className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            title="Abmelden"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </Link>
      </div>
    </aside>
  );
}
