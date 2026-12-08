import React from 'react';
import { Lightbulb, LightbulbOff, Moon, Sun, Sunrise, X } from 'lucide-react';
import { BuildingInfo, LightingMode } from '../data/campusData';

interface LightingPanelProps {
  buildings: BuildingInfo[];
  lightingMode: LightingMode;
  onChangeLighting: (mode: LightingMode) => void;
  buildingLights: Record<string, boolean>;
  onToggleBuildingLight: (buildingId: string) => void;
  onSetAllLights: (on: boolean) => void;
  onFocusBuilding: (buildingId: string) => void;
  onClose: () => void;
}

export const LightingPanel: React.FC<LightingPanelProps> = ({
  buildings,
  lightingMode,
  onChangeLighting,
  buildingLights,
  onToggleBuildingLight,
  onSetAllLights,
  onFocusBuilding,
  onClose,
}) => {
  const litCount = buildings.filter((b) => buildingLights[b.id] !== false).length;

  return (
    <aside
      aria-label="Campus building lighting controls"
      className="liquid-glass-panel pointer-events-auto flex max-h-[calc(100svh-160px)] w-full sm:w-[360px] flex-col overflow-hidden rounded-2xl transition-all"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/45 bg-white/20 px-5 py-4 dark:border-white/12 dark:bg-white/[0.04]">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
            Campus Lighting
          </h2>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            {litCount} of {buildings.length} buildings illuminated
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lighting panel"
          className="rounded-xl p-1.5 text-slate-700 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Time of day quick switch */}
      <div className="border-b border-white/45 px-5 py-3.5 dark:border-white/12">
        <div className="liquid-glass-well grid grid-cols-3 gap-1.5 rounded-xl p-1">
          {(
            [
              { id: 'day', label: 'Daylight', Icon: Sun },
              { id: 'golden', label: 'Golden Hour', Icon: Sunrise },
              { id: 'night', label: 'Night', Icon: Moon },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeLighting(id)}
              aria-pressed={lightingMode === id}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                lightingMode === id
                  ? 'bg-white/85 text-slate-950 shadow-[0_2px_8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] dark:bg-sky-400/90 dark:text-slate-950'
                  : 'text-slate-800 hover:bg-white/40 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetAllLights(true)}
            className="liquid-glass-well flex-1 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-white/60 dark:text-slate-100 dark:hover:bg-white/15 transition-colors"
          >
            All Lights On
          </button>
          <button
            type="button"
            onClick={() => onSetAllLights(false)}
            className="liquid-glass-well flex-1 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-white/60 dark:text-slate-100 dark:hover:bg-white/15 transition-colors"
          >
            All Lights Off
          </button>
        </div>
      </div>

      {/* Individual building switches */}
      <div className="campus-scroll flex-1 overflow-y-auto px-3 py-2">
        <ul className="divide-y divide-slate-900/10 dark:divide-white/10">
          {buildings.map((b) => {
            const isOn = buildingLights[b.id] !== false;
            return (
              <li key={b.id} className="flex items-center justify-between gap-3 px-2 py-2.5">
                <button
                  type="button"
                  onClick={() => onFocusBuilding(b.id)}
                  className="min-w-0 flex-1 text-left group"
                >
                  <div className="truncate text-sm font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-300">
                    {b.name}
                  </div>
                  <div className="truncate text-xs text-slate-700 dark:text-slate-300">
                    {b.use}
                  </div>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  aria-label={`Toggle lights for ${b.name}`}
                  onClick={() => onToggleBuildingLight(b.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    isOn
                      ? 'border border-amber-300/60 bg-amber-400/90 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] hover:bg-amber-400'
                      : 'liquid-glass-well text-slate-800 hover:bg-white/60 dark:text-slate-200 dark:hover:bg-white/15'
                  }`}
                >
                  {isOn ? (
                    <>
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>On</span>
                    </>
                  ) : (
                    <>
                      <LightbulbOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Off</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
};
