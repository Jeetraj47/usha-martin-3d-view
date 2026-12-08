import React from 'react';
import { ArrowUpDown, Footprints, Pause, Play, RotateCcw, X } from 'lucide-react';
import { BuildingInfo, CustomMarker } from '../data/campusData';
import { NavigationRoute } from '../utils/pathfinding';

interface NavigationPanelProps {
  buildings: BuildingInfo[];
  customMarkers: CustomMarker[];
  fromId: string;
  toId: string;
  onChangeFrom: (id: string) => void;
  onChangeTo: (id: string) => void;
  onSwap: () => void;
  route: NavigationRoute | null;
  isWalking: boolean;
  walkProgress: number;
  onToggleWalk: () => void;
  onClearRoute: () => void;
  onClose: () => void;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({
  buildings,
  customMarkers,
  fromId,
  toId,
  onChangeFrom,
  onChangeTo,
  onSwap,
  route,
  isWalking,
  walkProgress,
  onToggleWalk,
  onClearRoute,
  onClose,
}) => {
  const pct = Math.round(walkProgress * 100);

  return (
    <aside
      aria-label="Real-time campus navigation"
      className="liquid-glass-panel pointer-events-auto flex max-h-[calc(100svh-160px)] w-full sm:w-[370px] flex-col overflow-hidden rounded-2xl transition-all"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/45 bg-white/20 px-5 py-4 dark:border-white/12 dark:bg-white/[0.04]">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
            Campus Navigation
          </h2>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            Shortest walking route along paved campus paths
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation panel"
          className="rounded-xl p-1.5 text-slate-700 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Origin & Destination Pickers */}
      <div className="border-b border-white/45 px-5 py-4 dark:border-white/12">
        <div className="space-y-3">
          <div>
            <label htmlFor="nav-from-select" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Starting Point
            </label>
            <select
              id="nav-from-select"
              value={fromId}
              onChange={(e) => onChangeFrom(e.target.value)}
              className="liquid-glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm text-slate-950 focus:border-sky-500 focus:outline-none dark:text-white"
            >
              <optgroup label="Campus Buildings" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                {buildings.map((b) => (
                  <option key={b.id} value={b.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                    {b.name}
                  </option>
                ))}
              </optgroup>
              {customMarkers.length > 0 && (
                <optgroup label="Saved Meeting Spots" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                  {customMarkers.map((m) => (
                    <option key={m.id} value={m.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      {m.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor="nav-to-select" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Destination
              </label>
              <select
                id="nav-to-select"
                value={toId}
                onChange={(e) => onChangeTo(e.target.value)}
                className="liquid-glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm text-slate-950 focus:border-sky-500 focus:outline-none dark:text-white"
              >
                <optgroup label="Campus Buildings" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      {b.name}
                    </option>
                  ))}
                </optgroup>
                {customMarkers.length > 0 && (
                  <optgroup label="Saved Meeting Spots" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                    {customMarkers.map((m) => (
                      <option key={m.id} value={m.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                        {m.title}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <button
              type="button"
              onClick={onSwap}
              aria-label="Swap starting point and destination"
              className="liquid-glass-well inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-800 hover:bg-white/60 dark:text-slate-100 dark:hover:bg-white/15 shrink-0 transition-colors"
            >
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Route Summary & Live Walk Steps */}
      <div className="campus-scroll flex-1 overflow-y-auto px-5 py-4">
        {!route ? (
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Select two different campus buildings or saved meeting spots to display the illuminated 3D walking route.
          </p>
        ) : (
          <div>
            {/* Distance & ETA Summary */}
            <div className="liquid-glass-well flex items-center justify-between gap-3 rounded-xl px-4 py-3">
              <div>
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Walking Route
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="font-mono text-lg font-semibold text-slate-950 dark:text-white">
                    {route.estimatedMinutes} min
                  </span>
                  <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                    · {route.totalDistanceMeters} m
                  </span>
                </div>
              </div>
              <Footprints className="h-5 w-5 text-sky-700 dark:text-sky-300 shrink-0" aria-hidden="true" />
            </div>

            {/* Live Walk Controls */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleWalk}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-600/90 px-3.5 py-2.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_rgba(2,132,199,0.28)] hover:bg-sky-600 transition-all"
              >
                {isWalking ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause Live Walk</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pct > 0 && pct < 100 ? 'Resume Walk' : 'Start Live Walk'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClearRoute}
                aria-label="Clear active route"
                className="liquid-glass-well inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-white/60 dark:text-slate-100 dark:hover:bg-white/15 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            {/* Live Walk Progress Bar */}
            {(isWalking || pct > 0) && (
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                  <span>{pct >= 100 ? 'Arrived at destination' : 'Live guidance active'}</span>
                  <span className="font-mono font-semibold text-sky-800 dark:text-sky-300">{pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/45 dark:bg-white/15">
                  <div
                    className="h-full rounded-full bg-sky-600 transition-transform duration-150 dark:bg-sky-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Turn-by-turn directions */}
            <ol className="mt-5 space-y-2.5 border-t border-white/45 pt-4 dark:border-white/12">
              {route.steps.map((step, i) => (
                <li key={`${step.roadName}-${i}`} className="flex items-start gap-3">
                  <span className="liquid-glass-well mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-950 dark:text-white">
                      {step.instruction}
                    </div>
                    {step.distanceMeters > 0 && (
                      <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {step.distanceMeters} m
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </aside>
  );
};
