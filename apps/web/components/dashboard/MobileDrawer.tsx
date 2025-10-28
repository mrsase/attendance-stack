'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import SidebarClient, { NavGroup } from './SidebarClient';

function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

export default function MobileDrawer({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const drawer = open ? (
    <div className="fixed inset-0 z-50 flex justify-end lg:hidden" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative flex h-full w-[min(340px,85vw)] flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3 pt-[calc(env(safe-area-inset-top,0)+12px)]">
          <span className="text-sm font-semibold text-slate-800">Navigation</span>
          <button
            ref={closeRef}
            type="button"
            className="rounded-md p-2 text-slate-500 transition hover:bg-slate-100 focus:outline-none focus-visible:ring focus-visible:ring-slate-400"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-2 pb-6 pt-2">
          <SidebarClient groups={groups} onNavigate={() => setOpen(false)} />
        </div>
      </aside>
    </div>
  ) : null;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-700/40 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-100 shadow-sm focus:outline-none focus-visible:ring focus-visible:ring-slate-400"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        Menu
      </button>
      {mounted ? createPortal(drawer, document.body) : null}
    </div>
  );
}
