import type { EmailTemplate } from '../types';
import { escapeHtml } from './utils';
import { emailLayout } from './layout';

interface ProblemReportedParams {
  orderId: string;
  disputeId: string;
  listingTitle: string;
  reasonLabel: string;
  description: string;
  buyerEmail: string;
}

/**
 * To the support mailbox, when a buyer reports a problem with an order. There is no admin queue:
 * this email and the `order_disputes` row are how the team learns of it, and resolution (refund
 * or release) is done by hand. See src/features/orders/CLAUDE.md, "Problem reports".
 */
export function problemReported({
  orderId,
  disputeId,
  listingTitle,
  reasonLabel,
  description,
  buyerEmail,
}: ProblemReportedParams): EmailTemplate {
  const safeTitle = escapeHtml(listingTitle);
  const row = (label: string, value: string) =>
    `<tr><td style="padding: 4px 16px 4px 0; color: #6b7280; font-size: 14px;">${label}</td><td style="padding: 4px 0; color: #111827; font-size: 14px;">${value}</td></tr>`;

  const body = `
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 20px; font-weight: 700; line-height: 1.3;">Problem Reported: ${safeTitle}</h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      The order is frozen (status and escrow <strong>disputed</strong>); no release will run until it is resolved by hand.
    </p>
    <table cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 16px;">
      ${row('Reason', escapeHtml(reasonLabel))}
      ${row('Buyer', escapeHtml(buyerEmail))}
      ${row('Order', escapeHtml(orderId))}
      ${row('Dispute', escapeHtml(disputeId))}
    </table>
    <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(description)}</p>
  `;

  return {
    subject: `Problem reported — ${reasonLabel} — ${listingTitle}`,
    html: emailLayout(body),
  };
}
