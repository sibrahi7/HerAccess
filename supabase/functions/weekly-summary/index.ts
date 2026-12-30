import { createWeeklySummaryHandler } from './core.ts';

Deno.serve(
  createWeeklySummaryHandler(
    {
      serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      resendApiKey: Deno.env.get('RESEND_API_KEY') ?? '',
      from: Deno.env.get('WEEKLY_EMAIL_FROM') ?? '',
      to: Deno.env.get('WEEKLY_EMAIL_TO') ?? '',
      replyTo: Deno.env.get('WEEKLY_EMAIL_REPLY_TO') ?? '',
      dashboardUrl: Deno.env.get('STAFF_DASHBOARD_URL') ?? '',
      scheduledEnabled: Deno.env.get('WEEKLY_EMAIL_ENABLED') === 'true',
      environment:
        Deno.env.get('WEEKLY_EMAIL_ENVIRONMENT') === 'production' ? 'production' : 'development',
    },
    { fetch: globalThis.fetch, now: () => new Date() },
  ),
);
