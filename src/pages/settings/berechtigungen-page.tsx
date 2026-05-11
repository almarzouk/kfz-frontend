import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Loader2, Shield, Plus, Trash2, Save, Crown, ShieldCheck, Wrench,
  HardHat, PhoneCall, Calculator, UserCircle, Lock, Info,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';

/* ─── Types ──────────────────────────────────────────────────────────────── */
interface RoleItem {
  id: number;
  name: string;
  permissions: string[];
}

interface PermGroup {
  module: string;
  permissions: { id: number; name: string }[];
}

function parsePermissionName(name: string): { module: string; action: string } {
  if (name.includes('.')) {
    const [module, ...rest] = name.split('.');
    return { module, action: rest.join('_') };
  }
  const [module, ...rest] = name.split(' ');
  return { module, action: rest.join('_') };
}

function normalizePermissionGroups(input: PermGroup[]): PermGroup[] {
  const grouped = new Map<string, { id: number; name: string }[]>();

  input.forEach((group) => {
    group.permissions.forEach((perm) => {
      const { module } = parsePermissionName(perm.name);
      const existing = grouped.get(module) ?? [];
      if (!existing.some((p) => p.id === perm.id)) {
        existing.push(perm);
      }
      grouped.set(module, existing);
    });
  });

  return Array.from(grouped.entries())
    .map(([module, permissions]) => ({
      module,
      permissions: permissions.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => moduleLabel(a.module).localeCompare(moduleLabel(b.module)));
}

/* ─── Role visual config ────────────────────────────────────────────────── */
const ROLE_CONFIG: Record<string, {
  label: string;
  icon: React.ElementType;
  color: string;          // Tailwind bg+text classes for selected/badge
  ring: string;           // border ring for selected card
  iconBg: string;         // icon background circle
}> = {
  'super-admin': {
    label: 'Super Admin',
    icon: Crown,
    color:   'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300',
    ring:    'border-red-400 dark:border-red-600',
    iconBg:  'bg-red-100 dark:bg-red-900 text-red-600 dark:text-red-300',
  },
  admin: {
    label: 'Administrator',
    icon: ShieldCheck,
    color:   'bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300',
    ring:    'border-orange-400 dark:border-orange-600',
    iconBg:  'bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-300',
  },
  werkstattleiter: {
    label: 'Werkstattleiter',
    icon: Wrench,
    color:   'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300',
    ring:    'border-blue-400 dark:border-blue-600',
    iconBg:  'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300',
  },
  mechaniker: {
    label: 'Mechaniker',
    icon: HardHat,
    color:   'bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300',
    ring:    'border-green-400 dark:border-green-600',
    iconBg:  'bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-300',
  },
  empfang: {
    label: 'Empfang',
    icon: PhoneCall,
    color:   'bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300',
    ring:    'border-purple-400 dark:border-purple-600',
    iconBg:  'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300',
  },
  buchhalter: {
    label: 'Buchhalter',
    icon: Calculator,
    color:   'bg-yellow-50 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-300',
    ring:    'border-yellow-400 dark:border-yellow-600',
    iconBg:  'bg-yellow-100 dark:bg-yellow-900 text-yellow-600 dark:text-yellow-400',
  },
  kunde: {
    label: 'Kunde',
    icon: UserCircle,
    color:   'bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300',
    ring:    'border-gray-400 dark:border-gray-600',
    iconBg:  'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400',
  },
};

function getRoleConfig(name: string) {
  return ROLE_CONFIG[name] ?? {
    label: name.charAt(0).toUpperCase() + name.slice(1),
    icon: Shield,
    color:   'bg-muted text-foreground',
    ring:    'border-primary',
    iconBg:  'bg-muted text-muted-foreground',
  };
}

/* ─── Module display names + icons ─────────────────────────────────────── */
const MODULE_LABELS: Record<string, string> = {
  dashboard:           'Dashboard',
  kunden:              'Kunden',
  fahrzeuge:           'Fahrzeuge',
  auftraege:           'Aufträge',
  termine:             'Termine',
  mitarbeiter:         'Mitarbeiter',
  zeiterfassung:       'Zeiterfassung',
  urlaub:              'Urlaub & Krankmeldung',
  ersatzteile:         'Ersatzteile',
  lieferanten:         'Lieferanten',
  abonnements:         'Abonnements',
  reifenlagerung:      'Reifenlagerung',
  lager:               'Lager',
  kostenvoranschlaege: 'Kostenvoranschläge',
  rechnungen:          'Rechnungen',
  zahlungen:           'Zahlungen',
  mahnungen:           'Mahnungen',
  arbeitszeiten:       'Arbeitszeiten',
  berichte:            'Berichte',
  dokumente:           'Dokumente',
  einstellungen:       'Einstellungen',
  aktivitaetsprotokoll:'Aktivitätsprotokoll',
  aktivitaetslog:      'Aktivitätslog',
  benachrichtigungen:  'Benachrichtigungen',
  benutzer:            'Benutzer',
  rollen:              'Rollen',
  berechtigungen:      'Berechtigungen',
  marken:              'Marken',
  modelle:             'Modelle',
};

const PERM_LABELS: Record<string, string> = {
  anzeigen:       'Anzeigen',
  erstellen:      'Erstellen',
  bearbeiten:     'Bearbeiten',
  loeschen:       'Löschen',
  verwalten:      'Verwalten',
  hochladen:      'Hochladen',
  senden:         'Senden',
  status_aendern: 'Status ändern',
  genehmigen:     'Genehmigen',
  ablehnen:       'Ablehnen',
  einstempeln:    'Einstempeln',
  ausstempeln:    'Ausstempeln',
  nutzung_buchen: 'Nutzung buchen',
  abwesenheiten_verwalten: 'Abwesenheiten verwalten',
  eigene:         'Eigene',
  alle_anzeigen:  'Alle anzeigen',
};

/* ─── Non-editable roles ─────────────────────────────────────────────────── */
const PROTECTED_ROLES = ['super-admin'];

function moduleLabel(module: string) {
  return MODULE_LABELS[module] ?? module.charAt(0).toUpperCase() + module.slice(1);
}

/* ─── RoleCard component ─────────────────────────────────────────────────── */
function RoleCard({
  role, selected, onSelect, onDelete,
}: {
  role: RoleItem;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const cfg = getRoleConfig(role.name);
  const Icon = cfg.icon;
  const isProtected = PROTECTED_ROLES.includes(role.name) || role.name === 'admin';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group w-full flex items-center gap-3 rounded-xl border-2 px-3 py-3 text-left transition-all duration-150 ${
        selected
          ? `${cfg.color} ${cfg.ring} shadow-sm`
          : 'border-transparent bg-muted/40 hover:bg-muted hover:border-muted-foreground/20'
      }`}
    >
      {/* Icon */}
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${selected ? cfg.iconBg : 'bg-background'}`}>
        <Icon className="h-4 w-4" />
      </span>

      {/* Text */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{cfg.label}</p>
        <p className="text-xs text-muted-foreground">{role.permissions.length} Berechtigungen</p>
      </div>

      {/* Delete */}
      {!isProtected && (
        <span
          role="button"
          tabIndex={0}
          onClick={e => { e.stopPropagation(); onDelete(); }}
          onKeyDown={e => e.key === 'Enter' && onDelete()}
          className="ml-auto opacity-0 group-hover:opacity-100 rounded p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  );
}

/* ══════════════════════════════════════════════════════════════════════════ */
export default function BerechtigungenPage() {
  const { user } = useAuthStore();
  const isSuperAdmin = user?.roles?.includes('super-admin') ?? false;

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [groups, setGroups] = useState<PermGroup[]>([]);
  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [showNewRole, setShowNewRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [creatingRole, setCreatingRole] = useState(false);

  /* Load roles & permissions once */
  useEffect(() => {
    Promise.all([api.get('/roles'), api.get('/permissions')]).then(([r, p]) => {
      const roleList: RoleItem[] = r.data;
      setRoles(roleList);
      setGroups(normalizePermissionGroups(p.data));
      if (roleList.length > 0) selectRole(roleList[0]);
    }).catch(() => {
      toast.error('Fehler beim Laden der Berechtigungen.');
    }).finally(() => setLoadingRoles(false));
  }, []);

  const selectRole = useCallback((role: RoleItem) => {
    setSelectedRole(role);
    setChecked(new Set(role.permissions));
    setDirty(false);
  }, []);

  const toggle = (permName: string) => {
    if (!isSuperAdmin) return; // only super-admin can edit permissions
    if (selectedRole && PROTECTED_ROLES.includes(selectedRole.name)) return;
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(permName)) next.delete(permName);
      else next.add(permName);
      return next;
    });
    setDirty(true);
  };

  const toggleModule = (group: PermGroup) => {
    if (!isSuperAdmin) return; // only super-admin can edit permissions
    if (selectedRole && PROTECTED_ROLES.includes(selectedRole.name)) return;
    const names = group.permissions.map(p => p.name);
    const allChecked = names.every(n => checked.has(n));
    setChecked(prev => {
      const next = new Set(prev);
      if (allChecked) names.forEach(n => next.delete(n));
      else names.forEach(n => next.add(n));
      return next;
    });
    setDirty(true);
  };

  const handleSave = async () => {
    if (!selectedRole) return;
    setSaving(true);
    try {
      const res = await api.put(`/roles/${selectedRole.id}/permissions`, {
        permissions: Array.from(checked),
      });
      const updated: RoleItem = { id: res.data.id, name: res.data.name, permissions: res.data.permissions };
      setRoles(prev => prev.map(r => r.id === updated.id ? updated : r));
      setSelectedRole(updated);
      setDirty(false);
      toast.success('Berechtigungen gespeichert.');
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async () => {
    if (!newRoleName.trim()) return;
    setCreatingRole(true);
    try {
      const res = await api.post('/roles', { name: newRoleName.trim() });
      const created: RoleItem = { id: res.data.id, name: res.data.name, permissions: res.data.permissions };
      setRoles(prev => [...prev, created]);
      setShowNewRole(false);
      setNewRoleName('');
      selectRole(created);
      toast.success(`Rolle "${created.name}" erstellt.`);
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Fehler beim Erstellen.');
    } finally {
      setCreatingRole(false);
    }
  };

  const handleDeleteRole = async (role: RoleItem) => {
    if (!confirm(`Rolle "${role.name}" wirklich löschen?`)) return;
    try {
      await api.delete(`/roles/${role.id}`);
      const remaining = roles.filter(r => r.id !== role.id);
      setRoles(remaining);
      if (selectedRole?.id === role.id) {
        if (remaining.length > 0) selectRole(remaining[0]);
        else { setSelectedRole(null); setChecked(new Set()); }
      }
      toast.success('Rolle gelöscht.');
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Fehler beim Löschen.');
    }
  };

  if (loadingRoles) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isProtected = selectedRole ? PROTECTED_ROLES.includes(selectedRole.name) : false;
  // Non-super-admin can never edit permissions (read-only)
  const isReadOnly = !isSuperAdmin || isProtected;
  const selectedCfg = selectedRole ? getRoleConfig(selectedRole.name) : null;
  const SelectedIcon = selectedCfg?.icon ?? Shield;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Berechtigungen</h1>
            <p className="text-sm text-muted-foreground">
              {isSuperAdmin ? 'Rollen und Zugriffsrechte verwalten' : 'Übersicht der Rollen und Zugriffsrechte'}
            </p>
          </div>
        </div>
        {isSuperAdmin && (
          <div className="flex items-center gap-2">
            {dirty && !isProtected && (
              <Button onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Speichern
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowNewRole(true)}>
              <Plus className="h-4 w-4 mr-2" /> Neue Rolle
            </Button>
          </div>
        )}
      </div>

      {/* Read-only notice for non-super-admin */}
      {!isSuperAdmin && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40 px-4 py-3">
          <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">Berechtigungen werden zentral verwaltet</p>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
              Die Rollen und Zugriffsrechte werden ausschließlich vom Plattform-Administrator verwaltet.
              Sie können die aktuellen Rollenkonfigurationen hier einsehen.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        {/* ── Left: Role cards ── */}
        <div className="space-y-2">
          <p className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Rollen ({roles.length})
          </p>
          {roles.map(role => (
            <RoleCard
              key={role.id}
              role={role}
              selected={selectedRole?.id === role.id}
              onSelect={() => {
                if (dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
                selectRole(role);
              }}
              onDelete={() => handleDeleteRole(role)}
            />
          ))}
        </div>

        {/* ── Right: Permission matrix ── */}
        {selectedRole && selectedCfg ? (
          <div className="space-y-4">
            {/* Role header bar */}
            <div className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 ${selectedCfg.color} ${selectedCfg.ring}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${selectedCfg.iconBg}`}>
                <SelectedIcon className="h-5 w-5" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{selectedCfg.label}</p>
                <p className="text-xs opacity-70">{checked.size} von {groups.reduce((s, g) => s + g.permissions.length, 0)} Berechtigungen aktiv</p>
              </div>
              {isReadOnly && (
                <span className="flex items-center gap-1 rounded-md border border-current/30 px-2 py-0.5 text-xs opacity-70">
                  <Lock className="h-3 w-3" /> Schreibgeschützt
                </span>
              )}
              {dirty && !isReadOnly && (
                <span className="rounded-md bg-orange-100 dark:bg-orange-900 px-2 py-0.5 text-xs text-orange-700 dark:text-orange-300 font-medium">
                  Nicht gespeichert
                </span>
              )}
            </div>

            {/* ── Permission cards – one per module ── */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map(group => {
                const names = group.permissions.map(p => p.name);
                const activeCount = names.filter(n => checked.has(n)).length;
                const allCheckedInGroup = activeCount === names.length;
                const someChecked = activeCount > 0;

                return (
                  <Card key={group.module} className="overflow-hidden">
                    {/* Card header: module name + "select all" checkbox */}
                    <CardHeader className="p-0">
                      <div className={`flex items-center gap-2 px-4 py-3 border-b ${
                        activeCount > 0
                          ? 'bg-primary/5 border-primary/20'
                          : 'bg-muted/40'
                      }`}>
                        <Checkbox
                          id={`module-${group.module}`}
                          checked={allCheckedInGroup}
                          data-state={
                            someChecked && !allCheckedInGroup
                              ? 'indeterminate'
                              : allCheckedInGroup
                              ? 'checked'
                              : 'unchecked'
                          }
                          onCheckedChange={() => toggleModule(group)}
                          disabled={isReadOnly}
                        />
                        <label
                          htmlFor={`module-${group.module}`}
                          className={`flex-1 text-sm font-semibold leading-none ${
                            isReadOnly ? 'cursor-default' : 'cursor-pointer'
                          }`}
                        >
                          {moduleLabel(group.module)}
                        </label>
                        <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                          activeCount > 0
                            ? 'bg-primary/10 text-primary'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {activeCount}/{names.length}
                        </span>
                      </div>
                    </CardHeader>

                    {/* Individual permissions */}
                    <CardContent className="p-3">
                      <div className="space-y-0">
                        {group.permissions.map((perm, i) => {
                          const { action } = parsePermissionName(perm.name);
                          const label = PERM_LABELS[action] ?? action.replaceAll('_', ' ');
                          const isActive = checked.has(perm.name);
                          return (
                            <label
                              key={perm.id}
                              htmlFor={`perm-${perm.id}`}
                              className={`flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors ${
                                isReadOnly
                                  ? 'cursor-default'
                                  : 'cursor-pointer hover:bg-muted/60'
                              } ${
                                i < group.permissions.length - 1
                                  ? 'border-b border-muted/50'
                                  : ''
                              }`}
                            >
                              <Checkbox
                                id={`perm-${perm.id}`}
                                checked={isActive}
                                onCheckedChange={() => toggle(perm.name)}
                                disabled={isReadOnly}
                              />
                              <span className={`text-sm leading-none select-none ${
                                isActive
                                  ? 'text-foreground font-medium'
                                  : 'text-muted-foreground'
                              }`}>
                                {label}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {!isReadOnly && (
              <div className="flex justify-end pt-2">
                <Button onClick={handleSave} disabled={!dirty || saving}>
                  {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  Änderungen speichern
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed min-h-[300px] text-muted-foreground gap-3">
            <Shield className="h-10 w-10 opacity-20" />
            <p className="text-sm">Bitte eine Rolle auswählen.</p>
          </div>
        )}
      </div>

      {/* New Role Dialog */}
      <Dialog open={showNewRole} onOpenChange={setShowNewRole}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Neue Rolle erstellen</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input
                value={newRoleName}
                onChange={e => setNewRoleName(e.target.value)}
                placeholder="z.B. lagerist"
                onKeyDown={e => e.key === 'Enter' && handleCreateRole()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewRole(false)}>Abbrechen</Button>
            <Button onClick={handleCreateRole} disabled={!newRoleName.trim() || creatingRole}>
              {creatingRole && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Erstellen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
