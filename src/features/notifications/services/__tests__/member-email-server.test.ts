import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn() }));

import { createAdminClient } from '@/libs/supabase/admin';
import { sendEmail } from '@/features/email/services/send-email';
import { sendMemberEmail } from '../member-email-server';

const send = () =>
  sendMemberEmail({
    memberId: 'm1',
    category: 'order_updates',
    subject: 'Hi',
    html: '<p>Hi</p>',
    to: 'm1@nessi.test',
  });

describe('sendMemberEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: { notification_preferences: null } }),
    };
    vi.mocked(createAdminClient).mockReturnValue({ from: () => chain } as never);
  });

  it('reports sent when the provider accepts the message', async () => {
    vi.mocked(sendEmail).mockResolvedValue({ data: { id: 'e1' }, error: null } as never);
    expect(await send()).toBe(true);
  });

  it('reports not sent, and logs, when the provider refuses without throwing', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(sendEmail).mockResolvedValue({ data: null, error: { message: 'bad key' } } as never);
    expect(await send()).toBe(false);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it('never throws when the provider is missing', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(sendEmail).mockRejectedValue(new Error('RESEND_API_KEY is not set'));
    expect(await send()).toBe(false);
    errors.mockRestore();
  });
});
