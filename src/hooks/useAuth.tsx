import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { Session, User, SupabaseClient } from '@supabase/supabase-js';
import {
  clearLocalSupabaseConfig,
  getSupabaseClient,
  getSupabaseConfig,
  saveLocalSupabaseConfig,
} from '../lib/supabase';

interface AuthContextValue {
  client: SupabaseClient | null;
  configured: boolean;
  configSource: 'env' | 'local' | null;
  session: Session | null;
  user: User | null;
  loading: boolean;
  configureSupabase: (url: string, anonKey: string) => void;
  disconnectSupabase: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [configVersion, setConfigVersion] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const config = getSupabaseConfig();
  const client = getSupabaseClient();
  const configured = Boolean(config && client);

  useEffect(() => {
    if (!client) {
      setSession(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, configVersion]);

  const configureSupabase = useCallback((url: string, anonKey: string) => {
    saveLocalSupabaseConfig(url, anonKey);
    setConfigVersion((v) => v + 1);
  }, []);

  const disconnectSupabase = useCallback(async () => {
    if (client) {
      try {
        await client.auth.signOut();
      } catch {
        // Ignore sign out error when disconnecting
      }
    }
    clearLocalSupabaseConfig();
    setSession(null);
    setConfigVersion((v) => v + 1);
  }, [client]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!client) return { error: 'Supabase is not configured.' };
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      return { error: error ? error.message : null };
    },
    [client]
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      if (!client) {
        return { error: 'Supabase is not configured.', needsConfirmation: false };
      }
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        return { error: error.message, needsConfirmation: false };
      }
      return {
        error: null,
        needsConfirmation: !data.session,
      };
    },
    [client]
  );

  const signOut = useCallback(async () => {
    if (!client) return;
    await client.auth.signOut();
  }, [client]);

  return (
    <AuthContext.Provider
      value={{
        client,
        configured,
        configSource: config?.source ?? null,
        session,
        user: session?.user ?? null,
        loading,
        configureSupabase,
        disconnectSupabase,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
