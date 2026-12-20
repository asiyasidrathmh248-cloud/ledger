import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PaymentMethod, UserSettings } from '../types';

const DEFAULT_SETTINGS_FALLBACK = (userId: string): UserSettings => ({
  user_id: userId,
  currency_code: 'INR',
  currency_symbol: '₹',
  default_payment_method: 'UPI',
  week_starts_on: 1,
  confirm_before_delete: true,
  categories_initialized: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
});

export function useSettings(
  client: SupabaseClient | null,
  userId: string | null
) {
  const [settings, setSettings] = useState<UserSettings | null>(
    userId ? DEFAULT_SETTINGS_FALLBACK(userId) : null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    if (!client || !userId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await client
        .from('user_settings')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (data) {
        setSettings(data as UserSettings);
      } else {
        const { data: created, error: insertError } = await client
          .from('user_settings')
          .insert({ user_id: userId })
          .select('*')
          .single();
        if (insertError) throw insertError;
        setSettings(created as UserSettings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, [client, userId]);

  useEffect(() => {
    if (client && userId) {
      fetchSettings();
    } else {
      setSettings(null);
    }
  }, [client, userId, fetchSettings]);

  const updateSettings = useCallback(
    async (
      patch: Partial<
        Pick<
          UserSettings,
          | 'currency_code'
          | 'currency_symbol'
          | 'default_payment_method'
          | 'week_starts_on'
          | 'confirm_before_delete'
          | 'categories_initialized'
        >
      >
    ) => {
      if (!client || !userId) throw new Error('Not signed in.');
      const { data, error: updateError } = await client
        .from('user_settings')
        .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
        .select('*')
        .single();

      if (updateError) throw updateError;
      setSettings(data as UserSettings);
      return data as UserSettings;
    },
    [client, userId]
  );

  return {
    settings:
      settings ?? (userId ? DEFAULT_SETTINGS_FALLBACK(userId) : null),
    currencySymbol: settings?.currency_symbol ?? '₹',
    currencyCode: settings?.currency_code ?? 'INR',
    defaultPaymentMethod: (settings?.default_payment_method ??
      'UPI') as PaymentMethod,
    weekStartsOn: (settings?.week_starts_on ?? 1) as 0 | 1,
    confirmBeforeDelete: settings?.confirm_before_delete ?? true,
    loading,
    error,
    refresh: fetchSettings,
    updateSettings,
  };
}
