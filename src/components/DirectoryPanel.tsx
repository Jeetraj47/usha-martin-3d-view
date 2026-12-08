import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Lightbulb,
  LightbulbOff,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react';
import {
  BuildingInfo,
  CampusEvent,
  ClassroomFacility,
  CustomMarker,
} from '../data/campusData';
import { searchCampusDirectory } from '../utils/search';

interface DirectoryPanelProps {
  buildings: BuildingInfo[];
  facilities: ClassroomFacility[];
  events: CampusEvent[];
  customMarkers: CustomMarker[];
  selectedBuildingId: string | null;
  highlightedRoomId: string | null;
  buildingLights: Record<string, boolean>;
  onSelectBuilding: (buildingId: string, roomId?: string | null) => void;
  onClearSelectedBuilding: () => void;
  onSelectMarker: (markerId: string) => void;
  onNavigateTo: (targetId: string) => void;
  onToggleBuildingLight: (buildingId: string) => void;
  onClose: () => void;
}

type DirectoryTab = 'all' | 'rooms' | 'buildings' | 'events';

export const DirectoryPanel: React.FC<DirectoryPanelProps> = ({
  buildings,
  facilities,
  events,
  customMarkers,
  selectedBuildingId,
  highlightedRoomId,
  buildingLights,
  onSelectBuilding,
  onClearSelectedBuilding,
  onSelectMarker,
  onNavigateTo,
  onToggleBuildingLight,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<DirectoryTab>('all');

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId]
  );

  const buildingRooms = useMemo(
    () => (selectedBuilding ? facilities.filter((f) => f.buildingId === selectedBuilding.id) : []),
    [facilities, selectedBuilding]
  );

  const buildingEvents = useMemo(
    () => (selectedBuilding ? events.filter((e) => e.buildingId === selectedBuilding.id) : []),
    [events, selectedBuilding]
  );

  const searchResults = useMemo(() => {
    const all = searchCampusDirectory(query, customMarkers, buildings, facilities);
    if (tab === 'rooms') {
      if (!query.trim()) {
        return facilities.map((f) => {
          const parent = buildings.find((b) => b.id === f.buildingId);
          return {
            kind: 'classroom' as const,
            id: f.id,
            code: f.code,
            title: f.name,
            subtitle: `${parent?.name ?? f.buildingId} · ${f.floor}`,
            buildingId: f.buildingId,
            floor: f.floor,
            categoryLabel: f.type === 'lab' ? 'Laboratory' : f.type === 'classroom' ? 'Classroom' : 'Facility',
            score: 10,
          };
        });
      }
      return all.filter((r) => r.kind === 'classroom');
    }
    if (tab === 'buildings') {
      return all.filter((r) => r.kind === 'building');
    }
    return all;
  }, [query, tab, customMarkers, buildings, facilities]);

  // Building Inspector view when a building is selected
  if (selectedBuilding) {
    const isLit = buildingLights[selectedBuilding.id] !== false;
    return (
      <aside
        aria-label={`${selectedBuilding.name} details`}
        className="liquid-glass-panel pointer-events-auto flex max-h-[calc(100svh-160px)] w-full sm:w-[370px] flex-col overflow-hidden rounded-2xl transition-all"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/45 bg-white/20 px-4 py-3 dark:border-white/12 dark:bg-white/[0.04]">
          <button
            type="button"
            onClick={onClearSelectedBuilding}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-white/50 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/12 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Places</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close building details"
            className="rounded-xl p-1.5 text-slate-700 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="campus-scroll flex-1 overflow-y-auto px-5 py-4">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {selectedBuilding.floors} {selectedBuilding.floors === 1 ? 'Level' : 'Storeys'} · {selectedBuilding.hours}
          </div>
          <h2 className="mt-1 font-display text-2xl font-semibold text-slate-950 dark:text-white">
            {selectedBuilding.name}
          </h2>
          <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
            {selectedBuilding.use}
          </p>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {selectedBuilding.architecturalNote}
          </p>

          {/* Primary Actions: Navigate + Individual Building Light Switch */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigateTo(selectedBuilding.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-600/90 px-3 py-2.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_rgba(2,132,199,0.28)] hover:bg-sky-600 transition-all"
            >
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Navigate Here</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={isLit}
              onClick={() => onToggleBuildingLight(selectedBuilding.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                isLit
                  ? 'border border-amber-300/60 bg-amber-400/90 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] hover:bg-amber-400'
                  : 'liquid-glass-well text-slate-800 hover:bg-white/55 dark:text-slate-200 dark:hover:bg-white/15'
              }`}
            >
              {isLit ? (
                <>
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lights On</span>
                </>
              ) : (
                <>
                  <LightbulbOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lights Off</span>
                </>
              )}
            </button>
          </div>

          {/* Classrooms & Facilities inside this building */}
          {buildingRooms.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Classrooms &amp; Facilities ({buildingRooms.length})
              </h3>
              <ul className="mt-2 divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/10 dark:border-white/10">
                {buildingRooms.map((room) => {
                  const isHighlighted = room.id === highlightedRoomId;
                  return (
                    <li
                      key={room.id}
                      className={`py-2.5 transition-colors ${
                        isHighlighted
                          ? 'bg-sky-500/15 px-2.5 -mx-2.5 rounded-xl border border-sky-400/35'
                          : ''
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-950 dark:text-white">
                          {room.name}
                        </span>
                        <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                          {room.code}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                        {room.floor} · {room.hours}
                        {room.capacity ? ` · Seats ${room.capacity}` : ''}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* USHMA Fest Events at this venue */}
          {buildingEvents.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Campus Events Here
              </h3>
              <ul className="mt-2 space-y-2.5">
                {buildingEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="liquid-glass-well rounded-xl p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-950 dark:text-white">
                        {ev.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 shrink-0">
                        {ev.time}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {ev.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // Main Search & Directory View
  return (
    <aside
      aria-label="Campus search and directory"
      className="liquid-glass-panel pointer-events-auto flex max-h-[calc(100svh-160px)] w-full sm:w-[370px] flex-col overflow-hidden rounded-2xl transition-all"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/45 bg-white/20 px-5 py-4 dark:border-white/12 dark:bg-white/[0.04]">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
            Campus Directory
          </h2>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            Find classrooms, labs, buildings, or events
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close campus directory"
          className="rounded-xl p-1.5 text-slate-700 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Search Input & Filter Tabs */}
      <div className="border-b border-white/45 px-4 py-3 dark:border-white/12">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="campus-search-input" className="sr-only">
            Search classrooms, laboratories, or buildings
          </label>
          <input
            id="campus-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search B-102, AI Lab, Library, Nursing..."
            className="liquid-glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm text-slate-950 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
          />
        </div>

        <div className="liquid-glass-well mt-2.5 flex items-center gap-1 rounded-xl p-1" role="tablist">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'rooms', label: 'Rooms & Labs' },
              { id: 'buildings', label: 'Buildings' },
              { id: 'events', label: 'Events' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                tab === item.id
                  ? 'bg-white/85 text-slate-950 shadow-[0_2px_8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] dark:bg-sky-400/90 dark:text-slate-950'
                  : 'text-slate-800 hover:bg-white/40 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results List */}
      <div className="campus-scroll flex-1 overflow-y-auto px-3 py-2">
        {tab === 'events' ? (
          <ul className="divide-y divide-slate-900/10 dark:divide-white/10">
            {events
              .filter((ev) => {
                if (!query.trim()) return true;
                const q = query.toLowerCase();
                return `${ev.name} ${ev.category} ${ev.description}`.toLowerCase().includes(q);
              })
              .map((ev) => {
                const venue = buildings.find((b) => b.id === ev.buildingId);
                return (
                  <li key={ev.id} className="px-2 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-950 dark:text-white">
                          {ev.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                          {venue?.name ?? ev.buildingId} · {ev.time}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectBuilding(ev.buildingId)}
                        className="liquid-glass-well inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-white/60 dark:text-sky-300 dark:hover:bg-white/15 shrink-0 transition-colors"
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
                    </div>
                  </li>
                );
              })}
          </ul>
        ) : searchResults.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No matching classrooms or buildings
            </p>
            <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
              Try searching &ldquo;AI Lab&rdquo;, &ldquo;D-101&rdquo;, &ldquo;Library&rdquo;, or &ldquo;Anatomy&rdquo;.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-900/10 dark:divide-white/10">
            {searchResults.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.kind === 'marker') {
                      onSelectMarker(item.id);
                    } else if (item.buildingId) {
                      onSelectBuilding(item.buildingId, item.kind === 'classroom' ? item.id : null);
                    }
                  }}
                  className="flex w-full items-start justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-white/45 dark:hover:bg-white/10 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {item.kind === 'marker' && (
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden="true" />
                      )}
                      <span className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                        {item.title}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-700 dark:text-slate-300">
                      {item.subtitle}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {item.code ? (
                      <span className="font-mono text-xs font-semibold text-sky-800 dark:text-sky-300">
                        {item.code}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {item.categoryLabel}
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
};
