import { create } from 'zustand';

export type PreviewRole =
  | 'super-admin'
  | 'admin'
  | 'werkstattleiter'
  | 'mechaniker'
  | 'empfang'
  | 'buchhalter'
  | 'kunde';

export const ROLE_LABELS: Record<PreviewRole | string, string> = {
  'super-admin': 'Super-Admin',
  admin: 'Admin',
  owner: 'Inhaber',
  werkstattleiter: 'Werkstattleiter',
  mechaniker: 'Mechaniker',
  empfang: 'Empfang',
  buchhalter: 'Buchhalter',
  kunde: 'Kunde',
};

interface RoleViewState {
  previewRole: PreviewRole | null;
  setPreviewRole: (role: PreviewRole | null) => void;
}

export const useRoleViewStore = create<RoleViewState>((set) => ({
  previewRole: null,
  setPreviewRole: (role) => set({ previewRole: role }),
}));

const BYPASS_ROLES = ['super-admin', 'admin', 'owner'];

/**
 * Whether a given role combination can view a section.
 * If previewRole is set, it overrides the user's actual role for the check.
 */
export function canViewSection(
  previewRole: PreviewRole | null,
  userRole: string | undefined,
  section: string,
  permissions: string[],
): boolean {
  const effectiveRole = previewRole ?? userRole ?? '';

  if (BYPASS_ROLES.includes(effectiveRole)) return true;
  if (section === 'dashboard') return true;

  // In preview mode we don't have real permissions, allow all for preview
  if (previewRole) return true;

  return permissions.some((p) => p.startsWith(`${section}.`));
}

/**
 * Whether a role can view financial data.
 */
export function canViewFinancials(role: string | undefined): boolean {
  if (!role) return false;
  return ['owner', 'admin', 'buchhalter', 'super-admin'].includes(role);
}
