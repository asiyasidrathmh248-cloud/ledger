import { createClient, SupabaseClient } from '@supabase/supabase-js';

const STORAGE_URL_KEY = 'ledgernote_supabase_url';
const STORAGE_KEY_KEY = 'ledgernote_supabase_anon_key';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'local';
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (envUrl && envKey && isValidUrl(envUrl)) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  try {
    const localUrl = localStorage.getItem(STORAGE_URL_KEY)?.trim();
    const localKey = localStorage.getItem(STORAGE_KEY_KEY)?.trim();
    if (localUrl && localKey && isValidUrl(localUrl)) {
      return { url: localUrl, anonKey: localKey, source: 'local' };
    }
  } catch {
    // Ignore storage access errors
  }

  return null;
}

export function saveLocalSupabaseConfig(url: string, anonKey: string): void {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  if (!isValidUrl(cleanUrl)) {
    throw new Error('Please enter a valid Supabase project URL (https://...supabase.co).');
  }
  if (cleanKey.length < 20) {
    throw new Error('Please enter a valid Supabase anon / publishable key.');
  }
  localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
  localStorage.setItem(STORAGE_KEY_KEY, cleanKey);
  clientInstance = null;
}

export function clearLocalSupabaseConfig(): void {
  try {
    localStorage.removeItem(STORAGE_URL_KEY);
    localStorage.removeItem(STORAGE_KEY_KEY);
  } catch {
    // Ignore storage access errors
  }
  clientInstance = null;
}

function isValidUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let clientInstance: SupabaseClient | null = null;
let lastConfigKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config) {
    clientInstance = null;
    lastConfigKey = '';
    return null;
  }

  const key = `${config.url}|${config.anonKey}`;
  if (!clientInstance || lastConfigKey !== key) {
    clientInstance = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    lastConfigKey = key;
  }

  return clientInstance;
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}
