import React, { useState } from 'react';
import { CheckCircle2, Database, Download, RefreshCw, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Button, Input } from '../components/ui/Primitives';

export function SettingsPage() {
  const {
    user,
    updateUser,
    storageMode,
    sessionPersistent,
    aiConfigured,
    theme,
    toggleTheme,
    language,
    setLanguage,
    profile,
    documents,
    toast,
  } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [savingAccount, setSavingAccount] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [testingStorage, setTestingStorage] = useState(false);
  const [storageTestResult, setStorageTestResult] = useState<{
    ok: boolean;
    mode: 'sheets' | 'memory';
    message: string;
    sheetTabs?: string[];
  } | null>(null);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const res = await api.updateAccount(fullName);
      updateUser(res.user);
      toast('Account details updated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update account.', 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await api.updatePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast(res.message, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not change password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleTestStorage = async () => {
    setTestingStorage(true);
    try {
      const res = await api.testStorage();
      setStorageTestResult(res);
      toast(res.ok ? res.message : `Gagal terhubung: ${res.message}`, res.ok && res.mode === 'sheets' ? 'success' : 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menguji koneksi penyimpanan.';
      setStorageTestResult({ ok: false, mode: storageMode, message: msg });
      toast(msg, 'error');
    } finally {
      setTestingStorage(false);
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ profile, documents, exportedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cvforge-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Downloaded JSON backup.', 'success');
  };

  const isId = language === 'id';

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {isId ? 'Pengaturan' : 'Settings'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isId
            ? 'Kelola akun, koneksi Google Sheets permanen, tampilan, bahasa, dan cadangan data.'
            : 'Manage your account, Google Sheets storage, appearance, language preferences, and data backup.'}
        </p>
      </div>

      {/* Account */}
      <form
        onSubmit={handleSaveAccount}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{isId ? 'Akun' : 'Account'}</h2>
        <Input
          label={isId ? 'Nama tampilan' : 'Display name'}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
        <Input label={isId ? 'Alamat email' : 'Email address'} value={user?.email || ''} disabled />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            AI Service: {aiConfigured ? 'Ready' : 'Not configured'} ·{' '}
            {isId ? 'Sesi aktif hingga 7 hari' : '7-day login session'}
          </p>
          <Button type="submit" size="sm" loading={savingAccount}>
            {isId ? 'Simpan Akun' : 'Save Account'}
          </Button>
        </div>
      </form>

      {/* Storage & Google Sheets Diagnostics */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 rounded-lg p-2 ${
                storageMode === 'sheets'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              }`}
            >
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {storageMode === 'sheets'
                  ? isId
                    ? 'Google Sheets API Terhubung'
                    : 'Google Sheets API Connected'
                  : isId
                  ? 'Penyimpanan Sementara (Mode Lokal)'
                  : 'Temporary Local Storage'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {storageMode === 'sheets'
                  ? isId
                    ? 'Akun, profil, pas foto (dipecah otomatis ke tab Media), dan dokumen disimpan permanen di spreadsheet Anda.'
                    : 'Accounts, profiles, profile photos (chunked safely into the Media tab), and documents persist in your spreadsheet.'
                  : isId
                  ? 'Pada URL live/deploy, akun dan sesi dapat terhapus saat server restart jika Google Sheets dan SESSION_SECRET belum diatur.'
                  : 'On deployed serverless/cloud hosts, accounts and sessions reset on container restarts until Google Sheets and SESSION_SECRET are configured.'}
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" loading={testingStorage} onClick={handleTestStorage}>
            {!testingStorage && <RefreshCw className="h-3.5 w-3.5" />}
            <span>{isId ? 'Uji Koneksi' : 'Test Connection'}</span>
          </Button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700 space-y-1.5 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-white">
            {isId ? 'Checklist variabel environment server:' : 'Server environment variables checklist:'}
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <code className="font-mono text-[11px]">GOOGLE_SERVICE_ACCOUNT_EMAIL</code> —{' '}
              {isId ? 'email Service Account (bagikan Sheet sebagai Editor).' : 'Service Account email (share Sheet as Editor).'}
            </li>
            <li>
              <code className="font-mono text-[11px]">GOOGLE_PRIVATE_KEY</code> —{' '}
              {isId ? 'private key dari file JSON Service Account.' : 'private key from the Service Account JSON file.'}
            </li>
            <li>
              <code className="font-mono text-[11px]">GOOGLE_SHEET_ID</code> —{' '}
              {isId ? 'ID spreadsheet dari URL Google Sheets.' : 'spreadsheet ID from the Google Sheets URL.'}
            </li>
            <li>
              <code className="font-mono text-[11px]">SESSION_SECRET</code> —{' '}
              {sessionPersistent
                ? isId
                  ? 'aktif (sesi 7 hari tetap valid saat server restart).'
                  : 'configured (7-day sessions survive restarts).'
                : isId
                ? 'belum diisi (string acak min. 16 karakter agar sesi 7 hari tidak terputus saat restart).'
                : 'unset (random string ≥16 chars so 7-day sessions survive restarts).'}
            </li>
          </ul>
        </div>

        {storageTestResult && (
          <div
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
              storageTestResult.ok && storageTestResult.mode === 'sheets'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200'
                : storageTestResult.ok
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
                : 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200'
            }`}
          >
            {storageTestResult.ok && storageTestResult.mode === 'sheets' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p>{storageTestResult.message}</p>
              {storageTestResult.sheetTabs && storageTestResult.sheetTabs.length > 0 && (
                <p className="opacity-80">
                  Tab: {storageTestResult.sheetTabs.join(', ')}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {isId ? 'Preferensi' : 'Preferences'}
        </h2>

        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {isId ? 'Tampilan' : 'Appearance'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isId ? 'Pilih mode terang atau mode gelap.' : 'Switch between crisp light and low-glare dark mode.'}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={toggleTheme}>
            {theme === 'light' ? (isId ? 'Mode Gelap' : 'Switch to Dark') : isId ? 'Mode Terang' : 'Switch to Light'}
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {isId ? 'Bahasa antarmuka' : 'Interface language'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isId ? 'Pilih English atau Bahasa Indonesia.' : 'Choose English or Bahasa Indonesia.'}
            </p>
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'id')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="en">English</option>
            <option value="id">Bahasa Indonesia</option>
          </select>
        </div>
      </section>

      {/* Password */}
      {!user?.isDemo && (
        <form
          onSubmit={handleChangePassword}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isId ? 'Ubah Password' : 'Change Password'}
          </h2>
          <Input
            label={isId ? 'Password saat ini' : 'Current password'}
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            label={isId ? 'Password baru' : 'New password'}
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Button type="submit" size="sm" loading={savingPassword}>
            {isId ? 'Perbarui Password' : 'Update Password'}
          </Button>
        </form>
      )}

      {/* Export Backup */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isId ? 'Ekspor Cadangan Data' : 'Export Workspace Data'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Unduh salinan JSON portabel dari profil dan semua dokumen Anda.'
              : 'Download a portable JSON copy of your profile and saved documents.'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportJson}>
          <Download className="h-3.5 w-3.5" />
          Export JSON
        </Button>
      </section>
    </div>
  );
}
