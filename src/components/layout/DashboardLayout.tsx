import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  FilePlus2,
  Files,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function DashboardLayout() {
  const { user, storageMode, logout, theme, toggleTheme, language, setLanguage, t } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { to: '/dashboard', label: t('dashOverview'), icon: LayoutDashboard, end: true },
    { to: '/dashboard/documents', label: t('dashDocuments'), icon: Files, end: false },
    { to: '/dashboard/create', label: t('dashCreate'), icon: FilePlus2, end: false },
    { to: '/dashboard/profile', label: t('dashProfile'), icon: UserCircle2, end: false },
    { to: '/dashboard/templates', label: t('dashTemplates'), icon: LayoutTemplate, end: false },
    { to: '/dashboard/settings', label: t('dashSettings'), icon: Settings, end: false },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const pageTitle = (() => {
    const p = location.pathname;
    if (p.includes('/documents')) return t('dashDocuments');
    if (p.includes('/create')) return t('dashCreate');
    if (p.includes('/profile')) return t('dashProfile');
    if (p.includes('/templates')) return t('dashTemplates');
    if (p.includes('/settings')) return t('dashSettings');
    if (p.includes('/editor/')) return 'Live Document Editor';
    return t('dashOverview');
  })();

  const isEditor = location.pathname.includes('/editor/');

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-2 pb-6 pt-1">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#1e2a5a] dark:text-white whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            CVForge AI
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-50 text-[#1e2a5a] dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="px-2">
          <p className="text-xs font-medium text-slate-900 dark:text-white truncate">{user?.fullName}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {storageMode === 'sheets' ? t('sheetsConnected') : t('memoryStorage')}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <button
            onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {language === 'en' ? 'EN / ID' : 'ID / EN'}
          </button>
          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            <span>{theme === 'light' ? t('darkMode') : t('lightMode')}</span>
          </button>
        </div>

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{t('dashSignOut')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-60 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full shadow-xl border-r border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {!isEditor && (
          <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-5 py-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="md:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
                Dashboard <span className="mx-1.5 text-slate-300 dark:text-slate-600">/</span>
                <span className="text-slate-900 dark:text-white font-semibold">{pageTitle}</span>
              </span>
            </div>
            {user?.isDemo && (
              <span className="hidden sm:inline text-xs text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0">
                Demo workspace
              </span>
            )}
          </header>
        )}

        <main className={isEditor ? 'flex-1 min-h-0' : 'flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto'}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
