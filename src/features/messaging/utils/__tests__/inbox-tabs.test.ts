import { describe, expect, it } from 'vitest';
import { inboxTabs } from '../inbox-tabs';

describe('inboxTabs (audit SB-P6)', () => {
  it('names tabs for what a member is looking for', () => {
    expect(inboxTabs([]).map((t) => t.label)).toEqual(['All', 'Questions', 'Offers', 'People']);
  });

  it('shows Requests only to a member who has a custom request', () => {
    expect(inboxTabs([{ type: 'custom_request' }]).map((t) => t.label)).toContain('Requests');
  });

  it('never uses the internal names', () => {
    const labels = inboxTabs([{ type: 'custom_request' }]).map((t) => t.label);
    expect(labels).not.toContain('Custom');
    expect(labels).not.toContain('Direct');
  });
});
