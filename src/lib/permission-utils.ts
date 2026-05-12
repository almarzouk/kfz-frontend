/**
 * Check whether a user's permissions array contains a specific action
 * for a given section. The permission string format is "section.action".
 */
export function hasPermission(
  permissions: string[] | undefined | null,
  section: string,
  action: string,
): boolean {
  if (!permissions) return false;
  return permissions.includes(`${section}.${action}`);
}

/**
 * Check if the user's role is allowed to view financial data.
 */
export function canViewFinancials(role: string | undefined): boolean {
  if (!role) return false;
  return ['owner', 'admin', 'buchhalter'].includes(role);
}
