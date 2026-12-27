import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../shared/database.types';
import type { ProjectConfig } from '../shared/projectConfig';
import { parseActivity, parseOverview, parseStaffList } from '../shared/rpcContracts';
import type { StaffActionInput } from './staffTypes';

let cachedClient: Readonly<{ url: string; key: string; client: SupabaseClient<Database> }> | null =
  null;
export function createStaffClient(config: ProjectConfig) {
  if (cachedClient?.url === config.url && cachedClient.key === config.publishableKey)
    return cachedClient.client;
  const client = createClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  cachedClient = { url: config.url, key: config.publishableKey, client };
  return client;
}
export type StaffClient = SupabaseClient<Database>;
function rpcError(error: Readonly<{ code: string; message: string }>): never {
  if (error.code === '42501' || error.code === 'PGRST301')
    throw new Error('Your staff access is unavailable. Sign in with an approved email.');
  if (error.code === '22023') throw new Error(error.message);
  throw new Error('The database request could not be completed. Please try again.');
}
export function staffApi(client: StaffClient) {
  return {
    async overview() {
      const { data, error } = await client.rpc('get_staff_overview');
      if (error) return rpcError(error);
      return parseOverview(data);
    },
    async activity() {
      const { data, error } = await client.rpc('get_recent_activity', { p_limit: 100 });
      if (error) return rpcError(error);
      return parseActivity(data);
    },
    async logAction(input: StaffActionInput) {
      const { data, error } = await client.rpc('log_station_action', {
        p_location_id: input.locationId,
        p_action: input.kind,
        p_note: input.note,
      });
      if (error) return rpcError(error);
      return parseOverview(data);
    },
    async manage(
      action: 'LIST' | 'ADD' | 'REMOVE' | 'ROLE' = 'LIST',
      email = '',
      role: 'admin' | 'staff' = 'staff',
    ) {
      const { data, error } = await client.rpc('manage_staff', {
        p_action: action,
        p_email: email,
        p_role: role,
      });
      if (error) return rpcError(error);
      return parseStaffList(data);
    },
  };
}
export type StaffApi = ReturnType<typeof staffApi>;
