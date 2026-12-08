import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUILDINGS,
  BuildingInfo,
  CAMPUS_EVENTS,
  CLASSROOMS_AND_FACILITIES,
  CampusEvent,
  ClassroomFacility,
  CustomMarker,
  DEFAULT_CUSTOM_MARKERS,
  LightingMode,
  MarkerCategory,
  Season,
} from './data/campusData';
import { CampusEngine } from './three/campusEngine';
import { computeCampusRoute } from './utils/pathfinding';
import {
  createCustomMarker,
  deleteCustomMarker,
  fetchCampusDataset,
  fetchMarkers,
  flushPendingMarkerQueue,
} from './services/campusApi';
import { ActivePanel, TopBar } from './components/TopBar';
import { BottomDock } from './components/BottomDock';
import { DirectoryPanel } from './components/DirectoryPanel';
import { NavigationPanel } from './components/NavigationPanel';
import { MarkersPanel } from './components/MarkersPanel';
import { LightingPanel } from './components/LightingPanel';
import { OfflineBanner } from './components/PWAControls';

const TOUR_SEQUENCE = [
  'gate',
  'nescafe',
  'dassam',
  'koel',
  'ground',
  'baitarni',
  'damodar',
  'amanat',
  'gomti',
  'library',
  'hundru',
];

