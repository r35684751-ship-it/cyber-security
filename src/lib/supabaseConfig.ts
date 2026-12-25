const DEFAULT_SUPABASE_URL = 'https://cyybxolkhuryhvzsydfv.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_mL1RcB9KOO2bzCCJATzTkw_N2wQDhGu';

export function getClientSupabaseConfig() {
  const url =
    (typeof import.meta !== 'undefined' && import.meta.env?.['VITE_SUPABASE_URL']) ||
    DEFAULT_SUPABASE_URL;
  const publishableKey =
    (typeof import.meta !== 'undefined' &&
      import.meta.env?.['VITE_SUPABASE_PUBLISHABLE_KEY']) ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  return {
    url: String(url).trim().replace(/\/+$/, ''),
    publishableKey: String(publishableKey).trim(),
  };
}

export function getServerSupabaseConfig() {
  const url =
    process.env['SUPABASE_URL'] ||
    process.env['VITE_SUPABASE_URL'] ||
    DEFAULT_SUPABASE_URL;
  const publishableKey =
    process.env['SUPABASE_PUBLISHABLE_KEY'] ||
    process.env['VITE_SUPABASE_PUBLISHABLE_KEY'] ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY']?.trim() || '';
  return {
    url: url.trim().replace(/\/+$/, ''),
    publishableKey: publishableKey.trim(),
    serviceRoleKey,
  };
}
