import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { DashboardOverview } from './pages/DashboardOverview';
import { DocumentsPage } from './pages/DocumentsPage';
import { CreateDocumentPage } from './pages/CreateDocumentPage';
import { ProfileBuilderPage } from './pages/ProfileBuilderPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { DocumentEditorPage } from './pages/DocumentEditorPage';
import { SettingsPage } from './pages/SettingsPage';
import { DocumentRenderer } from './components/documents/DocumentRenderer';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isRestoringAuth } = useApp();
  if (isRestoringAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        Memulihkan sesi Anda...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

function AppShell() {
  const { printDocument } = useApp();

  return (
    <>
      <div id="cvforge-app-shell">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardOverview />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="create" element={<CreateDocumentPage />} />
            <Route path="profile" element={<ProfileBuilderPage />} />
            <Route path="templates" element={<TemplatesPage />} />
            <Route path="editor/:id" element={<DocumentEditorPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {/* Dedicated Vector A4 Print Root (hidden on screen, active in @media print) */}
      <div id="cvforge-print-root" aria-hidden="true">
        {printDocument && <DocumentRenderer document={printDocument} />}
      </div>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AppProvider>
  );
}
