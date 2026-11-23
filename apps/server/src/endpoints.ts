/** Read configuration when constructing a provider so independent test instances can use ephemeral ports. */
export function googleEndpoints() {
  const origin = process.env.GOOGLE_API_ORIGIN_OVERRIDE;
  const endpoint = (specific: string | undefined, fallback: string) => {
    const url = new URL(specific || fallback);
    if (origin) return new URL(url.pathname, origin).href;
    return url.href;
  };
  return {
    calendar: endpoint(
      process.env.GOOGLE_CALENDAR_API_BASE_URL,
      'https://www.googleapis.com/calendar/v3',
    ).replace(/\/$/, ''),
    gmail: endpoint(
      process.env.GMAIL_API_BASE_URL,
      'https://gmail.googleapis.com',
    ).replace(/\/$/, ''),
    batch: endpoint(
      process.env.GOOGLE_BATCH_BASE_URL,
      'https://www.googleapis.com',
    ).replace(/\/$/, ''),
    people: endpoint(
      process.env.PEOPLE_API_BASE_URL,
      'https://people.googleapis.com',
    ).replace(/\/$/, ''),
    authorize: endpoint(
      process.env.GOOGLE_OAUTH_AUTH_URL,
      'https://accounts.google.com/o/oauth2/v2/auth',
    ),
    token: endpoint(
      process.env.GOOGLE_OAUTH_TOKEN_URL,
      'https://oauth2.googleapis.com/token',
    ),
    userinfo: endpoint(
      process.env.GOOGLE_USERINFO_URL,
      'https://www.googleapis.com/oauth2/v2/userinfo',
    ),
  };
}
