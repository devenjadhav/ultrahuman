import type {
  Account,
  Contact,
  Draft,
  Label,
  Message,
  Modifier,
} from '@ultrahuman/core';
export type {
  Account,
  Attachment,
  Contact,
  Draft,
  DraftShareState,
  DraftShareResponse,
  ShareDraftRequest,
  EmailAddress,
  Label,
  ListId,
  ListPage,
  Message,
  Modifier,
  QueuedModifier,
  ServerEvent,
  Snippet,
  SplitInbox,
  SplitRule,
  SyncStatus,
  Thread,
  ThreadMeta,
} from '@ultrahuman/core';

export interface MailPage {
  ids: string[];
  next?: string;
}
export interface HistoryPage extends MailPage {
  historyId: string;
}
export interface ReplayContext {
  draft?: Draft;
  parent?: Message;
  key: string;
  beginOneClick?: () => void;
  retry?: boolean;
  attachment: (messageId: string, id: string) => Promise<string>;
}
export interface ReplayResult {
  actionUrl?: string;
  label?: Label;
  providerDraftId?: string;
  message?: { id: string; threadId: string };
}
export interface MailProvider {
  aliases?(): Promise<import('@ultrahuman/core').Alias[]>;
  patchAlias?(
    email: string,
    patch: Partial<import('@ultrahuman/core').Alias>,
  ): Promise<import('@ultrahuman/core').Alias>;
  vacation?(
    settings?: import('@ultrahuman/core').VacationSettings,
  ): Promise<import('@ultrahuman/core').VacationSettings>;
  renameLabel?(id: string, name: string): Promise<Label>;
  draftId?(message: Message): Promise<string | undefined>;
  profile(): Promise<string>;
  labels(): Promise<Label[]>;
  list(page?: string, query?: string): Promise<MailPage>;
  history(start: string, page?: string): Promise<HistoryPage>;
  threads(ids: string[], full?: boolean): Promise<Map<string, Message[]>>;
  replay(modifier: Modifier, context: ReplayContext): Promise<ReplayResult>;
  contacts(): AsyncIterable<Partial<Contact> & { email: string }>;
  download(
    messageId: string,
    attachmentId: string,
    file: string,
  ): Promise<void>;
}
export type ProviderFactory = (account: Account) => MailProvider;
export class Fault extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}
