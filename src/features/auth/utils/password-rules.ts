/**
 * The password policy as a checklist. The same four rules are enforced by `passwordSchema`
 * (client) and `validateRegisterInput` (server); this is only how they are shown.
 */
export const PASSWORD_RULES = [
  { id: 'length', label: '8 or more characters', test: (p: string) => p.length >= 8 },
  { id: 'upper', label: 'An uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'A lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { id: 'number', label: 'A number', test: (p: string) => /\d/.test(p) },
] as const;

export function passwordRuleStatus(password: string) {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(password),
  }));
}
