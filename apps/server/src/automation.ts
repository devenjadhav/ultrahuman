import type {
  ArchivePolicy,
  AutoLabelDefinition,
  Label,
  Message,
} from '@ultrahuman/core';
const groups: Record<string, Record<string, string>> = {
  Notifications: {
    security_signin: 'inbox',
    fraud_account_alerts: 'inbox',
    payments_bills: 'inbox',
    renewals_expiries: 'inbox',
    tax_legal_documents: 'inbox',
    out_for_delivery_problems: 'inbox',
    invites_schedule_changes: 'inbox',
    appointments_tripday: 'inbox',
    reviews_mentions_assignments: 'inbox',
    incidents_failures: 'inbox',
    sign_complete_requests: 'inbox',
    health_care_messages: 'inbox',
    civic_notices_deadlines: 'inbox',
    recalls_safety: 'inbox',
    account_closures_data_export: 'inbox',
    voicemail_fax: 'inbox',
    receipts_statements: 'archive',
    order_tracking_updates: 'archive',
    bookings_itineraries_rsvps: 'archive',
    activity_shares_digests: 'archive',
    social_likes_vanity: 'archive',
    social_requests_dms: 'archive',
    service_maintenance_updates: 'inbox',
    account_profile_changes: 'archive',
    claims_benefits_records: 'inbox',
    surveys_feedback: 'archive',
    ticket_status_autoreplies: 'inbox',
    everything_else: 'archive',
  },
  News: {
    subscriptions_paid: 'inbox',
    newsletters_you_open: 'inbox',
    breaking_market_alerts: 'archive',
    digests_feeds: 'archive',
    everything_else: 'archive',
  },
  Promotions: {
    expiring_wishlist_offers: 'inbox',
    recruiter_outreach: 'inbox',
    sales_marketing: 'archive',
    cold_sales_sdr: 'archive',
    partnership_pr_outreach: 'archive',
    fundraising_political: 'archive',
    everything_else: 'archive',
  },
};

export function arrivalActions(
  messages: Message[],
  labels: Label[],
  rules: AutoLabelDefinition[],
  policy?: ArchivePolicy,
) {
  const add = new Set<string>(),
    remove = new Set<string>();
  const names = new Map(labels.map((l) => [l.id, l.name.toLowerCase()]));
  const hasSender = (patterns: string[], email: string) =>
    patterns.some((pattern) => {
      const p = pattern.trim().toLowerCase();
      return email === p || email.endsWith('@' + p);
    });
  let archive = false;
  for (const m of messages) {
    const current = new Set(m.labelIds);
    for (const rule of rules) {
      if (!rule.enabled || !rule.conditions.some((c) => !c.exclude)) continue;
      const matched = rule.conditions.every((c) => {
        const value = c.value.trim().toLowerCase();
        const hit =
          c.type === 'Label'
            ? [...current].some(
                (id) => id.toLowerCase() === value || names.get(id) === value,
              )
            : c.type === 'Subject'
              ? m.subject.toLowerCase().includes(value)
              : (c.type === 'From'
                  ? [m.from]
                  : [...m.to, ...m.cc, ...m.bcc]
                ).some((p) => hasSender([value], p.email.toLowerCase()));
        return c.exclude ? !hit : hit;
      });
      if (matched) {
        add.add(rule.providerLabelId);
        current.add(rule.providerLabelId);
        if (rule.alwaysMoveToOther) remove.add('IMPORTANT');
      }
    }
    const email = m.from.email.toLowerCase();
    if (!policy || !current.has('INBOX') || hasSender(policy.never, email))
      continue;
    const tags = new Set(
      [...current]
        .flatMap((id) => [id.toLowerCase(), names.get(id) ?? ''])
        .map((s) => (s.split('/').at(-1) ?? s).replace(/\s+/g, '_')),
    );
    const category = current.has('CATEGORY_PROMOTIONS')
      ? 'Promotions'
      : current.has('CATEGORY_UPDATES')
        ? 'Notifications'
        : undefined;
    const grouped = Object.entries(groups).some(([group, actions]) => {
      if (!policy.enabled[group]) return false;
      const sub =
        Object.keys(actions).find((id) => tags.has(id)) ??
        (group === category ? 'everything_else' : undefined);
      return (
        sub && (policy.actions[group + ':' + sub] ?? actions[sub]) === 'archive'
      );
    });
    if (
      hasSender(policy.always, email) ||
      policy.labels.some((l) => current.has(l) || tags.has(l.toLowerCase())) ||
      grouped
    )
      archive = true;
  }
  if (archive) remove.add('INBOX');
  return {
    add: [...add],
    remove: [...remove],
    digest: archive && !!policy?.digest,
  };
}
