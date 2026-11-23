import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Account } from './types.js';
import { Fault } from './types.js';
import type { Store } from './store.js';
import { googleEndpoints } from './endpoints.js';
const scopes = [
  'https://mail.google.com/',
  ...[
    'userinfo.email',
    'userinfo.profile',
    'gmail.settings.basic',
    'calendar',
    'contacts.readonly',
    'contacts.other.readonly',
  ].map((s) => 'https://www.googleapis.com/auth/' + s),
];
interface Tokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  expires: number;
}
export class Auth {
  private urls = googleEndpoints();
  private connecting: Promise<unknown> = Promise.resolve();
  private states = new Map<string, { verifier: string; expires: number }>();
  private attempts = new Map<
    string,
    {
      state: string;
      expires: number;
      value: import('@ultrahuman/core').AuthorizationAttempt;
    }
  >();
  attempt(id: string) {
    const item = this.attempts.get(id);
    if (!item) throw new Fault(404, 'Authorization attempt not found');
    if (item.value.status === 'waiting' && item.expires < Date.now())
      item.value = { status: 'expired' };
    return item.value;
  }
  attemptId(state: string) {
    return [...this.attempts].find(([, item]) => item.state === state)?.[0];
  }
  completeAttempt(
    id: string | undefined,
    value: import('@ultrahuman/core').AuthorizationAttempt,
  ) {
    const item = id && this.attempts.get(id);
    if (item && item.value.status === 'waiting') item.value = value;
  }
  cancelAttempt(id: string) {
    const value = this.attempt(id),
      item = this.attempts.get(id)!;
    if (value.status !== 'waiting' || !this.states.delete(item.state))
      throw new Fault(409, 'Authorization attempt already settled');
    item.value = { status: 'expired' };
  }
  async removeToken(id: string) {
    await this.refreshing.get(id)?.catch(() => {});
    await rm(this.path(id), { force: true });
  }
  private refreshing = new Map<string, Promise<string>>();
  constructor(
    readonly dir: string,
    readonly redirect: string,
    readonly store: Store,
  ) {}
  credentials() {
    const { GOOGLE_CLIENT_ID: client_id, GOOGLE_CLIENT_SECRET: client_secret } =
      process.env;
    if (!client_id || !client_secret)
      throw new Fault(503, 'Configure Google Desktop app credentials');
    return { client_id, client_secret };
  }
  start() {
    const { client_id } = this.credentials();
    for (const [id, s] of this.states)
      if (s.expires < Date.now()) this.states.delete(id);
    // Bound memory held for abandoned flows; evict the oldest pending state first.
    while (this.states.size >= 32)
      this.states.delete(this.states.keys().next().value!);
    const state = randomBytes(32).toString('base64url'),
      verifier = randomBytes(48).toString('base64url');
    this.states.set(state, { verifier, expires: Date.now() + 600000 });
    const params = new URLSearchParams({
      client_id,
      redirect_uri: this.redirect,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: scopes.join(' '),
      state,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    const attemptId = randomUUID();
    while (this.attempts.size >= 32)
      this.attempts.delete(this.attempts.keys().next().value!);
    this.attempts.set(attemptId, {
      state,
      expires: Date.now() + 600000,
      value: { status: 'waiting' },
    });
    return { attemptId, url: this.urls.authorize + '?' + params };
  }
  private async exchange(params: Record<string, string>) {
    const response = await fetch(this.urls.token, {
      method: 'POST',
      body: new URLSearchParams({ ...this.credentials(), ...params }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok)
      throw new Fault(
        response.status >= 500 ? 503 : 401,
        'Google token exchange failed',
      );
    const tokens = (await response.json()) as Tokens;
    tokens.expires = Date.now() + tokens.expires_in * 1000;
    return tokens;
  }
  private path(id: string) {
    return join(this.dir, 'tokens', id + '.json');
  }
  private async save(id: string, tokens: Tokens) {
    await mkdir(join(this.dir, 'tokens'), { recursive: true, mode: 0o700 });
    const path = this.path(id),
      tmp = path + '.' + randomUUID();
    await writeFile(tmp, JSON.stringify(tokens), { mode: 0o600, flag: 'wx' });
    await rename(tmp, path);
  }
  /** Google reported an error for this flow: retire the state so its code can never be exchanged. */
  deny(state: string): never {
    this.states.delete(state);
    throw new Fault(400, 'Google authorization was denied or failed');
  }
  async callback(state: string, code: string) {
    const pending = this.states.get(state);
    this.states.delete(state);
    if (!pending || pending.expires < Date.now() || !code)
      throw new Fault(400, 'Invalid or expired authorization');
    const tokens = await this.exchange({
      code,
      grant_type: 'authorization_code',
      code_verifier: pending.verifier,
      redirect_uri: this.redirect,
    });
    const res = await fetch(this.urls.userinfo, {
      headers: { Authorization: 'Bearer ' + tokens.access_token },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Fault(502, 'Google profile unavailable');
    const profile = (await res.json()) as {
      email: string;
      name?: string;
      picture?: string;
      verified_email: boolean;
    };
    if (!profile.verified_email || !profile.email)
      throw new Fault(403, 'Google email unverified');
    const registration = this.connecting
      .catch(() => {})
      .then(async () => {
        const all = this.store.all<Account>('accounts', ''),
          existing = all.find(
            (a) => a.email.toLowerCase() === profile.email.toLowerCase(),
          );
        const account: Account = {
          id: randomUUID(),
          provider: 'gmail',
          position: all.length,
          createdAt: Date.now(),
          ...existing,
          email: profile.email,
          displayName: profile.name ?? profile.email,
          avatarUrl: profile.picture,
          aliases: existing?.aliases ?? [
            { email: profile.email, isDefault: true, isPrimary: true },
          ],
        };
        if (!tokens.refresh_token && existing)
          tokens.refresh_token = (
            JSON.parse(await readFile(this.path(existing.id), 'utf8')) as Tokens
          ).refresh_token;
        if (!tokens.refresh_token)
          throw new Fault(401, 'Google offline access required');
        await this.save(account.id, tokens);
        this.store.put('accounts', '', account.id, account);
        return account;
      });
    this.connecting = registration;
    return registration;
  }
  token(id: string, force = false) {
    const active = this.refreshing.get(id);
    if (active) return active;
    const request = this.load(id, force).finally(() =>
      this.refreshing.delete(id),
    );
    this.refreshing.set(id, request);
    return request;
  }
  private async load(id: string, force: boolean) {
    const tokens = JSON.parse(await readFile(this.path(id), 'utf8')) as Tokens;
    if (!force && tokens.expires > Date.now() + 60000)
      return tokens.access_token;
    if (!tokens.refresh_token) throw new Fault(401, 'Reconnect Google account');
    const fresh = await this.exchange({
      refresh_token: tokens.refresh_token,
      grant_type: 'refresh_token',
    });
    await this.save(id, { ...tokens, ...fresh });
    return fresh.access_token;
  }
}
