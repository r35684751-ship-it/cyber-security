import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getServerSupabaseConfig } from './supabaseConfig.ts';

const { url, publishableKey, serviceRoleKey } = getServerSupabaseConfig();

export const supabasePublic = createClient(url, publishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export function createUserSupabaseClient(accessToken: string): SupabaseClient {
  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function getOptionalServiceSupabaseClient(): SupabaseClient | null {
  if (!serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function formatSupabaseError(error: unknown, fallback = 'Database request failed.'): string {
  if (!error || typeof error !== 'object') return fallback;
  const errObj = error as { code?: string; message?: string };
  if (errObj.code === 'PGRST205' || errObj.code === '42P01') {
    return 'Supabase tables are not initialized yet. Please run supabase_schema.sql in your Supabase SQL Editor.';
  }
  if (errObj.code === '42501') {
    return 'Permission denied by Supabase Row Level Security policy.';
  }
  if (errObj.message) {
    return errObj.message;
  }
  return fallback;
}
