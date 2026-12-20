import React, { useState } from 'react';
import { Check, Lock, Database } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function AuthScreen() {
  const { signIn, signUp, configSource, disconnectSupabase } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      } else {
        const res = await signUp(email, password);
        if (res.error) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setInfo(
            'Account created! Check your email to confirm your address, then sign in.'
          );
          setMode('signin');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="center-screen">
      <div className="auth-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 20,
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
              Private tasks &amp; company expenses
            </p>
          </div>
        </div>

        <div className="segmented" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`segmented-btn ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`segmented-btn ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-md">
          {error ? <div className="alert alert-error" role="alert">{error}</div> : null}
          {info ? <div className="alert alert-success">{info}</div> : null}

          <div className="field">
            <label className="field-label" htmlFor="auth-email">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === 'signin' ? 'current-password' : 'new-password'
              }
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            id="auth-submit-btn"
            type="submit"
            className="btn btn-primary btn-full"
            disabled={busy}
          >
            {busy ? (
              <span className="spinner spinner-sm spinner-white" />
            ) : (
              <Lock size={15} />
            )}
            {mode === 'signin' ? 'Sign in securely' : 'Create private account'}
          </button>
        </form>

        <p
          style={{
            margin: '16px 0 0',
            fontSize: 12,
            color: 'var(--text-muted)',
            textAlign: 'center',
            lineHeight: 1.45,
          }}
        >
          Your records are protected by Supabase Auth &amp; Row Level Security.
        </p>

        {configSource === 'local' ? (
          <div style={{ marginTop: 14, textAlign: 'center' }}>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={disconnectSupabase}
            >
              <Database size={12} />
              Change Supabase project
            </button>
          </div>
        ) : null}
      </div>
    </main>
  );
}
