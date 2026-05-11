import { Link } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import {
  Car, ClipboardList, CalendarDays, Receipt, BarChart3, Package,
  ShieldCheck, Bell, FileText, Mail, Tag, TrendingUp, ClipboardCheck,
  Truck, BookOpen, UserCog, Activity, ArrowRight,
  Zap, Globe, Lock, Phone, MapPin, Users, LayoutDashboard,
  Settings, Users2, Database, PenLine, Search, Gauge,
  CreditCard, Clock, TrendingDown, AlertCircle, CheckCircle2,
  ChevronDown, Play, Monitor, Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';

/* ═══════════════════════════════════════════════════════════
   MOCK DATA
═══════════════════════════════════════════════════════════ */

const MOCK_STATS = [
  { label: 'Tagesumsatz',      value: '3.240 €', change: '+12 %', up: true,  icon: TrendingUp,   color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { label: 'Offene Aufträge',  value: '8',          change: '2 neu',   up: true,  icon: ClipboardList, color: 'text-blue-600',    bg: 'bg-blue-50'    },
  { label: 'Heute Termine',    value: '5',          change: '09:00',   up: true,  icon: CalendarDays,  color: 'text-violet-600',  bg: 'bg-violet-50'  },
  { label: 'Off. Rechnungen',  value: '1.850 €', change: '3 offen', up: false, icon: Receipt,       color: 'text-amber-600',   bg: 'bg-amber-50'   },
];

const MOCK_KANBAN = {
  columns: [
    {
      id: 'neu', title: 'Neu',
      color: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400',
      cards: [
        { id: 1, title: 'BMW 320i — Ölwechsel',    customer: 'M. Schmidt',  plate: 'HH-AI-123', tag: 'Wartung',   tagColor: 'bg-blue-100 text-blue-700'    },
        { id: 2, title: 'VW Golf — Bremsen vorne', customer: 'K. Müller',  plate: 'HH-KM-44',  tag: 'Reparatur', tagColor: 'bg-orange-100 text-orange-700' },
      ],
    },
    {
      id: 'bearbeitung', title: 'In Bearbeitung',
      color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500',
      cards: [
        { id: 3, title: 'Audi A4 — Inspektion',    customer: 'T. Fischer', plate: 'HH-TF-88',  tag: 'Inspektion', tagColor: 'bg-violet-100 text-violet-700' },
        { id: 4, title: 'Mercedes C180 — TÜV', customer: 'S. Weber',   plate: 'HH-SW-22',  tag: 'TÜV',       tagColor: 'bg-red-100 text-red-700'      },
      ],
    },
    {
      id: 'pruefung', title: 'Prüfung',
      color: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500',
      cards: [
        { id: 5, title: 'Opel Astra — Klima',      customer: 'J. Braun',   plate: 'HH-JB-77',  tag: 'Diagnose',  tagColor: 'bg-teal-100 text-teal-700'    },
      ],
    },
    {
      id: 'fertig', title: 'Fertig',
      color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500',
      cards: [
        { id: 6, title: 'Ford Focus — Stoßdämpfer', customer: 'A. Koch',    plate: 'HH-AK-55',  tag: 'Reparatur', tagColor: 'bg-orange-100 text-orange-700' },
        { id: 7, title: 'Seat Leon — Reifen',      customer: 'P. Hoffmann',plate: 'HH-PH-11',  tag: 'Wartung',   tagColor: 'bg-blue-100 text-blue-700'    },
      ],
    },
  ],
};

const MOCK_APPOINTMENTS = [
  { time: '08:00', customer: 'M. Schmidt', vehicle: 'BMW 320i',      type: 'Inspektion', duration: 90,  color: 'bg-blue-500'    },
  { time: '09:30', customer: 'K. Müller',  vehicle: 'VW Golf VII',  type: 'TÜV',        duration: 60,  color: 'bg-red-500'     },
  { time: '11:00', customer: 'T. Fischer', vehicle: 'Audi A4',        type: 'Reparatur',  duration: 120, color: 'bg-orange-500'  },
  { time: '13:00', customer: 'S. Weber',   vehicle: 'Mercedes C180',  type: 'Ölwechsel',  duration: 45,  color: 'bg-emerald-500' },
  { time: '14:30', customer: 'J. Braun',   vehicle: 'Opel Astra',     type: 'Diagnose',   duration: 60,  color: 'bg-violet-500'  },
];

const MOCK_INVOICES = [
  { nr: 'RE-2026-0041', customer: 'M. Schmidt',  amount: '289,00 €',   status: 'Bezahlt',     statusColor: 'bg-emerald-100 text-emerald-700', date: '14.04.2026' },
  { nr: 'RE-2026-0040', customer: 'K. Müller',   amount: '560,50 €',   status: 'Offen',       statusColor: 'bg-amber-100 text-amber-700',    date: '13.04.2026' },
  { nr: 'RE-2026-0039', customer: 'T. Fischer',  amount: '1.240,00 €', status: 'Offen',       statusColor: 'bg-amber-100 text-amber-700',    date: '12.04.2026' },
  { nr: 'RE-2026-0038', customer: 'A. Koch',     amount: '349,00 €',   status: 'Bezahlt',     statusColor: 'bg-emerald-100 text-emerald-700', date: '11.04.2026' },
  { nr: 'RE-2026-0037', customer: 'P. Hoffmann', amount: '89,00 €',    status: 'Überfällig',  statusColor: 'bg-red-100 text-red-700',        date: '05.04.2026' },
];

const MOCK_REVENUE = [
  { month: 'Jan', v: 18400 }, { month: 'Feb', v: 21200 }, { month: 'Mär', v: 19800 },
  { month: 'Apr', v: 24600 }, { month: 'Mai', v: 22100 }, { month: 'Jun', v: 26800 },
  { month: 'Jul', v: 28900 }, { month: 'Aug', v: 25400 }, { month: 'Sep', v: 23700 },
  { month: 'Okt', v: 27300 }, { month: 'Nov', v: 29100 }, { month: 'Dez', v: 31600 },
];

const NAV_LINKS = [
  { label: 'Demo',       href: '#demo'       },
  { label: 'Funktionen', href: '#funktionen' },
  { label: 'Preise',     href: '#preise'     },
  { label: 'Kontakt',    href: '#kontakt'    },
];

const SECONDARY_FEATURES = [
  { icon: Globe,    title: 'Kunden-Portal',        desc: 'Kunden sehen Aufträge & Rechnungen online.' },
  { icon: Lock,     title: 'Rollen & Rechte',      desc: 'Feingranulare Rechte für jeden Mitarbeiter.' },
  { icon: Activity, title: 'Aktivitätslog',         desc: 'Lückenlose Protokollierung aller Änderungen.' },
  { icon: Truck,    title: 'Lieferanten',           desc: 'Lieferanten & Einkaufsbestellungen im System.' },
  { icon: Gauge,    title: 'Reifenlagerung',        desc: 'Einlagerung mit QR-Code und Kundenzuordnung.' },
  { icon: BookOpen, title: 'Kassenbuch',            desc: 'Digitales Kassenbuch, Export als CSV.' },
  { icon: Database, title: 'Dokumentenarchiv',     desc: 'Alle Anhänge zentral gespeichert & suchbar.' },
  { icon: UserCog,  title: 'Benutzerverwaltung',   desc: 'Mitarbeiter anlegen, Rollen & Zugriffe.' },
  { icon: PenLine,  title: 'Digitale Unterschrift', desc: 'Kundenunterschrift direkt am Bildschirm.' },
  { icon: Search,   title: 'Intelligente Suche',   desc: 'Schnellsuche über alle Daten.' },
  { icon: Settings, title: 'Konfigurierbar',       desc: 'Briefkopf, MwSt, Arbeitszeiten & mehr.' },
  { icon: Users2,   title: 'Mehrbenutzer',          desc: 'Unbegrenzte Benutzer mit eigenem Login.' },
];

const MAIN_FEATURES = [
  { icon: LayoutDashboard, title: 'Intelligentes Dashboard',      desc: 'Live-KPIs, Umsatzcharts und Warnmeldungen auf einen Blick.',            c: 'bg-blue-50 text-blue-600'      },
  { icon: Users,           title: 'Kundenmanagement',             desc: 'Vollständige Kundendatenbank mit Fahrzeughistorie und CRM.',              c: 'bg-violet-50 text-violet-600'  },
  { icon: Car,             title: 'Fahrzeugverwaltung',           desc: 'Komplette Fahrzeughistorie, TÜV-Tracking und Wartungserinnerungen.',      c: 'bg-emerald-50 text-emerald-600'},
  { icon: ClipboardList,   title: 'Auftragsverwaltung',           desc: 'Aufträge, Kanban-Board, Zeiterfassung und Mechanikeransicht.',            c: 'bg-orange-50 text-orange-600'  },
  { icon: CalendarDays,    title: 'Terminplanung',                desc: 'Interaktiver Kalender, Online-Buchung und automatische Erinnerungen.',   c: 'bg-cyan-50 text-cyan-600'      },
  { icon: FileText,        title: 'Angebote & KV',               desc: 'Professionelle Angebote, direkt in Rechnungen umwandeln.',              c: 'bg-indigo-50 text-indigo-600'  },
  { icon: Receipt,         title: 'Rechnungen & Zahlungen',      desc: 'Rechnungen mit MwSt, automatische Mahnungen, DATEV-Export.',             c: 'bg-green-50 text-green-600'    },
  { icon: Package,         title: 'Ersatzteilverwaltung',         desc: 'Lagerbestand, Mindestbestand-Warnungen und Einkaufsbestellungen.',       c: 'bg-amber-50 text-amber-600'    },
  { icon: ClipboardCheck,  title: 'Übergabeprotokoll',             desc: 'Digitale Fahrzeugübernahme mit Fotos und Kundenunterschrift.',           c: 'bg-rose-50 text-rose-600'      },
  { icon: ShieldCheck,     title: 'Prüfprotokoll',                desc: '30+ Prüfpunkte, Kategorisierung und PDF-Export für Kunden.',             c: 'bg-teal-50 text-teal-600'      },
  { icon: Bell,            title: 'Auto-Erinnerungen',            desc: 'TÜV, Wartung und Reifenwechsel automatisch per E-Mail.',                 c: 'bg-yellow-50 text-yellow-600'  },
  { icon: BarChart3,       title: 'Berichte & Statistiken',      desc: 'Umsatz, GuV, MwSt-Bericht und Mitarbeitereffizienz.',                   c: 'bg-blue-50 text-blue-600'      },
  { icon: Clock,           title: 'Zeiterfassung & HR',          desc: 'Arbeitszeit, Urlaubsanträge und Mitarbeiterverwaltung.',                 c: 'bg-purple-50 text-purple-600'  },
  { icon: Tag,             title: 'Rabatte & Aktionen',          desc: 'Gutscheincodes, saisonale Angebote und Treuepunkte.',                   c: 'bg-fuchsia-50 text-fuchsia-600'},
  { icon: Mail,            title: 'E-Mail-Vorlagen',             desc: 'Individuelle Vorlagen mit Unternehmenslogo für alle Aktionen.',          c: 'bg-pink-50 text-pink-600'      },
  { icon: CreditCard,      title: 'Abonnements',                 desc: 'Wartungsverträge und Service-Abonnements für Stammkunden.',              c: 'bg-sky-50 text-sky-600'        },
];

const PRICING_PLANS = [
  {
    name: 'Starter', price: 49, desc: 'Für kleine Werkstätten mit bis zu 3 Benutzern',
    features: ['Kunden & Fahrzeuge', 'Aufträge & Rechnungen', 'Terminkalender', 'Ersatzteilbestand', 'Basis-Berichte'],
    cta: 'Jetzt starten', popular: false,
  },
  {
    name: 'Professional', price: 99, desc: 'Für wachsende Werkstätten mit vollem Funktionsumfang',
    features: ['Alle Starter-Funktionen', 'Übergabe- & Prüfprotokolle', 'Auto-Erinnerungen', 'E-Mail-Vorlagen', 'DATEV-Export', 'Mechanikeransicht', 'Kunden-Portal'],
    cta: 'Kostenlos testen', popular: true,
  },
  {
    name: 'Enterprise', price: 0, desc: 'Für Werkstattketten und individuelle Anforderungen',
    features: ['Alle Pro-Funktionen', 'Unbegrenzte Benutzer', 'Dedizierter Server', 'Individuelle Anpassungen', 'Persönlicher Support'],
    cta: 'Kontakt aufnehmen', popular: false,
  },
];

/* ═══════════════════════════════════════════════════════════
   NAV BAR
═══════════════════════════════════════════════════════════ */

function NavBar({ isSignedIn, dashboardHref }: { isSignedIn: boolean; dashboardHref: string }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

  return (
    <header className={cn(
      'fixed top-0 inset-x-0 z-50 transition-all duration-300',
      scrolled ? 'border-b border-gray-100 bg-white/95 backdrop-blur shadow-sm' : 'bg-transparent',
    )}>
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow">
            <Car className="text-white" style={{ width: 18, height: 18 }} />
          </div>
          <span className="font-black text-lg text-gray-900 tracking-tight">KFZ<span className="text-blue-600">Plans</span></span>
        </div>
        <nav className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map(l => (
            <a key={l.label} href={l.href} className="text-sm text-gray-600 hover:text-gray-900 transition-colors font-medium">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {isSignedIn ? (
            <Link to={dashboardHref} className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors shadow-sm">
              Zum Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors hidden sm:block">Anmelden</Link>
              <Link to="/register" className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors shadow-sm">Kostenlos testen</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ═══════════════════════════════════════════════════════════
   HERO
═══════════════════════════════════════════════════════════ */

function HeroSection({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { const t = setTimeout(() => setVisible(true), 100); return () => clearTimeout(t); }, []);

  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 pt-16">
      <div className="absolute inset-0 pointer-events-none" style={{
        backgroundImage: `linear-gradient(rgba(99,102,241,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,.07) 1px,transparent 1px)`,
        backgroundSize: '60px 60px',
      }} />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 w-full py-16 relative">
        <div className={cn('flex justify-center mb-8 transition-all duration-700', visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4')}>
          <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-400/20 rounded-full px-4 py-1.5 text-sm font-medium text-blue-300">
            <Zap className="w-3.5 h-3.5 text-blue-400" />
            Die komplette Lösung für KFZ-Werkstätten
            <span className="bg-blue-500 text-white text-xs font-bold px-2 py-0.5 rounded-full ml-1">Neu</span>
          </div>
        </div>

        <div className={cn('text-center transition-all duration-700 delay-100', visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4')}>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-tight tracking-tight mb-6 text-white">
            Ihre Werkstatt.<br />
            <span className="bg-gradient-to-r from-blue-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent">
              Vollständig digital.
            </span>
          </h1>
          <p className="text-xl text-slate-300 leading-relaxed max-w-2xl mx-auto mb-10">
            KFZPlans vereint Auftragsverwaltung, Rechnungsstellung, Terminplanung
            und Werkstattsteuerung in einer modernen Software.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-6">
            <Link to={ctaHref} className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white font-bold px-8 py-4 rounded-xl hover:bg-blue-500 transition-all shadow-xl shadow-blue-900/50 text-base">
              {ctaLabel}<ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#demo" className="inline-flex items-center justify-center gap-2 bg-white/5 border border-white/10 text-white font-semibold px-8 py-4 rounded-xl hover:bg-white/10 transition-all text-base">
              <Play className="w-4 h-4 text-blue-400" />Live-Demo ansehen
            </a>
          </div>
          <p className="text-sm text-slate-400">14 Tage kostenlos — keine Kreditkarte erforderlich</p>
        </div>

        <div className={cn('grid grid-cols-2 md:grid-cols-4 gap-4 mt-14 max-w-3xl mx-auto transition-all duration-700 delay-200', visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4')}>
          {[{v:'30+',l:'Module'},{v:'100 %',l:'Digital & papierlos'},{v:'Live',l:'Echtzeit-Daten'},{v:'DSGVO',l:'Konform & sicher'}].map((s,i) => (
            <div key={i} className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-5 text-center">
              <div className="text-2xl font-black text-white mb-1">{s.v}</div>
              <div className="text-xs text-slate-400 font-medium">{s.l}</div>
            </div>
          ))}
        </div>

        <div className="flex justify-center mt-16">
          <a href="#demo" className="flex flex-col items-center gap-2 text-slate-500 hover:text-slate-300 transition-colors">
            <span className="text-xs font-medium">Demo entdecken</span>
            <ChevronDown className="w-5 h-5 animate-bounce" />
          </a>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   DEMO — Dashboard tab
═══════════════════════════════════════════════════════════ */

function DashboardTab() {
  const ref = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); obs.disconnect(); } }, { threshold: 0.3 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  const maxV = Math.max(...MOCK_REVENUE.map(r => r.v));

  return (
    <div ref={ref} className="p-4 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {MOCK_STATS.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500 font-medium">{s.label}</span>
                <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', s.bg)}>
                  <Icon className={cn('w-4 h-4', s.color)} />
                </div>
              </div>
              <div className="text-xl font-black text-gray-900">{s.value}</div>
              <div className={cn('text-xs font-semibold flex items-center gap-1', s.up ? 'text-emerald-600' : 'text-amber-600')}>
                {s.up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {s.change}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="font-bold text-gray-900 text-sm">Umsatz 2026</div>
            <div className="text-xs text-gray-400">Monatliche Übersicht</div>
          </div>
          <div className="text-base font-black text-emerald-600">↑ 18 %</div>
        </div>
        <div className="flex items-end gap-1.5 h-28">
          {MOCK_REVENUE.map((r, i) => {
            const h = started ? Math.round((r.v / maxV) * 100) : 0;
            const isCurrent = i === 3;
            return (
              <div key={r.month} className="flex-1 flex flex-col items-center gap-1 group relative">
                <div
                  className={cn('w-full rounded-t-md transition-all duration-700 cursor-default', isCurrent ? 'bg-blue-600' : 'bg-gray-200 group-hover:bg-blue-400')}
                  style={{ height: `${h}%`, transitionDelay: `${i * 40}ms` }}
                />
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  {(r.v / 1000).toFixed(1)}k €
                </div>
                <span className="text-[9px] text-gray-400">{r.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <div className="font-bold text-gray-900 text-sm mb-3">Letzte Aufträge</div>
        <div className="space-y-2">
          {MOCK_KANBAN.columns.slice(0, 2).flatMap(c => c.cards).slice(0, 3).map(card => (
            <div key={card.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors cursor-default">
              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-gray-900 truncate">{card.title}</div>
                <div className="text-[10px] text-gray-400">{card.customer} · {card.plate}</div>
              </div>
              <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0', card.tagColor)}>{card.tag}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DEMO — Kanban tab
═══════════════════════════════════════════════════════════ */

function AuftraegeTab() {
  const [highlight, setHighlight] = useState<number | null>(null);
  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-400 flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5" />Aufträge suchen…
        </div>
        <div className="ml-auto flex gap-2">
          <div className="bg-blue-50 text-blue-700 text-xs font-bold px-3 py-2 rounded-lg border border-blue-200">Kanban</div>
          <div className="bg-white text-gray-500 text-xs font-medium px-3 py-2 rounded-lg border border-gray-200">Liste</div>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {MOCK_KANBAN.columns.map(col => (
          <div key={col.id}>
            <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg mb-2', col.color)}>
              <div className={cn('w-2 h-2 rounded-full', col.dot)} />
              <span className="text-xs font-bold">{col.title}</span>
              <span className="ml-auto text-xs font-black">{col.cards.length}</span>
            </div>
            <div className="space-y-2">
              {col.cards.map(card => (
                <div
                  key={card.id}
                  onMouseEnter={() => setHighlight(card.id)}
                  onMouseLeave={() => setHighlight(null)}
                  className={cn('bg-white border rounded-xl p-3 cursor-default transition-all duration-200 select-none',
                    highlight === card.id ? 'border-blue-300 shadow-md shadow-blue-100 -translate-y-0.5' : 'border-gray-100 shadow-sm')}
                >
                  <div className="text-xs font-bold text-gray-900 mb-1 leading-tight">{card.title}</div>
                  <div className="text-[10px] text-gray-400 mb-2">{card.plate}</div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <div className="w-5 h-5 rounded-full bg-gray-100 flex items-center justify-center text-[8px] font-bold text-gray-500">
                        {card.customer.charAt(0)}
                      </div>
                      <span className="text-[10px] text-gray-500">{card.customer}</span>
                    </div>
                    <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded-full', card.tagColor)}>{card.tag}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DEMO — Calendar tab
═══════════════════════════════════════════════════════════ */

function KalenderTab() {
  const [selected, setSelected] = useState<number | null>(null);
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m - 8 * 60; };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="font-bold text-gray-900 text-sm">Mittwoch, 15. April 2026</div>
          <div className="text-xs text-gray-400">{MOCK_APPOINTMENTS.length} Termine heute</div>
        </div>
        <div className="flex gap-1">
          {['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((d, i) => (
            <div key={d} className={cn('w-9 h-9 rounded-lg flex flex-col items-center justify-center text-xs font-bold cursor-default transition-colors',
              i === 2 ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>
              <span className="text-[8px] font-medium">{d}</span>
              <span>{13 + i}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-12 flex flex-col border-r border-gray-100">
          {['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'].map(t => (
            <div key={t} className="flex-1 flex items-start justify-end pr-2 pt-1">
              <span className="text-[9px] text-gray-300 font-medium">{t}</span>
            </div>
          ))}
        </div>
        <div className="ml-12 relative" style={{ height: 280 }}>
          {MOCK_APPOINTMENTS.map((apt, i) => {
            const top = (toMin(apt.time) / (9 * 60)) * 280;
            const height = Math.max((apt.duration / (9 * 60)) * 280, 28);
            return (
              <div key={i}
                onClick={() => setSelected(selected === i ? null : i)}
                className={cn('absolute left-2 right-2 rounded-lg px-2 py-1.5 cursor-pointer transition-all duration-150 border-l-4 overflow-hidden',
                  apt.color, selected === i ? 'shadow-lg scale-[1.02] z-10' : 'hover:shadow-md')}
                style={{ top, height }}>
                <div className="text-white text-[10px] font-bold truncate drop-shadow-sm">
                  <span className="opacity-80">{apt.time} · </span>{apt.customer}
                </div>
                {height > 36 && <div className="text-[9px] text-white/80 truncate">{apt.vehicle} · {apt.type}</div>}
              </div>
            );
          })}
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="absolute left-0 right-0 border-t border-gray-50" style={{ top: (i / 9) * 280 }} />
          ))}
        </div>
      </div>
      <p className="text-xs text-gray-400 text-center mt-2">Klicken Sie auf einen Termin für Details</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DEMO — Invoices tab
═══════════════════════════════════════════════════════════ */

function RechnungenTab() {
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div className="p-4 space-y-3">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Gesamt',  value: '3.578,50 €', color: 'text-gray-900',    bg: 'bg-gray-50'    },
          { label: 'Bezahlt', value: '638,00 €',   color: 'text-emerald-700', bg: 'bg-emerald-50' },
          { label: 'Offen',   value: '2.940,50 €', color: 'text-amber-700',   bg: 'bg-amber-50'   },
        ].map((c, i) => (
          <div key={i} className={cn('rounded-xl border border-gray-100 px-4 py-3 text-center', c.bg)}>
            <div className="text-xs text-gray-500 mb-1">{c.label}</div>
            <div className={cn('font-black text-sm', c.color)}>{c.value}</div>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="grid grid-cols-[auto_1fr_auto_auto] gap-3 px-4 py-2.5 bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-400 uppercase tracking-wider">
          <span>Nr.</span><span>Kunde</span>
          <span className="text-right hidden sm:block">Betrag</span>
          <span className="text-center">Status</span>
        </div>
        {MOCK_INVOICES.map((inv, i) => (
          <div key={i}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            className={cn('grid grid-cols-[auto_1fr_auto_auto] gap-3 px-4 py-3 border-b border-gray-50 last:border-0 cursor-default transition-colors items-center',
              hovered === i ? 'bg-blue-50' : 'bg-white')}>
            <span className="text-[10px] text-gray-400 font-mono">{inv.nr}</span>
            <div>
              <div className="text-xs font-semibold text-gray-800">{inv.customer}</div>
              <div className="text-[10px] text-gray-400">{inv.date}</div>
            </div>
            <span className="text-xs font-bold text-gray-900 text-right hidden sm:block">{inv.amount}</span>
            <span className={cn('text-[10px] font-bold px-2 py-1 rounded-full text-center', inv.statusColor)}>{inv.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   INTERACTIVE DEMO SECTION
═══════════════════════════════════════════════════════════ */

const DEMO_TABS = [
  { id: 'dashboard',  label: 'Dashboard',  icon: LayoutDashboard },
  { id: 'auftraege',  label: 'Aufträge',   icon: ClipboardList   },
  { id: 'kalender',   label: 'Kalender',   icon: CalendarDays    },
  { id: 'rechnungen', label: 'Rechnungen', icon: Receipt         },
] as const;
type DemoTab = typeof DEMO_TABS[number]['id'];

function InteractiveDemoSection() {
  const [activeTab, setActiveTab] = useState<DemoTab>('dashboard');
  const tabContent: Record<DemoTab, React.ReactNode> = {
    dashboard:  <DashboardTab />,
    auftraege:  <AuftraegeTab />,
    kalender:   <KalenderTab />,
    rechnungen: <RechnungenTab />,
  };

  return (
    <section id="demo" className="py-24 bg-gradient-to-b from-slate-950 to-slate-900">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-400/20 rounded-full px-4 py-1.5 text-sm font-medium text-blue-300 mb-4">
            <Monitor className="w-3.5 h-3.5" />Live-Demo
          </div>
          <h2 className="text-4xl font-black text-white mb-4">Sehen Sie KFZPlans in Aktion</h2>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">
            Erkunden Sie die Module interaktiv — genau so sieht Ihre Werkstatt-Software aus.
          </p>
        </div>

        <div className="rounded-2xl overflow-hidden shadow-2xl shadow-black/50 border border-white/10">
          <div className="bg-slate-800 px-4 py-3 flex items-center gap-3 border-b border-white/5">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-500/70" />
              <div className="w-3 h-3 rounded-full bg-amber-500/70" />
              <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
            </div>
            <div className="flex-1 flex justify-center">
              <div className="bg-slate-700 rounded-md px-4 py-1 text-xs text-slate-400 font-mono flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                app.kfzplans.de/dashboard
              </div>
            </div>
            <div className="text-xs text-slate-500 hidden sm:block">Live-Demo</div>
          </div>

          <div className="bg-gray-50 flex" style={{ minHeight: 530 }}>
            <div className="hidden lg:flex w-16 bg-slate-900 flex-col items-center py-4 gap-3 border-r border-white/5">
              {[
                { icon: LayoutDashboard, tab: 'dashboard'  as DemoTab },
                { icon: ClipboardList,   tab: 'auftraege'  as DemoTab },
                { icon: CalendarDays,    tab: 'kalender'   as DemoTab },
                { icon: Receipt,         tab: 'rechnungen' as DemoTab },
                { icon: Users,           tab: null },
                { icon: Package,         tab: null },
              ].map(({ icon: Icon, tab }, i) => (
                <button key={i} onClick={() => tab && setActiveTab(tab)}
                  className={cn('w-10 h-10 rounded-xl flex items-center justify-center transition-all',
                    tab === activeTab ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50'
                    : tab ? 'text-slate-400 hover:text-white hover:bg-slate-700'
                    : 'text-slate-600 cursor-default')}>
                  <Icon className="w-5 h-5" />
                </button>
              ))}
            </div>

            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="h-12 bg-white border-b border-gray-100 flex items-center px-4 gap-4 shrink-0">
                <div className="flex lg:hidden gap-1 overflow-x-auto">
                  {DEMO_TABS.map(tab => {
                    const Icon = tab.icon;
                    return (
                      <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                        className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all',
                          activeTab === tab.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>
                        <Icon className="w-3.5 h-3.5" />{tab.label}
                      </button>
                    );
                  })}
                </div>
                <div className="hidden lg:flex items-center gap-2">
                  <div className="font-bold text-gray-900 text-sm">{DEMO_TABS.find(t => t.id === activeTab)?.label}</div>
                  <div className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md">Vorschau</div>
                </div>
                <div className="ml-auto flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">A</div>
                  <div className="text-xs text-gray-500 hidden sm:block">Admin · Muster GmbH</div>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">{tabContent[activeTab]}</div>
            </div>
          </div>

          <div className="bg-slate-800 px-6 py-3 flex items-center justify-between text-xs text-slate-500 border-t border-white/5">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-slate-400">Demo-Modus — alle Daten sind Beispieldaten</span>
            </div>
            <div className="flex items-center gap-1.5 text-green-400">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />System aktiv
            </div>
          </div>
        </div>

        <div className="text-center mt-10">
          <p className="text-slate-400 mb-4">Bereit, mit echten Daten zu arbeiten?</p>
          <Link to="/register" className="inline-flex items-center gap-2 bg-blue-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/50">
            Jetzt kostenlos starten <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   FEATURES GRID
═══════════════════════════════════════════════════════════ */

function FeaturesGrid() {
  return (
    <section id="funktionen" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <div className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Funktionsumfang</div>
          <h2 className="text-4xl font-black text-gray-900 mb-4">Alles dabei — nichts vergessen</h2>
          <p className="text-lg text-gray-500 max-w-2xl mx-auto">
            Über 30 integrierte Module decken jeden Bereich Ihres Werkstattbetriebs ab.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MAIN_FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={i} className="p-6 rounded-2xl border border-gray-100 bg-white hover:shadow-md hover:border-blue-100 transition-all duration-200">
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center mb-4', f.c)}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm">{f.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   HOW IT WORKS
═══════════════════════════════════════════════════════════ */

function WorkflowSection() {
  return (
    <section className="py-24 bg-gradient-to-b from-slate-950 to-slate-900">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-16">
          <div className="text-sm font-semibold text-blue-400 uppercase tracking-widest mb-3">So einfach geht’s</div>
          <h2 className="text-4xl font-black text-white mb-4">In 3 Schritten startklar</h2>
          <p className="text-slate-400 text-lg">Keine Installation, kein IT-Aufwand — sofort loslegen.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { step: '01', title: 'Registrieren',  desc: 'Account erstellen, Tarif wählen — in unter 2 Minuten.',                                       icon: UserCog,  grad: 'from-blue-600 to-blue-500'    },
            { step: '02', title: 'Einrichten',    desc: 'Briefkopf, Mitarbeiter, Fahrzeuge — der Assistent führt Sie durch alles.',                      icon: Settings, grad: 'from-violet-600 to-violet-500' },
            { step: '03', title: 'Loslegen',      desc: 'Erster Auftrag, erste Rechnung — der Werkstattalltag startet digital.',                           icon: Zap,      grad: 'from-emerald-600 to-emerald-500'},
          ].map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={i} className="flex flex-col items-center text-center p-8 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/8 transition-colors">
                <div className={cn('w-16 h-16 rounded-2xl flex items-center justify-center mb-5 bg-gradient-to-br shadow-lg', s.grad)}>
                  <Icon className="w-8 h-8 text-white" />
                </div>
                <div className="text-xs font-black text-slate-500 tracking-widest mb-2">{s.step}</div>
                <h3 className="text-xl font-black text-white mb-3">{s.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   SECONDARY FEATURES
═══════════════════════════════════════════════════════════ */

function SecondaryFeaturesSection() {
  return (
    <section className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <div className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Noch mehr</div>
          <h2 className="text-4xl font-black text-gray-900 mb-4">Details, die den Unterschied machen</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {SECONDARY_FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={i} className="group flex gap-4 p-5 rounded-2xl border border-gray-100 hover:border-blue-100 hover:bg-blue-50/30 transition-all duration-200">
                <div className="w-9 h-9 rounded-xl bg-gray-100 group-hover:bg-blue-100 flex items-center justify-center shrink-0 transition-colors">
                  <Icon className="text-gray-600 group-hover:text-blue-600 transition-colors" style={{ width: 18, height: 18 }} />
                </div>
                <div>
                  <div className="font-bold text-gray-900 text-sm mb-1">{f.title}</div>
                  <div className="text-xs text-gray-500 leading-relaxed">{f.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   PRICING
═══════════════════════════════════════════════════════════ */

function PricingSection({ ctaHref }: { ctaHref: string }) {
  const [yearly, setYearly] = useState(false);
  return (
    <section id="preise" className="py-24 bg-gray-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <div className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Preise</div>
          <h2 className="text-4xl font-black text-gray-900 mb-4">Einfache, transparente Preise</h2>
          <p className="text-lg text-gray-500 mb-8">14 Tage kostenlos testen — keine Kreditkarte erforderlich.</p>
          <div className="inline-flex items-center gap-0.5 bg-white rounded-full border border-gray-200 p-1 shadow-sm">
            <button onClick={() => setYearly(false)}
              className={cn('px-5 py-2 rounded-full text-sm font-semibold transition-all', !yearly ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-800')}>
              Monatlich
            </button>
            <button onClick={() => setYearly(true)}
              className={cn('px-5 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2', yearly ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-800')}>
              Jährlich<span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-full">−20 %</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {PRICING_PLANS.map((plan, i) => {
            const display = plan.price === 0 ? null : yearly ? Math.round(plan.price * 0.8) : plan.price;
            return (
              <div key={i} className={cn('relative rounded-2xl border-2 bg-white p-8 flex flex-col transition-all hover:-translate-y-1 hover:shadow-xl',
                plan.popular ? 'border-blue-500 shadow-xl shadow-blue-100' : 'border-gray-200')}>
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <span className="bg-blue-600 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-md">Empfohlen</span>
                  </div>
                )}
                <div className="mb-6">
                  <div className="font-bold text-gray-900 mb-3">{plan.name}</div>
                  <div className="flex items-baseline gap-1 mb-2">
                    {display !== null ? (
                      <>
                        <span className="text-4xl font-black text-gray-900">{display}€</span>
                        <span className="text-gray-400 text-sm">/ Monat</span>
                        {yearly && <span className="text-xs text-emerald-600 font-bold ml-1">ggü. {plan.price}€</span>}
                      </>
                    ) : (
                      <span className="text-2xl font-black text-gray-900">Auf Anfrage</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">{plan.desc}</p>
                </div>
                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((f, j) => (
                    <li key={j} className="flex items-center gap-2.5 text-sm text-gray-700">
                      <CheckCircle2 className={cn('w-4 h-4 shrink-0', plan.popular ? 'text-blue-500' : 'text-gray-400')} />{f}
                    </li>
                  ))}
                </ul>
                <Link to={ctaHref} className={cn('w-full py-3 rounded-xl font-semibold text-sm text-center transition-all',
                  plan.popular ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-200' : 'bg-gray-100 text-gray-800 hover:bg-gray-200')}>
                  {plan.cta}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   CTA
═══════════════════════════════════════════════════════════ */

function CtaSection({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  return (
    <section className="py-24 bg-gradient-to-br from-blue-600 via-blue-700 to-violet-700 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/3" />
      </div>
      <div className="max-w-4xl mx-auto px-6 text-center relative">
        <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-sm font-medium text-white mb-8">
          <TrendingUp className="w-3.5 h-3.5" />Starten Sie noch heute
        </div>
        <h2 className="text-4xl md:text-5xl font-black text-white mb-6 leading-tight">
          Bereit, Ihre Werkstatt zu transformieren?
        </h2>
        <p className="text-xl text-blue-100 mb-10 leading-relaxed">
          Schließen Sie sich an — kostenlos für 14 Tage, keine Kreditkarte nötig.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link to={ctaHref} className="inline-flex items-center justify-center gap-2 bg-white text-blue-700 font-bold px-8 py-4 rounded-xl hover:bg-blue-50 transition-all shadow-lg text-base">
            {ctaLabel}<ArrowRight className="w-4 h-4" />
          </Link>
          <a href="#kontakt" className="inline-flex items-center justify-center gap-2 bg-white/10 border border-white/30 text-white font-semibold px-8 py-4 rounded-xl hover:bg-white/20 transition-all text-base">
            Demo anfragen
          </a>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   CONTACT
═══════════════════════════════════════════════════════════ */

function ContactSection() {
  return (
    <section id="kontakt" className="py-24 bg-white">
      <div className="max-w-xl mx-auto px-6 text-center">
        <div className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Kontakt</div>
        <h2 className="text-4xl font-black text-gray-900 mb-4">Wir sind für Sie da</h2>
        <p className="text-gray-500 mb-10">Haben Sie Fragen? Unser Team hilft Ihnen gerne weiter.</p>
        <div className="space-y-4">
          {[
            { href: 'tel:+4989123456',        icon: Phone, label: 'Telefon', value: '+49 89 123 456 78', bg: 'bg-blue-50 group-hover:bg-blue-100',    ic: 'text-blue-600'    },
            { href: 'mailto:info@kfzplans.de', icon: Mail,  label: 'E-Mail',  value: 'info@kfzplans.de', bg: 'bg-violet-50 group-hover:bg-violet-100', ic: 'text-violet-600' },
          ].map((c, i) => {
            const Icon = c.icon;
            return (
              <a key={i} href={c.href} className="flex items-center gap-4 p-5 rounded-2xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/30 transition-all group">
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors', c.bg)}>
                  <Icon className={cn('w-5 h-5', c.ic)} />
                </div>
                <div className="text-left">
                  <div className="text-xs text-gray-400 font-medium">{c.label}</div>
                  <div className="font-semibold text-gray-900">{c.value}</div>
                </div>
              </a>
            );
          })}
          <div className="flex items-center gap-4 p-5 rounded-2xl border border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="text-left">
              <div className="text-xs text-gray-400 font-medium">Adresse</div>
              <div className="font-semibold text-gray-900">Musterstraße 1, 80001 München</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════
   FOOTER
═══════════════════════════════════════════════════════════ */

function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-400 py-16">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                <Car className="w-4 h-4 text-white" />
              </div>
              <span className="font-black text-white text-lg">KFZ<span className="text-blue-400">Plans</span></span>
            </div>
            <p className="text-sm leading-relaxed max-w-xs text-slate-400">
              Die moderne Werkstattverwaltung für professionelle KFZ-Betriebe.
              DSGVO-konform und in Deutschland entwickelt.
            </p>
          </div>
          <div>
            <div className="font-semibold text-white text-sm mb-4">Produkt</div>
            <ul className="space-y-3 text-sm">
              {['Funktionen', 'Preise', 'Demo', 'Changelog'].map(l => (
                <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-semibold text-white text-sm mb-4">Rechtliches</div>
            <ul className="space-y-3 text-sm">
              {['Impressum', 'Datenschutz', 'AGB', 'Cookies'].map(l => (
                <li key={l}><a href="#" className="hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-xs">© {new Date().getFullYear()} KFZPlans. Alle Rechte vorbehalten.</p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-green-400">Alle Systeme betriebsbereit</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ═══════════════════════════════════════════════════════════
   PAGE ROOT
═══════════════════════════════════════════════════════════ */

export default function LandingPage() {
  const { isAuthenticated, isLoading, token, user } = useAuthStore();
  const isSignedIn    = isAuthenticated || (!!token && isLoading);
  const isSuperAdmin  = user?.roles?.includes('super-admin');
  const dashboardHref = isSuperAdmin ? '/admin' : '/dashboard';
  const ctaHref  = isSignedIn ? dashboardHref : '/register';
  const ctaLabel = isSignedIn ? 'Zum Dashboard' : 'Kostenlos starten';

  return (
    <div className="min-h-screen bg-white font-sans antialiased">
      <NavBar isSignedIn={isSignedIn} dashboardHref={dashboardHref} />
      <main>
        <HeroSection ctaHref={ctaHref} ctaLabel={ctaLabel} />
        <InteractiveDemoSection />
        <FeaturesGrid />
        <WorkflowSection />
        <SecondaryFeaturesSection />
        <PricingSection ctaHref={ctaHref} />
        <CtaSection ctaHref={ctaHref} ctaLabel={ctaLabel} />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
