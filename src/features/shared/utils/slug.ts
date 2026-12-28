export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '') // "Kyle's" → "kyles", not "kyle-s" (audit SS-P1)
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}
