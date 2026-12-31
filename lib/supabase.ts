
import { createBrowserClient } from '@supabase/ssr';

export function supabase(rememberMe?: boolean) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase environment variables are missing.');
  }

  if (rememberMe === undefined) {
    return createBrowserClient(url, key);
  }

  return createBrowserClient(url, key, {
    isSingleton: false,
    cookieOptions: rememberMe
      ? { maxAge: 60 * 60 * 24 * 365 }
      : {},
  });
}
