import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Button, Input } from '../components/ui/Primitives';

export function SettingsPage() {
  const { user, updateUser, storageMode, aiConfigured, theme, toggleTheme, language, setLanguage, profile, documents, toast } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [savingAccount, setSavingAccount] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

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

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your account, appearance, language preferences, and data backup.
        </p>
      </div>

      {/* Account */}
      <form
        onSubmit={handleSaveAccount}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Account</h2>
        <Input label="Display name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        <Input label="Email address" value={user?.email || ''} disabled />
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Storage: {storageMode === 'sheets' ? 'Google Sheets API' : 'Local Demo Memory'} · AI Service:{' '}
            {aiConfigured ? 'Ready' : 'Not configured'}
          </p>
          <Button type="submit" size="sm" loading={savingAccount}>
            Save Account
          </Button>
        </div>
      </form>

      {/* Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Preferences</h2>

        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Appearance</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Switch between crisp light and low-glare dark mode.</p>
          </div>
          <Button variant="outline" size="sm" onClick={toggleTheme}>
            {theme === 'light' ? 'Switch to Dark' : 'Switch to Light'}
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Interface language</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Choose English or Bahasa Indonesia.</p>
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
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Change Password</h2>
          <Input
            label="Current password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            label="New password"
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Button type="submit" size="sm" loading={savingPassword}>
            Update Password
          </Button>
        </form>
      )}

      {/* Export Backup */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Export Workspace Data</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Download a portable JSON copy of your profile and saved documents.</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportJson}>
          <Download className="h-3.5 w-3.5" />
          Export JSON
        </Button>
      </section>
    </div>
  );
}