export default function App() {
  // Stable refs for Three.js canvas & labels layer (never torn down on HUD updates)
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const labelsLayerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CampusEngine | null>(null);

  // Dataset state (hydrated immediately with deterministic campus data, updated from offline-cached API)
  const [buildings, setBuildings] = useState<BuildingInfo[]>(BUILDINGS);
  const [facilities, setFacilities] = useState<ClassroomFacility[]>(CLASSROOMS_AND_FACILITIES);
  const [events, setEvents] = useState<CampusEvent[]>(CAMPUS_EVENTS);
  const [customMarkers, setCustomMarkers] = useState<CustomMarker[]>(DEFAULT_CUSTOM_MARKERS);

  // Interactive Campus State
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [season, setSeason] = useState<Season>('spring');
  const [buildingLights, setBuildingLights] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(BUILDINGS.map((b) => [b.id, b.defaultLightOn]))
  );

  // Selection, Tour, Markers & Navigation state
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [highlightedRoomId, setHighlightedRoomId] = useState<string | null>(null);
  const [pinPlacementMode, setPinPlacementMode] = useState(false);
  const [pendingPinCoords, setPendingPinCoords] = useState<{ worldX: number; worldZ: number } | null>(null);
  const [isTouring, setIsTouring] = useState(false);
  const [navFromId, setNavFromId] = useState('gate');
  const [navToId, setNavToId] = useState('library');
  const [routeActive, setRouteActive] = useState(false);
  const [isWalking, setIsWalking] = useState(false);
  const [walkProgress, setWalkProgress] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const tourTimerRef = useRef<number | null>(null);

  // Sync Tailwind .dark class on <html> with Night lighting mode
  useEffect(() => {
    const root = document.documentElement;
    if (lightingMode === 'night') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [lightingMode]);

  // Keyboard shortcut 'H' to toggle bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setPinPlacementMode(false);
        setActivePanel(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Load campus & markers from offline-capable Express API + sync on reconnect
  useEffect(() => {
    let active = true;
    fetchCampusDataset().then((res) => {
      if (!active) return;
      setBuildings(res.buildings);
      setFacilities(res.facilities);
      setEvents(res.events);
    });
    fetchMarkers().then((res) => {
      if (!active) return;
      setCustomMarkers(res.markers);
    });

    const onOnline = async () => {
      const flushed = await flushPendingMarkerQueue();
      if (flushed) {
        const refreshed = await fetchMarkers();
        if (active) setCustomMarkers(refreshed.markers);
      }
    };
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const stopTour = useCallback(() => {
    if (tourTimerRef.current !== null) {
      window.clearInterval(tourTimerRef.current);
      tourTimerRef.current = null;
    }
    setIsTouring(false);
  }, []);

  // Stable callback refs for the Three.js engine
  const callbacksRef = useRef({
    onSelectBuilding: (id: string | null) => {
      stopTour();
      setSelectedBuildingId(id);
      setHighlightedRoomId(null);
      if (id) setActivePanel('directory');
    },
    onSelectMarker: (markerId: string) => {
      stopTour();
      setActivePanel('markers');
      const found = customMarkers.find((m) => m.id === markerId);
      if (found) {
        engineRef.current?.flyToPoint(found.worldX, found.worldZ, 130);
      }
    },
    onPlacePin: (worldX: number, worldZ: number) => {
      setPendingPinCoords({ worldX, worldZ });
      setPinPlacementMode(false);
      setActivePanel('markers');
    },
    onWalkProgress: (progress: number) => {
      setWalkProgress(progress);
      if (progress >= 1) {
        setIsWalking(false);
      }
    },
    onWebGLError: () => {
      setWebglFailed(true);
    },
  });

  useEffect(() => {
    callbacksRef.current.onSelectMarker = (markerId: string) => {
      stopTour();
      setActivePanel('markers');
      const found = customMarkers.find((m) => m.id === markerId);
      if (found) {
        engineRef.current?.flyToPoint(found.worldX, found.worldZ, 130);
      }
    };
  }, [customMarkers, stopTour]);

  // Mount Three.js CampusEngine ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    const labels = labelsLayerRef.current;
    if (!mount || !labels) return;

    try {
      const engine = new CampusEngine(mount, labels, {
        onSelectBuilding: (id) => callbacksRef.current.onSelectBuilding(id),
        onSelectMarker: (id) => callbacksRef.current.onSelectMarker(id),
        onPlacePin: (x, z) => callbacksRef.current.onPlacePin(x, z),
        onWalkProgress: (p) => callbacksRef.current.onWalkProgress(p),
        onWebGLError: () => callbacksRef.current.onWebGLError(),
      });
      engineRef.current = engine;
    } catch (err) {
      console.error('WebGL initialization failed:', err);
      setWebglFailed(true);
    }

    return () => {
      stopTour();
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [stopTour]);

  // Push reactive UI state into the Three.js engine without tearing down WebGL
  useEffect(() => {
    engineRef.current?.setLightingMode(lightingMode);
  }, [lightingMode]);

  useEffect(() => {
    engineRef.current?.setSeason(season);
  }, [season]);

  useEffect(() => {
    engineRef.current?.setBuildingLights(buildingLights);
  }, [buildingLights]);

  useEffect(() => {
    engineRef.current?.setCustomMarkers(customMarkers);
  }, [customMarkers]);

  useEffect(() => {
    engineRef.current?.setPinPlacementMode(pinPlacementMode);
  }, [pinPlacementMode]);

  useEffect(() => {
    engineRef.current?.selectBuilding(selectedBuildingId, true);
  }, [selectedBuildingId]);

  useEffect(() => {
    engineRef.current?.setLeftSafeInset(activePanel ? 404 : 24);
  }, [activePanel]);

  // Compute active navigation route whenever Navigate panel is active or routeActive is true
  const activeRoute = useMemo(() => {
    if (!routeActive && activePanel !== 'navigate') return null;
    return computeCampusRoute(navFromId, navToId, customMarkers);
  }, [routeActive, activePanel, navFromId, navToId, customMarkers]);

  useEffect(() => {
    engineRef.current?.setNavigationRoute(activeRoute);
    setIsWalking(false);
    setWalkProgress(0);
  }, [activeRoute]);

  const handleToggleTour = () => {
    if (isTouring) {
      stopTour();
      return;
    }
    setIsTouring(true);
    setPinPlacementMode(false);
    let idx = 0;
    setSelectedBuildingId(TOUR_SEQUENCE[0]);
    setActivePanel('directory');
    tourTimerRef.current = window.setInterval(() => {
      idx += 1;
      if (idx >= TOUR_SEQUENCE.length) {
        stopTour();
        setSelectedBuildingId(null);
        engineRef.current?.resetView();
      } else {
        setSelectedBuildingId(TOUR_SEQUENCE[idx]);
      }
    }, 4000);
  };

  const handleSelectBuilding = (id: string, roomId: string | null = null) => {
    stopTour();
    setSelectedBuildingId(id);
    setHighlightedRoomId(roomId);
    setActivePanel('directory');
  };

  const handleNavigateTo = (targetId: string) => {
    stopTour();
    if (navFromId === targetId) {
      setNavFromId(targetId === 'gate' ? 'dassam' : 'gate');
    }
    setNavToId(targetId);
    setRouteActive(true);
    setActivePanel('navigate');
  };

  const handleToggleBuildingLight = (buildingId: string) => {
    setBuildingLights((prev) => ({
      ...prev,
      [buildingId]: prev[buildingId] === false,
    }));
  };

  const handleSetAllLights = (on: boolean) => {
    setBuildingLights(Object.fromEntries(buildings.map((b) => [b.id, on])));
  };

  const litCount = useMemo(
    () => buildings.filter((b) => buildingLights[b.id] !== false).length,
    [buildings, buildingLights]
  );

  const handleToggleAllLights = () => {
    handleSetAllLights(litCount < buildings.length);
  };

  const handleToggleWalk = () => {
    if (!activeRoute) return;
    const next = !isWalking;
    setIsWalking(next);
    engineRef.current?.setLiveWalkActive(next);
  };

  const handleCreateMarker = async (payload: {
    title: string;
    category: MarkerCategory;
    description: string;
    worldX: number;
    worldZ: number;
  }) => {
    const { marker } = await createCustomMarker(payload);
    setCustomMarkers((prev) => [marker, ...prev]);
    engineRef.current?.flyToPoint(marker.worldX, marker.worldZ, 145);
  };

  const handleDeleteMarker = async (id: string) => {
    await deleteCustomMarker(id);
    setCustomMarkers((prev) => prev.filter((m) => m.id !== id));
    if (navFromId === id) setNavFromId('gate');
    if (navToId === id) setNavToId('library');
  };

  const pendingSyncCount = useMemo(
    () => customMarkers.filter((m) => m.pendingSync).length,
    [customMarkers]
  );

  return (
    <div
      className="relative h-screen w-screen overflow-hidden select-none bg-sky-100 dark:bg-slate-950"
      data-lighting={lightingMode}
      data-season={season}
      data-lit-count={litCount}
    >
      {/* Dedicated Isolated 3D WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Projected 3D Building & Custom Marker Labels */}
      <div ref={labelsLayerRef} className="pointer-events-none fixed inset-0 z-10 overflow-hidden" />

      {/* Graceful Fallback when WebGL is unavailable */}
      {webglFailed && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-slate-100 p-6 text-center dark:bg-slate-950">
          <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
              Usha Martin University Campus
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              3D WebGL acceleration is unavailable on this browser. You can still search classrooms, browse buildings, plan routes, and manage custom meeting spots using the toolbar above.
            </p>
          </div>
        </div>
      )}

      {/* Top 3-Zone Navigation Bar */}
      <TopBar
        activePanel={activePanel}
        onSelectPanel={(panel) => {
          stopTour();
          setActivePanel(panel);
          if (panel === 'navigate') setRouteActive(true);
          if (panel !== 'markers') setPinPlacementMode(false);
        }}
        isTouring={isTouring}
        onToggleTour={handleToggleTour}
      />

      {/* Active Pin Placement Prompt Banner */}
      {pinPlacementMode && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-20 z-30 -translate-x-1/2 rounded-lg border border-sky-400 bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          Click or tap anywhere on the 3D campus ground to place your pin
        </div>
      )}

      {/* Contextual Side / Mobile Bottom Sheet Panel (Only mounted when user opens a tool or taps a building) */}
      {activePanel && (
        <div className="pointer-events-none fixed inset-x-3 bottom-24 top-20 z-20 flex items-end sm:items-start sm:inset-x-auto sm:left-5 sm:bottom-24 sm:top-20">
          {activePanel === 'directory' && (
            <DirectoryPanel
              buildings={buildings}
              facilities={facilities}
              events={events}
              customMarkers={customMarkers}
              selectedBuildingId={selectedBuildingId}
              highlightedRoomId={highlightedRoomId}
              buildingLights={buildingLights}
              onSelectBuilding={handleSelectBuilding}
              onClearSelectedBuilding={() => {
                setSelectedBuildingId(null);
                setHighlightedRoomId(null);
              }}
              onSelectMarker={(markerId) => {
                const mk = customMarkers.find((m) => m.id === markerId);
                if (mk) {
                  engineRef.current?.flyToPoint(mk.worldX, mk.worldZ, 130);
                  setActivePanel('markers');
                }
              }}
              onNavigateTo={handleNavigateTo}
              onToggleBuildingLight={handleToggleBuildingLight}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'navigate' && (
            <NavigationPanel
              buildings={buildings}
              customMarkers={customMarkers}
              fromId={navFromId}
              toId={navToId}
              onChangeFrom={(id) => {
                setNavFromId(id);
                setRouteActive(true);
              }}
              onChangeTo={(id) => {
                setNavToId(id);
                setRouteActive(true);
              }}
              onSwap={() => {
                setNavFromId(navToId);
                setNavToId(navFromId);
                setRouteActive(true);
              }}
              route={activeRoute}
              isWalking={isWalking}
              walkProgress={walkProgress}
              onToggleWalk={handleToggleWalk}
              onClearRoute={() => {
                setRouteActive(false);
                setIsWalking(false);
                setWalkProgress(0);
                engineRef.current?.setNavigationRoute(null);
                engineRef.current?.resetView();
              }}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'markers' && (
            <MarkersPanel
              buildings={buildings}
              markers={customMarkers}
              pinPlacementMode={pinPlacementMode}
              pendingCoords={pendingPinCoords}
              onTogglePinPlacement={setPinPlacementMode}
              onCreateMarker={handleCreateMarker}
              onDeleteMarker={handleDeleteMarker}
              onFocusMarker={(mk) => engineRef.current?.flyToPoint(mk.worldX, mk.worldZ, 130)}
              onNavigateToMarker={handleNavigateTo}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'lights' && (
            <LightingPanel
              buildings={buildings}
              lightingMode={lightingMode}
              onChangeLighting={setLightingMode}
              buildingLights={buildingLights}
              onToggleBuildingLight={handleToggleBuildingLight}
              onSetAllLights={handleSetAllLights}
              onFocusBuilding={(id) => {
                setSelectedBuildingId(id);
              }}
              onClose={() => setActivePanel(null)}
            />
          )}
        </div>
      )}

      {/* Offline Connectivity Banner (only visible when offline) */}
      <OfflineBanner pendingCount={pendingSyncCount} />

      {/* Unified Collapsible Bottom Control Dock */}
      <BottomDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        lightingMode={lightingMode}
        onChangeLighting={setLightingMode}
        season={season}
        onChangeSeason={setSeason}
        litCount={litCount}
        totalBuildings={buildings.length}
        onToggleAllLights={handleToggleAllLights}
        onZoomIn={() => engineRef.current?.zoomBy(0.78)}
        onZoomOut={() => engineRef.current?.zoomBy(1.28)}
        onTopView={() => {
          stopTour();
          setSelectedBuildingId(null);
          engineRef.current?.topView();
        }}
        onResetView={() => {
          stopTour();
          setSelectedBuildingId(null);
          engineRef.current?.resetView();
        }}
      />
    </div>
  );
}
