// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { SYSTEM_ROLE_IDS, DEFAULT_ROLE_ID } from '../roles';

describe('SYSTEM_ROLE_IDS', () => {
  it('OWNER has the correct UUID', () => {
    expect(SYSTEM_ROLE_IDS.OWNER).toBe('11111111-1111-1111-1111-111111111101');
  });

  it('MANAGER has the correct UUID', () => {
    expect(SYSTEM_ROLE_IDS.MANAGER).toBe('11111111-1111-1111-1111-111111111102');
  });

  it('CONTRIBUTOR has the correct UUID', () => {
    expect(SYSTEM_ROLE_IDS.CONTRIBUTOR).toBe('11111111-1111-1111-1111-111111111103');
  });
});

describe('DEFAULT_ROLE_ID', () => {
  it('equals SYSTEM_ROLE_IDS.CONTRIBUTOR', () => {
    expect(DEFAULT_ROLE_ID).toBe(SYSTEM_ROLE_IDS.CONTRIBUTOR);
  });
});
