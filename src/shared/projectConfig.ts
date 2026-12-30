export type ProjectConfig = Readonly<{ url: string; publishableKey: string }>;
export type AppConfig =
  | Readonly<{ mode: 'database'; project: ProjectConfig }>
  | Readonly<{ mode: 'error'; message: string }>;

export function parseProjectConfig(values: Readonly<Record<string, unknown>>): AppConfig {
  if (values.VITE_APP_MODE && values.VITE_APP_MODE !== 'database')
    return {
      mode: 'error',
      message: 'Sample mode is no longer available. Configure the reporting database to continue.',
    };
  const urlValue = values.VITE_SUPABASE_URL;
  const key = values.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (
    typeof urlValue !== 'string' ||
    typeof key !== 'string' ||
    !key.startsWith('sb_publishable_')
  ) {
    return {
      mode: 'error',
      message:
        'The database connection is incomplete. Use the project URL and publishable key from the setup file.',
    };
  }
  try {
    const url = new URL(urlValue);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/' ||
      (!local && (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co'))) ||
      (local && !['http:', 'https:'].includes(url.protocol))
    )
      throw new Error('Invalid project address');
    return { mode: 'database', project: { url: url.origin, publishableKey: key } };
  } catch {
    return { mode: 'error', message: 'Use the Supabase project API URL from the setup file.' };
  }
}

export function appConfig(): AppConfig {
  return parseProjectConfig(import.meta.env);
}
