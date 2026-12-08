import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  CloudRain,
  Flower2,
  Lightbulb,
  LightbulbOff,
  Maximize2,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Snowflake,
  Sun,
  Sunrise,
} from 'lucide-react';
import { LightingMode, Season } from '../data/campusData';
import { PWAInstallButton } from './PWAControls';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  lightingMode: LightingMode;
  onChangeLighting: (mode: LightingMode) => void;
  season: Season;
  onChangeSeason: (season: Season) => void;
  litCount: number;
  totalBuildings: number;
  onToggleAllLights: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onTopView: () => void;
  onResetView: () => void;
}

const LIGHTING_OPTIONS: Array<{ id: LightingMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'day', label: 'Day', icon: Sun },
  { id: 'golden', label: 'Dusk', icon: Sunrise },
  { id: 'night', label: 'Night', icon: Moon },
];

const SEASON_OPTIONS: Array<{ id: Season; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'spring', label: 'Spring', icon: Flower2 },
  { id: 'summer', label: 'Summer', icon: Sun },
  { id: 'monsoon', label: 'Monsoon', icon: CloudRain },
  { id: 'winter', label: 'Winter', icon: Snowflake },
];

export const BottomDock: React.FC<BottomDockProps> = ({
  collapsed,
  onToggleCollapse,
  lightingMode,
  onChangeLighting,
  season,
  onChangeSeason,
  litCount,
  totalBuildings,
  onToggleAllLights,
  onZoomIn,
  onZoomOut,
  onTopView,
  onResetView,
}) => {
  const allOn = litCount === totalBuildings;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 sm:bottom-4 z-20 flex flex-col items-center px-3">
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="liquid-glass pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:text-slate-950 dark:text-slate-100 dark:hover:text-white transition-all"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Unified Horizontal Control Dock */}
      {!collapsed && (
        <div
          role="toolbar"
          aria-label="Campus atmosphere and camera controls"
          className="liquid-glass pointer-events-auto flex max-w-[min(980px,96vw)] items-center gap-2 sm:gap-3 overflow-x-auto rounded-2xl px-3.5 py-2 transition-all"
        >
          {/* Lighting Mode Switcher */}
          <div className="liquid-glass-well flex items-center gap-0.5 rounded-xl p-1 shrink-0" role="group" aria-label="Lighting mode">
            {LIGHTING_OPTIONS.map(({ id, label, icon: Icon }) => {
              const active = lightingMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeLighting(id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-white/85 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(15,23,42,0.12)] dark:bg-sky-400/90 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                      : 'text-slate-800 hover:bg-white/35 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="h-6 w-px bg-slate-900/15 dark:bg-white/15 shrink-0" aria-hidden="true" />

          {/* Season Switcher */}
          <div className="liquid-glass-well flex items-center gap-0.5 rounded-xl p-1 shrink-0" role="group" aria-label="Campus season">
            {SEASON_OPTIONS.map(({ id, label, icon: Icon }) => {
              const active = season === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeSeason(id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-white/85 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(15,23,42,0.12)] dark:bg-white/22 dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                      : 'text-slate-800 hover:bg-white/35 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="h-6 w-px bg-slate-900/15 dark:bg-white/15 shrink-0" aria-hidden="true" />

          {/* Master Building Lights Toggle */}
          <button
            type="button"
            onClick={onToggleAllLights}
            aria-pressed={allOn}
            title="Toggle all campus building lights"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 border transition-all ${
              litCount > 0
                ? 'border-amber-300/75 bg-amber-200/55 text-amber-950 hover:bg-amber-200/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:border-amber-400/45 dark:bg-amber-400/20 dark:text-amber-100 dark:hover:bg-amber-400/30'
                : 'border-white/45 bg-white/30 text-slate-800 hover:bg-white/45 dark:border-white/15 dark:bg-white/10 dark:text-slate-200'
            }`}
          >
            {litCount > 0 ? (
              <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <LightbulbOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="font-mono">{litCount}/{totalBuildings}</span>
            <span className="hidden md:inline">Lights</span>
          </button>

          <div className="h-6 w-px bg-slate-900/15 dark:bg-white/15 shrink-0" aria-hidden="true" />

          {/* Camera Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-900 hover:bg-white/45 dark:text-slate-100 dark:hover:bg-white/14 transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-900 hover:bg-white/45 dark:text-slate-100 dark:hover:bg-white/14 transition-colors"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onTopView}
              aria-label="Top-down aerial view"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-white/45 dark:text-slate-100 dark:hover:bg-white/14 whitespace-nowrap transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Top</span>
            </button>
            <button
              type="button"
              onClick={onResetView}
              aria-label="Reset camera view"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-white/45 dark:text-slate-100 dark:hover:bg-white/14 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <PWAInstallButton />
        </div>
      )}
    </div>
  );
};
