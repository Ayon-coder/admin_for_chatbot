import React, { createContext, useContext, useState } from 'react';
import { useLocalStorage } from '../hooks/useHooks';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [theme, setTheme] = useLocalStorage('ui.theme', 'light');
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorage('ui.sidebarCollapsed', false);
  const [toasts, setToasts] = useState([]);
  const [modals, setModals] = useState([]);

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const addToast = (message, type = 'info', action = null) => {
    const id = Date.now();
    const toast = { id, message, type, action };
    setToasts(prev => [...prev, toast]);

    setTimeout(() => {
      removeToast(id);
    }, 4000);

    return id;
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const showModal = (modal) => {
    const id = Date.now();
    setModals(prev => [...prev, { ...modal, id }]);
    return id;
  };

  const closeModal = (id) => {
    setModals(prev => prev.filter(m => m.id !== id));
  };

  const value = {
    theme,
    toggleTheme,
    sidebarCollapsed,
    toggleSidebar,
    toasts,
    addToast,
    removeToast,
    modals,
    showModal,
    closeModal
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
