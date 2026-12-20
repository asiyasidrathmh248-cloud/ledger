import React, { useState } from 'react';
import { Check, Database, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function SetupScreen() {
  const { configureSupabase } = useAuth();
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      configureSupabase(url, anonKey);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Invalid Supabase credentials.'
      );
    }
  };

  return (
    <main className="center-screen">
      <div className="auth-card" style={{ maxWidth: 460 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div className="brand-mark" style={{ width: 38, height: 38 }}>
            <Check size={22} strokeWidth={2.8} />
          </div>
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: '-0.025em',
              }}
            >
              LedgerNote
            </h1>
            <p
              style={{
                margin: '1px 0 0',
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              Connect your private Supabase database
            </p>
          </div>
        </div>

        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <Database size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            All tasks, expenses, categories, and receipt images are stored
            securely in your own Supabase project with Row Level Security.
          </div>
        </div>

        <form onSubmit={handleSubmit} className="stack-md">
          {error ? <div className="alert alert-error" role="alert">{error}</div> : null}

          <div className="field">
            <label className="field-label" htmlFor="setup-supabase-url">
              Supabase Project URL
            </label>
            <input
              id="setup-supabase-url"
              type="url"
              className="input"
              placeholder="https://your-project-id.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="setup-supabase-key">
              Supabase Anon / Publishable Key
            </label>
            <textarea
              id="setup-supabase-key"
              className="textarea"
              style={{ minHeight: 72, fontSize: 13, fontFamily: 'ui-monospace, monospace' }}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              required
            />
          </div>

          <button
            id="connect-supabase-btn"
            type="submit"
            className="btn btn-primary btn-full"
          >
            Connect database
            <ArrowRight size={16} />
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
            fontSize: 12.5,
            color: 'var(--text-secondary)',
            lineHeight: 1.55,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              color: 'var(--text)',
              marginBottom: 6,
            }}
          >
            <ShieldCheck size={14} color="var(--accent)" />
            First-time setup steps
          </div>
          <ol style={{ margin: 0, paddingLeft: 18 }}>
            <li>Create a project at supabase.com.</li>
            <li>
              Open <strong>SQL Editor</strong> and run{' '}
              <code>supabase/schema.sql</code> from this repository.
            </li>
            <li>
              Paste your Project URL &amp; Anon Key above (or add them to{' '}
              <code>.env.local</code>).
            </li>
          </ol>
        </div>
      </div>
    </main>
  );
}
