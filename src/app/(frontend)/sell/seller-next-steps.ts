import { countLabel } from '@/features/shared/utils/format';

export type SellerNextStep = { id: 'ship' | 'draft'; label: string; href: string };

/**
 * What a signed-in seller has waiting, in the order it matters: sales to ship (a buyer is
 * waiting), then the draft they touched last.
 */
export function sellerNextSteps({
  toShip,
  drafts,
}: {
  toShip: number;
  drafts: { id: string; title: string | null; updated_at: string | null }[];
}): SellerNextStep[] {
  const steps: SellerNextStep[] = [];
  if (toShip > 0) {
    steps.push({
      id: 'ship',
      label: `${countLabel(toShip, 'sale')} to ship`,
      href: '/dashboard/sales',
    });
  }
  const latest = [...drafts].sort(
    (a, b) => new Date(b.updated_at ?? 0).getTime() - new Date(a.updated_at ?? 0).getTime(),
  )[0];
  if (latest) {
    const title = latest.title?.trim();
    steps.push({
      id: 'draft',
      label: title ? `Finish Your Draft: ${title}` : 'Finish Your Draft',
      href: `/dashboard/listings/new?draftId=${latest.id}`,
    });
  }
  return steps;
}
