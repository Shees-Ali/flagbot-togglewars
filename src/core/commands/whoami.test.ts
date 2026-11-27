import { describe, expect, it } from 'vitest';
import type { CoreConfig } from '../types/index.js';
import { whoamiReply } from './whoami.js';

const CONFIG: CoreConfig = {
  productionEnvironments: ['production'],
  operators: ['slack:U1'],
  approvers: [],
  approvalTtlMinutes: 30,
  dashboardUrl: 'http://localhost:8000',
};

describe('whoamiReply', () => {
  it('shows the ID to paste into config and the roles, privately', () => {
    const reply = whoamiReply(CONFIG, { platform: 'slack', userId: 'U1', displayName: 'Ada' });
    expect(reply.visibility).toBe('private');
    expect(reply.message.fields).toEqual([
      { label: 'ID', value: 'slack:U1' },
      { label: 'Operator', value: 'yes' },
      { label: 'Approver', value: 'no' },
    ]);
  });
});
