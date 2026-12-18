import type { ReactNode } from 'react';
import type { ActiveTab } from '../types/tts';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  takesCount: number;
  onNewScript: () => void;
  /** Optional slot for the account / sign-in control. */
  accountSlot?: ReactNode;
}

export function TopBar({
  activeTab,
  onSelectTab,
  takesCount,
  onNewScript,
  accountSlot,
}: TopBarProps) {
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'studio', label: 'Studio' },
    { id: 'styles', label: 'Voice Styles' },
    {
      id: 'takes',
      label: takesCount > 0 ? `Takes (${takesCount})` : 'Takes',
    },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#F6F7F9]/95 backdrop-blur-sm border-b border-slate-200/90">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Brand wordmark only */}
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className="font-display text-lg sm:text-xl font-semibold tracking-tight text-slate-950 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors cursor-pointer"
        >
          Cadence
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary workspace navigation"
          className="flex items-center gap-3.5 sm:gap-7 h-full"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative h-full inline-flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-slate-950 after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[2px] after:bg-blue-700'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {item.id === 'styles' ? (
                  <>
                    <span className="hidden sm:inline">Voice&nbsp;</span>Styles
                  </>
                ) : (
                  item.label
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utility action + account */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onNewScript}
            className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300/90 rounded-lg hover:bg-slate-50 hover:text-slate-950 hover:border-slate-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New<span className="hidden sm:inline"> Script</span>
          </button>
          {accountSlot}
        </div>
      </div>
    </header>
  );
}
