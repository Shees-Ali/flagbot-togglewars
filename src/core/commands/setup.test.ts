import { describe, expect, it } from 'vitest';
import { fakeFlags, TEST_CONFIG, testDeps } from '../test-fakes.js';
import { setupReply } from './setup.js';

describe('setupReply', () => {
  it('says Flagbot is ready and lists the environments, marking production', async () => {
    const reply = await setupReply(testDeps());
    expect(reply.visibility).toBe('private');
    expect(reply.message.tone).toBe('success');
    expect(reply.message.title).toBe('Flagbot is ready');
    expect(reply.message.fields).toEqual([
      { label: 'dev', value: 'not production' },
      { label: 'production', value: 'production (turning on needs approval)' },
    ]);
  });

  it('warns when no environment matches the production names in config', async () => {
    const config = { ...TEST_CONFIG, productionEnvironments: ['prod'] };
    const reply = await setupReply(testDeps({ config }));
    expect(reply.message.tone).toBe('warning');
    expect(reply.message.text).toContain('FLAGBOT_PRODUCTION_ENVIRONMENTS (prod)');
  });

  it('warns when nobody can change flags', async () => {
    const config = { ...TEST_CONFIG, operators: [] };
    const reply = await setupReply(testDeps({ config }));
    expect(reply.message.text).toContain('FLAGBOT_OPERATORS is empty');
  });

  it('warns when an operator has no other approver', async () => {
    const config = { ...TEST_CONFIG, approvers: ['slack:U_ADA'] };
    const reply = await setupReply(testDeps({ config }));
    expect(reply.message.text).toContain('approver other than the requester');
  });

  it('accepts one approver who is not an operator', async () => {
    const config = { ...TEST_CONFIG, operators: ['slack:U_ADA'], approvers: ['slack:U_BO'] };
    const reply = await setupReply(testDeps({ config }));
    expect(reply.message.title).toBe('Flagbot is ready');
  });

  it('warns when the project has no environments', async () => {
    const flags = { ...fakeFlags(), listEnvironments: async () => [] };
    const reply = await setupReply(testDeps({ flags }));
    expect(reply.message.text).toContain('FLAGSMITH_PROJECT_ID');
  });

  it('reports Flagsmith being unreachable instead of failing', async () => {
    const flags = {
      ...fakeFlags(),
      listEnvironments: () => Promise.reject(new Error('Flagsmith rejected the API key')),
    };
    const reply = await setupReply(testDeps({ flags }));
    expect(reply.message.tone).toBe('danger');
    expect(reply.message.title).toBe("Couldn't reach Flagsmith");
    expect(reply.message.text).toContain('Flagsmith rejected the API key');
    expect(reply.message.text).toContain('FLAGSMITH_API_KEY');
  });
});
