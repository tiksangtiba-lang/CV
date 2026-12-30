import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Button, Input } from '../components/ui/Primitives';

export function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'register' ? 'register' : params.get('mode') === 'recover' ? 'recover' : 'login';
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const { setSession, storageMode, toast, t } = useApp();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'recover') {
        const res = await api.recoverPassword(email);
        setInfo(res.message);
      } else if (mode === 'register') {
        const res = await api.register({ fullName, email, password });
        await setSession(res.token, res.user);
        toast('Account created successfully.', 'success');
        navigate('/dashboard');
      } else {
        const res = await api.login({ email, password });
        await setSession(res.token, res.user);
        toast(`Welcome back, ${res.user.fullName}.`, 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.startDemo();
      await setSession(res.token, res.user);
      toast('Signed in to the Demo Workspace with sample data.', 'info');
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open demo workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] flex flex-col">
      <div className="mx-auto w-full max-w-6xl px-6 py-5">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to CVForge AI
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 pb-16">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' ? 'Sign in to CVForge AI' : mode === 'register' ? 'Create your account' : 'Recover password'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login'
                ? 'Access your saved CVs, portfolios, and cover letters.'
                : mode === 'register'
                ? 'Keep your profile and career documents isolated to your account.'
                : 'Request recovery details for your account email.'}
            </p>
          </div>

          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            {storageMode === 'sheets'
              ? 'Penyimpanan: Terhubung ke Google Sheets (akun & CV tersimpan permanen, sesi aktif 7 hari).'
              : 'Mode Sementara: Google Sheets belum dikonfigurasi. Akun lokal dapat terhapus saat server live restart. Buka Settings setelah masuk untuk panduan menghubungkan Google Sheets.'}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <Input
                id="fullName"
                label="Full name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Nadia Pratama"
              />
            )}
            <Input
              id="email"
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
            {mode !== 'recover' && (
              <Input
                id="password"
                label="Password"
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
              />
            )}

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </p>
            )}
            {info && (
              <p className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
                {info}
              </p>
            )}

            <Button type="submit" loading={loading} className="w-full">
              {mode === 'login' ? 'Log in' : mode === 'register' ? 'Create account' : 'Continue'}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or explore immediately</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <Button type="button" variant="outline" loading={loading} onClick={handleDemoLogin} className="w-full">
            Open Demo Workspace
          </Button>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                <button type="button" onClick={() => setMode('register')} className="hover:underline">
                  Create an account
                </button>
                <button type="button" onClick={() => setMode('recover')} className="hover:underline">
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setMode('login')} className="hover:underline">
                Already have an account? Log in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
