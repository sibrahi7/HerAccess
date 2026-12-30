import { loadEnv } from 'vite';

const env = loadEnv('development', process.cwd(), 'VITE_');
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url?.startsWith('https://') || !key?.startsWith('sb_publishable_')) {
  console.error('The public database settings are missing. Run the connected update installer.');
  process.exitCode = 1;
} else {
  try {
    const request = (name) =>
      fetch(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(15000),
      });
    const directory = await request('get_location_statuses');
    if (!directory.ok)
      throw new Error(`The directory request failed (HTTP ${String(directory.status)}).`);
    const data = await directory.json();
    if (!Array.isArray(data.locations) || !data.locations.length)
      throw new Error('The database did not return a populated station directory.');
    const staff = await request('get_staff_overview');
    if (staff.status !== 401 && staff.status !== 403)
      throw new Error(
        'The staff API did not deny an unsigned-in request. Stop and review its permissions.',
      );
    console.log(`Database connected: ${String(data.locations.length)} locations loaded.`);
    console.log(
      'Staff API requires sign-in. No report was created and no email was sent by this check.',
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'The connection check failed.');
    process.exitCode = 1;
  }
}
