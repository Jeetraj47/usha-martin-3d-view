import React, { useEffect, useState } from 'react';
import { Crosshair, MapPin, Navigation, Plus, Trash2, X } from 'lucide-react';
import { BuildingInfo, CustomMarker, MarkerCategory, WX, WZ } from '../data/campusData';

interface MarkersPanelProps {
  buildings: BuildingInfo[];
  markers: CustomMarker[];
  pinPlacementMode: boolean;
  pendingCoords: { worldX: number; worldZ: number } | null;
  onTogglePinPlacement: (active: boolean) => void;
  onCreateMarker: (payload: {
    title: string;
    category: MarkerCategory;
    description: string;
    worldX: number;
    worldZ: number;
  }) => Promise<void>;
  onDeleteMarker: (id: string) => Promise<void>;
  onFocusMarker: (marker: CustomMarker) => void;
  onNavigateToMarker: (markerId: string) => void;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<MarkerCategory, string> = {
  meeting: 'Meeting Spot',
  study: 'Study Group',
  event: 'Event Booth',
  shuttle: 'Shuttle Pickup',
  note: 'Campus Note',
};

export const MarkersPanel: React.FC<MarkersPanelProps> = ({
  buildings,
  markers,
  pinPlacementMode,
  pendingCoords,
  onTogglePinPlacement,
  onCreateMarker,
  onDeleteMarker,
  onFocusMarker,
  onNavigateToMarker,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MarkerCategory>('meeting');
  const [description, setDescription] = useState('');
  const [anchorBuildingId, setAnchorBuildingId] = useState('nescafe');
  const [coords, setCoords] = useState<{ worldX: number; worldZ: number }>(() => ({
    worldX: Math.round(WX(484) + 12),
    worldZ: Math.round(WZ(362) + 12),
  }));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (pendingCoords) {
      setCoords(pendingCoords);
    }
  }, [pendingCoords]);

  const handleAnchorChange = (buildingId: string) => {
    setAnchorBuildingId(buildingId);
    const b = buildings.find((item) => item.id === buildingId);
    if (b) {
      setCoords({
        worldX: Math.round(WX(b.px) + 14),
        worldZ: Math.round(WZ(b.py) + 14),
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setError('Enter a name of at least 2 characters for your meeting spot.');
      return;
    }
    setSaving(true);
    try {
      await onCreateMarker({
        title: trimmed,
        category,
        description: description.trim(),
        worldX: coords.worldX,
        worldZ: coords.worldZ,
      });
      setTitle('');
      setDescription('');
      onTogglePinPlacement(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save marker.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      aria-label="Custom campus meeting spot markers"
      className="liquid-glass-panel pointer-events-auto flex max-h-[calc(100svh-160px)] w-full sm:w-[375px] flex-col overflow-hidden rounded-2xl transition-all"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/45 bg-white/20 px-5 py-4 dark:border-white/12 dark:bg-white/[0.04]">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
            Meeting Spot Pins
          </h2>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            Drop custom 3D markers for friends, clubs, or meetups
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onTogglePinPlacement(false);
            onClose();
          }}
          aria-label="Close custom markers panel"
          className="rounded-xl p-1.5 text-slate-700 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="campus-scroll flex-1 overflow-y-auto px-5 py-4">
        {/* Create New Marker Form */}
        <form onSubmit={handleSubmit} className="space-y-3 border-b border-white/45 pb-5 dark:border-white/12">
          <div>
            <label htmlFor="marker-title-input" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Spot Name
            </label>
            <input
              id="marker-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="e.g. Coding Club Meetup, Bus Stop B"
              className="liquid-glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm text-slate-950 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="marker-category-select" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Category
              </label>
              <select
                id="marker-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as MarkerCategory)}
                className="liquid-glass-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs font-medium text-slate-950 focus:border-sky-500 focus:outline-none dark:text-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="marker-near-select" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Place Near
              </label>
              <select
                id="marker-near-select"
                value={anchorBuildingId}
                onChange={(e) => handleAnchorChange(e.target.value)}
                className="liquid-glass-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs font-medium text-slate-950 focus:border-sky-500 focus:outline-none dark:text-white"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Interactive 3D Map Coordinate Picker */}
          <div className="liquid-glass-well flex items-center justify-between gap-2 rounded-xl px-3 py-2">
            <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
              Pin X: {coords.worldX}m · Z: {coords.worldZ}m
            </div>
            <button
              type="button"
              onClick={() => onTogglePinPlacement(!pinPlacementMode)}
              aria-pressed={pinPlacementMode}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                pinPlacementMode
                  ? 'border border-sky-400/50 bg-sky-600/90 text-white'
                  : 'bg-white/75 text-slate-900 border border-white/60 hover:bg-white/95 dark:border-white/15 dark:bg-white/12 dark:text-white dark:hover:bg-white/20'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pinPlacementMode ? 'Click Map...' : 'Pick on Map'}</span>
            </button>
          </div>

          <div>
            <label htmlFor="marker-note-input" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Note (optional)
            </label>
            <input
              id="marker-note-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={200}
              placeholder="Landmark details or meetup time"
              className="liquid-glass-input mt-1 w-full rounded-xl px-3 py-2 text-sm text-slate-950 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-slate-950/88 px-4 py-2.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(15,23,42,0.22)] hover:bg-slate-950 disabled:opacity-50 dark:border-sky-200/50 dark:bg-sky-400/90 dark:text-slate-950 dark:hover:bg-sky-400 transition-all"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving Pin...' : 'Add Custom Marker'}</span>
          </button>
        </form>

        {/* Saved Markers List */}
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Saved Campus Pins ({markers.length})
          </div>
          {markers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-700 dark:text-slate-300">
              No custom markers yet. Add one above to mark your favorite meetup spot.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-900/10 dark:divide-white/10">
              {markers.map((mk) => (
                <li key={mk.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFocusMarker(mk)}
                      className="min-w-0 flex-1 text-left group"
                    >
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden="true" />
                        <span className="truncate text-sm font-semibold text-slate-950 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-300">
                          {mk.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                        {CATEGORY_LABELS[mk.category]}
                        {mk.pendingSync ? ' · Saved offline' : ''}
                      </div>
                      {mk.description && (
                        <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                          {mk.description}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigateToMarker(mk.id)}
                        aria-label={`Navigate to ${mk.title}`}
                        className="rounded-xl p-1.5 text-slate-700 hover:bg-white/50 hover:text-sky-700 dark:text-slate-200 dark:hover:bg-white/12 dark:hover:text-sky-300 transition-colors"
                      >
                        <Navigation className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMarker(mk.id)}
                        aria-label={`Delete ${mk.title}`}
                        className="rounded-xl p-1.5 text-slate-700 hover:bg-rose-500/15 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-300 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
};
