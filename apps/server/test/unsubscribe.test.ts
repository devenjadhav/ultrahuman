import { EventEmitter } from 'node:events';
import { describe, it, expect, vi } from 'vitest';
import { Gmail } from '../src/gmail.js';
import type { Account, Message, ReplayContext } from '../src/types.js';

const { post, resolveHost } = vi.hoisted(() => ({
  post: vi.fn(),
  resolveHost: vi.fn(),
}));
vi.mock('node:https', () => ({ request: post }));
vi.mock('node:dns/promises', () => ({ lookup: resolveHost }));
const gmail = new Gmail(
  { id: 'account', email: 'me@example.org' } as Account,
  async () => 'unused',
  '',
);
const action = {
  type: 'unsubscribe',
  accountId: 'account',
  messageId: 'm',
  threadId: 't',
} as const;
const context = (fields: Partial<Message>): ReplayContext => ({
  key: 'op',
  retry: false,
  parent: fields as Message,
  attachment: async () => '',
});

describe('unsubscribe replay', () => {
  it('posts the RFC 8058 form only after recording its delivery attempt', async () => {
    resolveHost.mockResolvedValue({ address: '93.184.216.34' });
    const begin = vi.fn();
    const end = vi.fn();
    post.mockImplementation((_url, options, respond) => {
      expect(begin).toHaveBeenCalledOnce();
      expect(options.method).toBe('POST');
      const req = Object.assign(new EventEmitter(), { end });
      end.mockImplementation(() =>
        respond({ statusCode: 200, destroy: () => {} }),
      );
      return req;
    });
    const ctx = context({
      listUnsubscribe: '<https://example.org/unsub>',
      listUnsubscribePost: 'List-Unsubscribe=One-Click',
    });
    await gmail.replay(action, { ...ctx, beginOneClick: begin });
    expect(end).toHaveBeenCalledWith('List-Unsubscribe=One-Click');
  });
  it('returns ordinary unsubscribe links for a user gesture', async () => {
    const ctx = context({
      bodyHtml: '<a href="https://example.org/manage">Manage preferences</a>',
    });
    expect(await gmail.replay(action, ctx)).toEqual({
      actionUrl: 'https://example.org/manage',
    });
  });
  it('uses the stable operation message id to avoid duplicate mailto sends', async () => {
    const recent = vi
      .spyOn(gmail, 'list')
      .mockResolvedValueOnce({ ids: ['sent'], next: undefined });
    try {
      await gmail.replay(action, {
        ...context({ listUnsubscribe: '<mailto:remove@example.org>' }),
        retry: true,
      });
      expect(recent).toHaveBeenCalledWith(
        undefined,
        expect.stringMatching(/^in:sent rfc822msgid:</),
      );
    } finally {
      recent.mockRestore();
    }
  });
});
