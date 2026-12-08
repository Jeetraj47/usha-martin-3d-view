import React from 'react';
import { Compass, Lightbulb, MapPin, Navigation, Search, Square } from 'lucide-react';

export type ActivePanel = 'directory' | 'navigate' | 'markers' | 'lights' | null;

interface TopBarProps {
  activePanel: ActivePanel;
  onSelectPanel: (panel: ActivePanel) => void;
  isTouring: boolean;
  onToggleTour: () => void;
}

const NAV_ITEMS: Array<{ id: Exclude<ActivePanel, null>; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'directory', label: 'Search', icon: Search },
  { id: 'navigate', label: 'Navigate', icon: Navigation },
  { id: 'markers', label: 'Markers', icon: MapPin },
  { id: 'lights', label: 'Lights', icon: Lightbulb },
];

export const TopBar: React.FC<TopBarProps> = ({
  activePanel,
  onSelectPanel,
  isTouring,
  onToggleTour,
}) => {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center px-2.5 pt-2.5 sm:px-5 sm:pt-4">
      <div className="liquid-glass pointer-events-auto flex w-full max-w-[1160px] items-center justify-between gap-2 sm:gap-8 rounded-2xl px-3.5 py-2 sm:px-5 sm:py-2.5 transition-all">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectPanel(null)}
          className="font-display text-sm sm:text-lg font-semibold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 rounded"
        >
          <span className="hidden sm:inline">Usha Martin Campus</span>
          <span className="sm:hidden">UMU 3D</span>
        </button>

        {/* Zone 2: Concise single-line navigation tabs (all 4 visible on 390px mobile) */}
        <nav aria-label="Campus tools" className="flex items-center gap-0.5 sm:gap-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activePanel === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectPanel(active ? null : id)}
                aria-expanded={active}
                aria-label={label}
                className={`inline-flex h-10 sm:h-auto items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  active
                    ? 'bg-sky-600/90 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_14px_rgba(2,132,199,0.35)] border border-sky-400/50'
                    : 'text-slate-900 hover:bg-white/45 hover:text-slate-950 dark:text-slate-100 dark:hover:bg-white/14 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleTour}
            className={`inline-flex h-10 sm:h-auto items-center gap-1.5 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
              isTouring
                ? 'bg-rose-600/90 text-white hover:bg-rose-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] border border-rose-400/50'
                : 'bg-slate-950/88 text-white hover:bg-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(15,23,42,0.22)] border border-white/20 dark:bg-sky-400/90 dark:text-slate-950 dark:hover:bg-sky-400 dark:border-sky-200/50'
            }`}
          >
            {isTouring ? (
              <>
                <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Campus Tour</span>
                <span className="sm:hidden">Tour</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
