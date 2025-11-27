import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../utils/helpers';

const navItems = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    )
  },
  {
    id: 'knowledge-base',
    label: 'Knowledge Base',
    path: '/knowledge-base',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    )
  },

  // ⭐ NEW ARCHIVE PAGE ENTRY
  {
    id: 'archive',
    label: 'Archive',
    path: '/archive',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M3 7h18M5 7v12a2 2 0 002 2h10a2 2 0 002-2V7M8 11h8" />
      </svg>
    )
  },

  {
    id: 'add-document',
    label: 'Add Document',
    path: '/add-document',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
      </svg>
    )
  },
  {
    id: 'add-text',
    label: 'Add Text',
    path: '/add-text',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    )
  },
  {
    id: 'system-instructions',
    label: 'System Instructions',
    path: '/system-instructions',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    )
  },
  {
    id: 'bot-settings',
    label: 'Bot Settings',
    path: '/bot-settings',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    )
  }
];

export function Sidebar({ isMobileOpen, onCloseMobile }) {
  const { user } = useAuth();

  return (
    <>
      {/* Desktop */}
      <aside className="w-64 h-screen glass backdrop-blur-md bg-white/80 dark:bg-neutral-900/80 border-r dark:border-neutral-800/50 hidden lg:flex flex-col">
        {/* Logo */}
        <div className="h-16 flex items-center px-4 border-b dark:border-neutral-800/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-primary-600 to-accent-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <span className="font-bold text-lg gradient-text">Chatbot Admin</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4">
          <ul className="space-y-1.5 px-3">
            {navItems.map((item) => (
              <li key={item.id}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all",
                      "hover:bg-neutral-100 dark:hover:bg-neutral-800/70 hover:translate-x-1",
                      isActive
                        ? "bg-gradient-to-r from-primary-500 to-accent-500 text-white shadow-lg"
                        : "text-neutral-700 dark:text-neutral-300"
                    )
                  }
                >
                  {item.icon}
                  <span className="font-semibold text-sm">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* User */}
        <div className="p-4 border-t dark:border-neutral-800/50">
          <div className="flex items-center gap-3">
            <img
              src={user?.avatar || "https://api.dicebear.com/7.x/avataaars/svg?seed=default"}
              className="w-9 h-9 rounded-full ring-2 ring-primary-500/30"
            />
            <div>
              <p className="text-sm font-semibold">{user?.name || "User"}</p>
              <p className="text-xs text-neutral-500">{user?.email || "user@chatbot.com"}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile */}
      {isMobileOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-30" onClick={onCloseMobile} />
          <aside className="fixed top-0 left-0 w-72 h-screen glass backdrop-blur-md bg-white/95 dark:bg-neutral-900/95 z-40 flex flex-col">
            {/* Logo */}
            <div className="h-16 px-4 flex items-center justify-between border-b dark:border-neutral-800/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-gradient-to-br from-primary-600 to-accent-600 rounded-xl flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </div>
                <span className="font-bold text-lg gradient-text">Chatbot Admin</span>
              </div>

              <button onClick={onCloseMobile} className="p-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto py-4">
              <ul className="space-y-1.5 px-3">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <NavLink
                      to={item.path}
                      onClick={onCloseMobile}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center gap-3 px-3.5 py-3 rounded-xl transition-all",
                          "hover:bg-neutral-100 dark:hover:bg-neutral-800/70 hover:translate-x-1",
                          isActive
                            ? "bg-gradient-to-r from-primary-500 to-accent-500 text-white shadow-lg"
                            : "text-neutral-700 dark:text-neutral-300"
                        )
                      }
                    >
                      {item.icon}
                      <span className="font-semibold text-sm">{item.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>

            {/* User */}
            <div className="p-4 border-t dark:border-neutral-800/50">
              <div className="flex items-center gap-3">
                <img
                  src={user?.avatar || "https://api.dicebear.com/7.x/avataaars/svg?seed=default"}
                  className="w-9 h-9 rounded-full ring-2 ring-primary-500/30"
                />
                <div>
                  <p className="text-sm font-semibold">{user?.name || "User"}</p>
                  <p className="text-xs text-neutral-500">{user?.email || "user@chatbot.com"}</p>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
