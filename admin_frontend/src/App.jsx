import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useOutletContext } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import { Sidebar } from './components/AppShell/Sidebar';
import { Topbar } from './components/AppShell/Topbar';
import { ToastContainer } from './components/UI/Toast';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import KnowledgeBasePage from './pages/KnowledgeBasePage';
import AddDocumentPage from './pages/AddDocumentPage';
import AddTextPage from './pages/AddTextPage';
import SystemInstructionsPage from './pages/SystemInstructionsPage';
import BotSettingsPage from './pages/BotSettingsPage';
import StyleGuidePage from './pages/StyleGuidePage';

// ⭐ NEW
import ArchivePage from "./pages/ArchivePage";


function PageWrapper({ title, children }) {
  const { onMobileMenuToggle } = useOutletContext();

  return (
    <>
      <Topbar title={title} onMobileMenuToggle={onMobileMenuToggle} />
      <main id="main-content" className="flex-1 p-4 md:p-6 overflow-auto">
        {children}
      </main>
    </>
  );
}

function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex">
      {/* Skip to content */}
      <a href="#main-content" className="skip-to-content">
        Skip to content
      </a>

      {/* Sidebar */}
      <Sidebar isMobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />

      {/* Main section */}
      <div className="flex-1 flex flex-col min-w-0">
        <Outlet context={{ onMobileMenuToggle: () => setMobileMenuOpen(!mobileMenuOpen) }} />
      </div>

      <ToastContainer />
    </div>
  );
}

function AppContent() {
  const { theme } = useApp();

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  return (
    <Router>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected routes */}
        <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>

          <Route index element={<Navigate to="/dashboard" replace />} />

          <Route path="dashboard" element={
            <PageWrapper title="Dashboard">
              <DashboardPage />
            </PageWrapper>
          } />

          <Route path="knowledge-base" element={
            <PageWrapper title="Knowledge Base">
              <KnowledgeBasePage />
            </PageWrapper>
          } />

          <Route path="add-document" element={
            <PageWrapper title="Add Document">
              <AddDocumentPage />
            </PageWrapper>
          } />

          <Route path="add-text" element={
            <PageWrapper title="Add Text">
              <AddTextPage />
            </PageWrapper>
          } />

          <Route path="system-instructions" element={
            <PageWrapper title="System Instructions">
              <SystemInstructionsPage />
            </PageWrapper>
          } />

          <Route path="bot-settings" element={
            <PageWrapper title="Bot Settings">
              <BotSettingsPage />
            </PageWrapper>
          } />

          {/* ⭐ NEW ARCHIVE ROUTE */}
          <Route path="archive" element={
            <PageWrapper title="Archive">
              <ArchivePage />
            </PageWrapper>
          } />

        </Route>
      </Routes>
    </Router>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AuthProvider>
  );
}

export default App;
