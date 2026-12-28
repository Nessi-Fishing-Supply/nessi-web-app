/**
 * The buttons an order page shows for one stage, and how loud each is. The status functions name
 * one `primary` action and quieter `secondary` ones; this keeps that promise on the page: exactly
 * one filled primary button when the member has a move, and every other action quiet (the DS
 * ghost button). A shipped order used to show three filled buttons, two of them orange.
 */

export type ActionEmphasis = 'primary' | 'secondary';

export function orderActionButtons<A extends string>(view: {
  primary: A | null;
  secondary: A[];
}): { action: A; emphasis: ActionEmphasis }[] {
  const buttons: { action: A; emphasis: ActionEmphasis }[] = [];
  if (view.primary) buttons.push({ action: view.primary, emphasis: 'primary' });
  for (const action of view.secondary) {
    if (action === view.primary || buttons.some((b) => b.action === action)) continue;
    buttons.push({ action, emphasis: 'secondary' });
  }
  return buttons;
}

/** The DS Button variant for each emphasis: the green Primary, and the outlined Ghost. */
export const EMPHASIS_VARIANT = {
  primary: 'primary',
  secondary: 'ghost',
} as const satisfies Record<ActionEmphasis, 'primary' | 'ghost'>;
