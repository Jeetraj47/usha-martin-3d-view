import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDINGS,
  BuildingInfo,
  CustomMarker,
  LightingMode,
  METERS_PER_PX,
  MarkerCategory,
  SEASON_CONFIGS,
  Season,
  WX,
  WZ,
  getBuildingById,
} from '../data/campusData';
import { NavigationRoute, sampleRouteAtProgress } from '../utils/pathfinding';
import { BuiltCampusAssets, buildCampusArchitecture } from './buildings';
import { CampusLifeSystem, createCampusLifeSystem } from './campusLife';
import {
  FacadeTextureLibrary,
  createCampusGroundTexture,
  getGroundSurroundColor,
} from './textures';

export interface CampusEngineCallbacks {
  onSelectBuilding: (buildingId: string | null) => void;
  onSelectMarker: (markerId: string) => void;
  onPlacePin: (worldX: number, worldZ: number) => void;
  onWalkProgress?: (progress: number) => void;
  onWebGLError?: () => void;
}

const MARKER_COLORS: Record<MarkerCategory, number> = {
  meeting: 0x0284c7,
  study: 0x0d9488,
  event: 0xd97706,
  shuttle: 0x4f46e5,
  note: 0xe11d48,
};

const LABEL_PRIORITY = [
  'dassam',
  'gate',
  'baitarni',
  'koel',
  'library',
  'amanat',
  'damodar',
  'hundru',
  'gomti',
  'ground',
  'nescafe',
];

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CampusEngine {
  private container: HTMLElement;
  private labelsRoot: HTMLElement;
  private callbacks: CampusEngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envTex: THREE.Texture | null = null;
  private facadeLib!: FacadeTextureLibrary;
  private assets!: BuiltCampusAssets;

  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private groundMesh!: THREE.Mesh;
  private groundMat!: THREE.MeshStandardMaterial;
  private surroundMat!: THREE.MeshStandardMaterial;
  private groundTextures = new Map<Season, THREE.CanvasTexture>();

  private starField!: THREE.Points;
  private moonMesh!: THREE.Mesh;
  private seasonalParticles!: THREE.Points;
  private particleVelocities!: Float32Array;
  private particleCount = 420;

  // Dynamic life props (articulated walking students, moving cars & shuttle, enjoying groups)
  private campusLife!: CampusLifeSystem;

  // Selection & navigation & custom markers
  private haloMesh!: THREE.Mesh;
  private routeGroup = new THREE.Group();
  private walkerGuide!: THREE.Group;
  private customMarkerGroup = new THREE.Group();
  private customMarkerPickables: THREE.Object3D[] = [];
  private markerMeshList: Array<{ id: string; group: THREE.Group; baseY: number }> = [];
  private buildingLabelEls: Array<{ id: string; el: HTMLButtonElement; pos: THREE.Vector3; rank: number }> = [];
  private markerLabelEls: Array<{ id: string; el: HTMLButtonElement; pos: THREE.Vector3 }> = [];

  // Runtime state
  private lightingMode: LightingMode = 'day';
  private season: Season = 'spring';
  private buildingLightState: Record<string, boolean> = {};
  private selectedBuildingId: string | null = null;
  private pinPlacementMode = false;
  private activeRoute: NavigationRoute | null = null;
  private isWalkingRoute = false;
  private walkProgress = 0;
  private lastReportedWalkProgress = -1;

  // Smooth lighting interpolation targets
  private curSky = new THREE.Color(0xd4e7f7);
  private targetSky = new THREE.Color(0xd4e7f7);
  private curSunColor = new THREE.Color(0xfff1d6);
  private targetSunColor = new THREE.Color(0xfff1d6);
  private curSunIntensity = 1.48;
  private targetSunIntensity = 1.48;
  private curHemiSky = new THREE.Color(0xcce4fa);
  private targetHemiSky = new THREE.Color(0xcce4fa);
  private curHemiGround = new THREE.Color(0x6e624d);
  private targetHemiGround = new THREE.Color(0x6e624d);
  private curHemiIntensity = 0.68;
  private targetHemiIntensity = 0.68;
  private curEnvIntensity = 0.36;
  private targetEnvIntensity = 0.36;
  private curExposure = 0.98;
  private targetExposure = 0.98;
  private curNightFactor = 0;
  private targetNightFactor = 0;
  private leftSafeInset = 24;

  // Camera spherical coordinates
  private camNow = { a: -0.22, e: 0.78, r: 780, x: -75, z: 35 };
  private camGoal = { a: -0.22, e: 0.78, r: 780, x: -75, z: 35 };
  private camHome = { a: -0.22, e: 0.78, r: 780, x: -75, z: 35 };
  private width = 1;
  private height = 1;
  private reducedMotion = false;

  // Input handling
  private pointers = new Map<number, PointerEvent>();
  private pointerMoved = 0;
  private pinchDist = 0;
  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Scratch vectors (zero GC in render loop)
  private _v3 = new THREE.Vector3();
  private _v2 = new THREE.Vector2();
  private _hit = new THREE.Vector3();
  private _color = new THREE.Color();

  // Loop & cleanup
  private frameId = 0;
  private disposed = false;
  private lastTs = 0;
  private elapsed = 0;
  private extraDisposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
    geometries: [],
    materials: [],
  };

  constructor(
    container: HTMLElement,
    labelsRoot: HTMLElement,
    callbacks: CampusEngineCallbacks
  ) {
    this.container = container;
    this.labelsRoot = labelsRoot;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    for (const b of BUILDINGS) {
      this.buildingLightState[b.id] = b.defaultLightOn;
    }

    this.initRendererAndScene();
    this.initGroundAndEnvironment();
    this.initCampusContent();
    this.initAtmosphere();
    this.initDynamicLife();
    this.initNavigationVisuals();
    this.initLabels();
    this.bindEvents();
    this.applySeasonVisuals(this.season);
    this.updateLightingTargets();
    this.handleResize();
    Object.assign(this.camNow, this.camHome);
    Object.assign(this.camGoal, this.camHome);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private initRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    canvas.setAttribute('aria-label', 'Interactive 3D map of Usha Martin University campus');
    canvas.setAttribute('data-testid', 'campus-canvas');
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = this.curSky.clone();
    this.scene.fog = new THREE.Fog(this.curSky.getHex(), 820, 2300);

    // Procedural Studio Environment reflections on every device (intensity scales cleanly with day/night)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = this.curEnvIntensity;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, 1, 2, 4800);

    // Three-point warm/cool outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xcce4fa, 0x6e624d, 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.48);
    this.sunLight.position.set(-340, 420, 260);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.25;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xa5c8f0, 0.35);
    this.rimLight.position.set(360, 220, -320);
    this.scene.add(this.rimLight);
  }

  private initGroundAndEnvironment() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const X0 = -180;
    const Y0 = -120;
    const GW = 1680;
    const GH = 1040;

    const tex = createCampusGroundTexture(this.season, aniso, this.isSoftwareGl);
    this.groundTextures.set(this.season, tex);

    this.groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const groundGeo = new THREE.PlaneGeometry(GW * METERS_PER_PX, GH * METERS_PER_PX);
    this.extraDisposables.geometries.push(groundGeo);
    this.extraDisposables.materials.push(this.groundMat);

    this.groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(WX(X0 + GW / 2), 0, WZ(Y0 + GH / 2));
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    const surroundGeo = new THREE.PlaneGeometry(12000, 12000);
    this.surroundMat = new THREE.MeshStandardMaterial({
      color: getGroundSurroundColor(this.season),
      roughness: 0.96,
      metalness: 0,
    });
    this.extraDisposables.geometries.push(surroundGeo);
    this.extraDisposables.materials.push(this.surroundMat);

    const surround = new THREE.Mesh(surroundGeo, this.surroundMat);
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.8;
    surround.receiveShadow = true;
    this.scene.add(surround);
  }

  private initCampusContent() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.facadeLib = new FacadeTextureLibrary(aniso, this.isSoftwareGl);
    this.assets = buildCampusArchitecture(this.scene, this.facadeLib, aniso, this.isSoftwareGl);

    // Selection halo ring flush above ground
    const haloGeo = new THREE.RingGeometry(0.92, 1.0, 64);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.extraDisposables.geometries.push(haloGeo);
    this.extraDisposables.materials.push(haloMat);

    this.haloMesh = new THREE.Mesh(haloGeo, haloMat);
    this.haloMesh.rotation.x = -Math.PI / 2;
    this.haloMesh.visible = false;
    this.scene.add(this.haloMesh);

    this.scene.add(this.routeGroup);
    this.scene.add(this.customMarkerGroup);
  }

  private initAtmosphere() {
    // Night Starfield Dome
    const starCount = this.isSoftwareGl ? 320 : 750;
    const starPos = new Float32Array(starCount * 3);
    let s = 41;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < starCount; i++) {
      const theta = r() * Math.PI * 2;
      const phi = Math.acos(0.18 + r() * 0.82);
      const rad = 1650 + r() * 350;
      starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = rad * Math.cos(phi);
      starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2ecff,
      size: 4.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.extraDisposables.geometries.push(starGeo);
    this.extraDisposables.materials.push(starMat);
    this.starField = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starField);

    // Glowing Night Moon
    const moonGeo = new THREE.SphereGeometry(26, 20, 20);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.extraDisposables.geometries.push(moonGeo);
    this.extraDisposables.materials.push(moonMat);
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.set(520, 540, -680);
    this.scene.add(this.moonMesh);

    // Seasonal Atmosphere Particles (petals / rain / mist / fireflies)
    this.particleCount = this.isSoftwareGl ? 220 : 480;
    const pPos = new Float32Array(this.particleCount * 3);
    this.particleVelocities = new Float32Array(this.particleCount * 3);
    for (let i = 0; i < this.particleCount; i++) {
      pPos[i * 3] = (r() - 0.5) * 900;
      pPos[i * 3 + 1] = 4 + r() * 140;
      pPos[i * 3 + 2] = (r() - 0.5) * 650;
      this.particleVelocities[i * 3] = (r() - 0.5) * 6;
      this.particleVelocities[i * 3 + 1] = -(4 + r() * 8);
      this.particleVelocities[i * 3 + 2] = (r() - 0.5) * 6;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xf9a8d4,
      size: 2.6,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.extraDisposables.geometries.push(pGeo);
    this.extraDisposables.materials.push(pMat);
    this.seasonalParticles = new THREE.Points(pGeo, pMat);
    this.scene.add(this.seasonalParticles);
  }

  private initDynamicLife() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.campusLife = createCampusLifeSystem(this.scene, aniso, this.isSoftwareGl);
  }

  private initNavigationVisuals() {
    this.walkerGuide = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(2.4, 2.8, 0.5, 20);
    const coneGeo = new THREE.ConeGeometry(1.8, 4.2, 4);
    coneGeo.rotateX(Math.PI / 2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.85,
      roughness: 0.15,
    });
    this.extraDisposables.geometries.push(baseGeo, coneGeo);
    this.extraDisposables.materials.push(baseMat, coneMat);

    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 1.1;
    const arrow = new THREE.Mesh(coneGeo, coneMat);
    arrow.position.y = 3.2;
    this.walkerGuide.add(base, arrow);
    this.walkerGuide.visible = false;
    this.scene.add(this.walkerGuide);
  }

  private initLabels() {
    this.labelsRoot.innerHTML = '';
    this.buildingLabelEls = BUILDINGS.map((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = b.name;
      btn.dataset.buildingLabel = b.id;
      btn.className =
        'liquid-glass-tag pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-xl px-2.5 py-1 text-xs font-semibold transition-all';
      btn.style.willChange = 'transform';
      btn.onclick = (e) => {
        e.stopPropagation();
        this.callbacks.onSelectBuilding(b.id);
      };
      this.labelsRoot.appendChild(btn);
      const rank = LABEL_PRIORITY.indexOf(b.id);
      return {
        id: b.id,
        el: btn,
        pos: new THREE.Vector3(WX(b.px), b.top + 3.5, WZ(b.py)),
        rank: rank === -1 ? 99 : rank,
      };
    }).sort((a, b) => a.rank - b.rank);
    this.refreshLabelTheme();
  }

  private refreshLabelTheme() {
    for (const item of this.buildingLabelEls) {
      const active = item.id === this.selectedBuildingId;
      item.el.classList.toggle('liquid-glass-tag-active', active);
    }
  }

  // ==================== PUBLIC CONTROLS API ====================

  public setLightingMode(mode: LightingMode) {
    this.lightingMode = mode;
    this.updateLightingTargets();
    this.refreshLabelTheme();
  }

  public setSeason(season: Season) {
    if (this.season === season) return;
    this.season = season;
    this.applySeasonVisuals(season);
    this.updateLightingTargets();
  }

  public setBuildingLights(lights: Record<string, boolean>) {
    this.buildingLightState = { ...lights };
    this.applyBuildingLightIntensities();
  }

  public setPinPlacementMode(active: boolean) {
    this.pinPlacementMode = active;
    this.renderer.domElement.style.cursor = active ? 'crosshair' : 'grab';
  }

  public setLeftSafeInset(px: number) {
    this.leftSafeInset = px;
  }

  public selectBuilding(id: string | null, flyTo = true) {
    this.selectedBuildingId = id;
    this.refreshLabelTheme();
    if (!id) {
      this.haloMesh.visible = false;
      return;
    }
    const b = getBuildingById(id);
    if (!b) return;
    this.haloMesh.visible = true;
    this.haloMesh.position.set(WX(b.px), 0.45, WZ(b.py));
    this.haloMesh.scale.setScalar(b.radius);
    if (flyTo) this.flyToBuilding(b);
  }

  public flyToBuilding(b: BuildingInfo) {
    this.camGoal.x = WX(b.px);
    this.camGoal.z = WZ(b.py);
    this.camGoal.r = Math.min(480, b.view / Math.min(this.camera.aspect, 1));
    this.camGoal.e = b.id === 'gate' || b.id === 'koel' ? 0.28 : 0.52;
    if (b.face !== undefined) {
      const targetAngle = b.face + 0.35;
      this.camGoal.a = targetAngle + Math.round((this.camNow.a - targetAngle) / (2 * Math.PI)) * 2 * Math.PI;
    }
  }

  public flyToPoint(worldX: number, worldZ: number, radius = 145) {
    this.camGoal.x = worldX;
    this.camGoal.z = worldZ;
    this.camGoal.r = radius;
    this.camGoal.e = 0.54;
  }

  public resetView() {
    Object.assign(this.camGoal, this.camHome);
  }

  public topView() {
    Object.assign(this.camGoal, this.camHome, {
      a: Math.round(this.camNow.a / (2 * Math.PI)) * 2 * Math.PI,
      e: 1.52,
      r: this.camHome.r * 0.96,
    });
  }

  public zoomBy(factor: number) {
    this.camGoal.r = Math.min(1850, Math.max(55, this.camGoal.r * factor));
  }

  public setNavigationRoute(route: NavigationRoute | null) {
    this.activeRoute = route;
    this.isWalkingRoute = false;
    this.walkProgress = 0;
    this.walkerGuide.visible = false;

    // Clear previous route meshes
    while (this.routeGroup.children.length > 0) {
      const child = this.routeGroup.children[0] as THREE.Mesh;
      this.routeGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else if (child.material) (child.material as THREE.Material).dispose();
    }

    if (!route || route.points.length < 2) return;

    const curvePts = route.points.map((p) => new THREE.Vector3(p.x, 1.35, p.z));
    const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.18);
    const tubeGeo = new THREE.TubeGeometry(curve, Math.max(32, route.points.length * 14), 1.45, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.1,
    });
    const ribbon = new THREE.Mesh(tubeGeo, tubeMat);
    this.routeGroup.add(ribbon);

    // Start (emerald) and End (coral) beacons
    const startPt = route.points[0];
    const endPt = route.points[route.points.length - 1];
    const mkBeacon = (x: number, z: number, color: number) => {
      const ringGeo = new THREE.RingGeometry(2.6, 4.4, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(x, 0.55, z);
      this.routeGroup.add(ring);

      const postGeo = new THREE.CylinderGeometry(0.65, 0.65, 8.5, 12);
      const postMat = new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: 0.6 });
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, 4.5, z);
      this.routeGroup.add(post);
    };
    mkBeacon(startPt.x, startPt.z, 0x10b981);
    mkBeacon(endPt.x, endPt.z, 0xf43f5e);

    // Frame the midpoint of the route smoothly
    const midX = (startPt.x + endPt.x) / 2;
    const midZ = (startPt.z + endPt.z) / 2;
    const span = Math.hypot(endPt.x - startPt.x, endPt.z - startPt.z);
    this.camGoal.x = midX;
    this.camGoal.z = midZ;
    this.camGoal.r = Math.max(240, Math.min(760, span * 1.9));
    this.camGoal.e = 0.72;
  }

  public setLiveWalkActive(active: boolean) {
    if (!this.activeRoute) {
      this.isWalkingRoute = false;
      this.walkerGuide.visible = false;
      return;
    }
    this.isWalkingRoute = active;
    if (active) {
      if (this.walkProgress >= 0.99) this.walkProgress = 0;
      this.walkerGuide.visible = true;
    }
  }

  public setCustomMarkers(markers: CustomMarker[]) {
    // Clean old markers & labels
    while (this.customMarkerGroup.children.length > 0) {
      const g = this.customMarkerGroup.children[0];
      this.customMarkerGroup.remove(g);
      g.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
    this.customMarkerPickables = [];
    this.markerMeshList = [];
    for (const item of this.markerLabelEls) {
      item.el.remove();
    }
    this.markerLabelEls = [];

    for (const mk of markers) {
      const col = MARKER_COLORS[mk.category] ?? 0x0284c7;
      const g = new THREE.Group();
      g.position.set(mk.worldX, 0, mk.worldZ);

      // Ground disc
      const baseGeo = new THREE.RingGeometry(1.5, 2.8, 24);
      baseGeo.rotateX(-Math.PI / 2);
      const baseMat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = 0.35;
      g.add(baseMesh);

      // Pin stem + teardrop beacon head
      const stemGeo = new THREE.CylinderGeometry(0.32, 0.14, 7.5, 10);
      const stemMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.5 });
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 4.0;
      stem.userData.markerId = mk.id;
      g.add(stem);

      const headGeo = new THREE.OctahedronGeometry(2.6, 1);
      const headMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: new THREE.Color(col),
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.25,
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 9.2;
      head.userData.markerId = mk.id;
      g.add(head);

      this.customMarkerGroup.add(g);
      this.customMarkerPickables.push(stem, head);
      this.markerMeshList.push({ id: mk.id, group: g, baseY: 9.2 });

      // Projected label badge (frosted tinted Liquid Glass)
      const rCol = (col >> 16) & 255;
      const gCol = (col >> 8) & 255;
      const bCol = col & 255;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = mk.title;
      btn.dataset.markerLabel = mk.id;
      btn.className =
        'pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-xl px-2.5 py-0.5 text-[11px] font-semibold text-white transition-all';
      btn.style.background = `linear-gradient(135deg, rgba(${rCol}, ${gCol}, ${bCol}, 0.78), rgba(${rCol}, ${gCol}, ${bCol}, 0.56))`;
      btn.style.backdropFilter = 'blur(14px) saturate(185%)';
      btn.style.setProperty('-webkit-backdrop-filter', 'blur(14px) saturate(185%)');
      btn.style.border = '1px solid rgba(255, 255, 255, 0.52)';
      btn.style.boxShadow =
        'inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 6px 16px -4px rgba(15, 23, 42, 0.32)';
      btn.onclick = (e) => {
        e.stopPropagation();
        this.callbacks.onSelectMarker(mk.id);
      };
      this.labelsRoot.appendChild(btn);
      this.markerLabelEls.push({
        id: mk.id,
        el: btn,
        pos: new THREE.Vector3(mk.worldX, 13.5, mk.worldZ),
      });
    }
  }

  // ==================== LIGHTING & SEASON UPDATES ====================

  private applySeasonVisuals(season: Season) {
    const cfg = SEASON_CONFIGS[season];
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    let tex = this.groundTextures.get(season);
    if (!tex) {
      tex = createCampusGroundTexture(season, aniso, this.isSoftwareGl);
      this.groundTextures.set(season, tex);
    }
    this.groundMat.map = tex;
    this.groundMat.roughness = season === 'monsoon' ? 0.52 : 0.92;
    this.groundMat.needsUpdate = true;
    this.surroundMat.color.setHex(getGroundSurroundColor(season));

    // Update tree canopy colors dynamically per season
    const colors = cfg.foliageHexes.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < this.assets.foliageBaseSeeds.length; i++) {
      this.assets.foliageMesh.setColorAt(i, colors[this.assets.foliageBaseSeeds[i] % colors.length]);
    }
    if (this.assets.foliageMesh.instanceColor) {
      this.assets.foliageMesh.instanceColor.needsUpdate = true;
    }

    // Update seasonal particle appearance
    const pMat = this.seasonalParticles.material as THREE.PointsMaterial;
    if (season === 'spring') {
      pMat.color.setHex(0xf9a8d4);
      pMat.size = 2.6;
      pMat.opacity = 0.72;
    } else if (season === 'summer') {
      pMat.color.setHex(0xfef08a);
      pMat.size = 2.4;
      pMat.opacity = this.lightingMode === 'night' ? 0.85 : 0.28;
    } else if (season === 'monsoon') {
      pMat.color.setHex(0xcbd5e1);
      pMat.size = 3.2;
      pMat.opacity = 0.68;
    } else {
      pMat.color.setHex(0xf1f5f9);
      pMat.size = 3.0;
      pMat.opacity = 0.62;
    }
  }

  private updateLightingTargets() {
    const sCfg = SEASON_CONFIGS[this.season];
    if (this.lightingMode === 'day') {
      this.targetSky.setHex(sCfg.skyDayHex);
      this.targetSunColor.setHex(this.season === 'monsoon' ? 0xdbe5ef : 0xfff0d4);
      this.targetSunIntensity = this.season === 'monsoon' ? 1.0 : 1.48;
      this.targetHemiSky.setHex(this.season === 'monsoon' ? 0xb8c7d6 : 0xcce4fa);
      this.targetHemiGround.setHex(0x6e624d);
      this.targetHemiIntensity = 0.68;
      this.targetEnvIntensity = 0.34;
      this.targetExposure = 0.96;
      this.targetNightFactor = 0.0;
    } else if (this.lightingMode === 'golden') {
      this.targetSky.setHex(sCfg.skyGoldenHex);
      this.targetSunColor.setHex(0xffa352);
      this.targetSunIntensity = 1.42;
      this.targetHemiSky.setHex(0xfcba7a);
      this.targetHemiGround.setHex(0x4a3b38);
      this.targetHemiIntensity = 0.52;
      this.targetEnvIntensity = 0.2;
      this.targetExposure = 0.94;
      this.targetNightFactor = 0.45;
    } else {
      this.targetSky.setHex(0x070e1d);
      this.targetSunColor.setHex(0x6b93d6);
      this.targetSunIntensity = 0.24;
      this.targetHemiSky.setHex(0x16294a);
      this.targetHemiGround.setHex(0x070b14);
      this.targetHemiIntensity = 0.18;
      this.targetEnvIntensity = 0.04;
      this.targetExposure = 0.88;
      this.targetNightFactor = 1.0;
    }
    this.applyBuildingLightIntensities();
  }

  private applyBuildingLightIntensities() {
    const modeBoost =
      this.lightingMode === 'night' ? 1.35 : this.lightingMode === 'golden' ? 0.65 : 0.12;

    for (const [id, target] of this.assets.buildingLights.entries()) {
      const isOn = this.buildingLightState[id] !== false;
      const facadeLevel = isOn ? 1.55 * modeBoost : 0;
      const signLevel = isOn ? 1.05 * modeBoost : 0;
      const fixtureLevel = isOn ? 2.4 * modeBoost : 0;
      const spillOpacity = isOn ? (this.lightingMode === 'night' ? 0.62 : this.lightingMode === 'golden' ? 0.26 : 0) : 0;

      for (const m of target.facadeMaterials) {
        m.emissiveIntensity = facadeLevel;
      }
      for (const m of target.signMaterials) {
        m.emissiveIntensity = signLevel;
      }
      for (const mesh of target.lampGlowMeshes) {
        (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = fixtureLevel;
      }
      for (const plane of target.spillPlanes) {
        (plane.material as THREE.MeshBasicMaterial).opacity = spillOpacity;
      }
      if (target.accentLight) {
        target.accentLight.intensity = isOn && this.lightingMode === 'night' ? 58 : isOn && this.lightingMode === 'golden' ? 18 : 0;
      }
    }
  }

  // ==================== INPUT & RESIZE EVENTS ====================

  private handleResize = () => {
    this.width = Math.max(1, this.container.clientWidth);
    this.height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    const wide = this.width > 760;
    this.camHome = {
      a: -0.22,
      e: wide ? 0.78 : 1.02,
      r: wide ? Math.max(720, 1180 / this.camera.aspect) : Math.max(680, 920 / this.camera.aspect),
      x: wide ? -55 : -30,
      z: 35,
    };
    if (!this.selectedBuildingId && !this.activeRoute) {
      Object.assign(this.camGoal, this.camHome);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointers.set(e.pointerId, e);
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.pointerMoved = 0;
    if (!this.pinPlacementMode) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.clientX;
    const dy = e.clientY - prev.clientY;
    this.pointers.set(e.pointerId, e);
    this.pointerMoved += Math.abs(dx) + Math.abs(dy);

    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (this.pinchDist > 0 && d > 0) {
        this.zoomBy(this.pinchDist / d);
      }
      this.pinchDist = d;
      return;
    }

    if (e.buttons === 2 || e.shiftKey) {
      // Right-drag or Shift-drag pans horizontally
      const panScale = this.camNow.r * 0.0012;
      const cosA = Math.cos(this.camNow.a);
      const sinA = Math.sin(this.camNow.a);
      this.camGoal.x -= (dx * cosA + dy * sinA) * panScale;
      this.camGoal.z -= (-dx * sinA + dy * cosA) * panScale;
    } else {
      this.camGoal.a -= dx * 0.0058;
      this.camGoal.e = Math.min(1.52, Math.max(0.12, this.camGoal.e + dy * 0.0042));
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.pinchDist = 0;
    this.renderer.domElement.style.cursor = this.pinPlacementMode ? 'crosshair' : 'grab';

    if (e.type !== 'pointerup' || this.pointerMoved >= 7) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this._v2.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this._v2, this.camera);

    if (this.pinPlacementMode) {
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this._hit)) {
        const clampedX = Math.max(-520, Math.min(520, Math.round(this._hit.x)));
        const clampedZ = Math.max(-360, Math.min(360, Math.round(this._hit.z)));
        this.callbacks.onPlacePin(clampedX, clampedZ);
      }
      return;
    }

    // Check custom markers first
    const markerHits = this.raycaster.intersectObjects(this.customMarkerPickables, false);
    if (markerHits.length > 0 && markerHits[0].object.userData.markerId) {
      this.callbacks.onSelectMarker(markerHits[0].object.userData.markerId);
      return;
    }

    // Check buildings
    const bHits = this.raycaster.intersectObjects(this.assets.pickables, false);
    if (bHits.length > 0 && bHits[0].object.userData.buildingId) {
      this.callbacks.onSelectBuilding(bHits[0].object.userData.buildingId);
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    this.zoomBy(factor);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLError?.();
  };

  private bindEvents() {
    const cv = this.renderer.domElement;
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    cv.addEventListener('pointerdown', this.onPointerDown);
    cv.addEventListener('pointermove', this.onPointerMove);
    cv.addEventListener('pointerup', this.onPointerUp);
    cv.addEventListener('pointercancel', this.onPointerUp);
    cv.addEventListener('wheel', this.onWheel, { passive: false });
    cv.addEventListener('contextmenu', this.onContextMenu);
    cv.addEventListener('webglcontextlost', this.onContextLost);
  }

  // ==================== ANIMATION LOOP ====================

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    this.lastTs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.004, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.elapsed += dt;

      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);
      this.projectLabels();

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  private stepSimulation(dt: number) {
    // 1. Keyboard WASD / Arrow camera pan
    const panSpeed = this.camNow.r * 0.45 * dt;
    const cosA = Math.cos(this.camNow.a);
    const sinA = Math.sin(this.camNow.a);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      this.camGoal.x -= sinA * panSpeed;
      this.camGoal.z -= cosA * panSpeed;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      this.camGoal.x += sinA * panSpeed;
      this.camGoal.z += cosA * panSpeed;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      this.camGoal.x -= cosA * panSpeed;
      this.camGoal.z += sinA * panSpeed;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      this.camGoal.x += cosA * panSpeed;
      this.camGoal.z -= sinA * panSpeed;
    }

    // Clamp pan to campus basin
    this.camGoal.x = Math.max(-520, Math.min(520, this.camGoal.x));
    this.camGoal.z = Math.max(-380, Math.min(380, this.camGoal.z));

    // 2. Smooth exponential damping for camera
    const damp = this.reducedMotion ? 1 : 1 - Math.exp(-6.5 * dt);
    this.camNow.a += (this.camGoal.a - this.camNow.a) * damp;
    this.camNow.e += (this.camGoal.e - this.camNow.e) * damp;
    this.camNow.r += (this.camGoal.r - this.camNow.r) * damp;
    this.camNow.x += (this.camGoal.x - this.camNow.x) * damp;
    this.camNow.z += (this.camGoal.z - this.camNow.z) * damp;

    this.camera.position.set(
      this.camNow.x + this.camNow.r * Math.cos(this.camNow.e) * Math.sin(this.camNow.a),
      this.camNow.r * Math.sin(this.camNow.e),
      this.camNow.z + this.camNow.r * Math.cos(this.camNow.e) * Math.cos(this.camNow.a)
    );
    this.camera.lookAt(this.camNow.x, 6, this.camNow.z);
    this.camera.updateMatrixWorld();

    // 3. Smooth Lighting, Environment IBL & Sky Interpolation
    const ld = this.reducedMotion ? 1 : 1 - Math.exp(-5.5 * dt);
    this.curSky.lerp(this.targetSky, ld);
    this.curSunColor.lerp(this.targetSunColor, ld);
    this.curHemiSky.lerp(this.targetHemiSky, ld);
    this.curHemiGround.lerp(this.targetHemiGround, ld);
    this.curSunIntensity += (this.targetSunIntensity - this.curSunIntensity) * ld;
    this.curHemiIntensity += (this.targetHemiIntensity - this.curHemiIntensity) * ld;
    this.curEnvIntensity += (this.targetEnvIntensity - this.curEnvIntensity) * ld;
    this.curExposure += (this.targetExposure - this.curExposure) * ld;
    this.curNightFactor += (this.targetNightFactor - this.curNightFactor) * ld;

    (this.scene.background as THREE.Color).copy(this.curSky);
    this.scene.environmentIntensity = this.curEnvIntensity;
    this.renderer.toneMappingExposure = this.curExposure;
    this.rimLight.intensity = 0.28 * (1 - this.curNightFactor * 0.8);

    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.curSky);
    const sCfg = SEASON_CONFIGS[this.season];
    fog.near = (this.camNow.r + 180) / sCfg.fogDensityMultiplier;
    fog.far = (this.camNow.r + 1050) / sCfg.fogDensityMultiplier;

    this.sunLight.color.copy(this.curSunColor);
    this.sunLight.intensity = this.curSunIntensity;
    this.hemiLight.color.copy(this.curHemiSky);
    this.hemiLight.groundColor.copy(this.curHemiGround);
    this.hemiLight.intensity = this.curHemiIntensity;

    // Position sun/moon dynamically based on lighting mode + keep shadow frustum tight
    const sunY = this.lightingMode === 'golden' ? 165 : this.lightingMode === 'night' ? 290 : 410;
    const sunX = this.lightingMode === 'golden' ? -480 : this.lightingMode === 'night' ? 280 : -320;
    const sunZ = this.lightingMode === 'golden' ? 320 : this.lightingMode === 'night' ? -280 : 240;
    this.sunLight.target.position.set(this.camNow.x, 0, this.camNow.z);
    this.sunLight.position.set(this.camNow.x + sunX, sunY, this.camNow.z + sunZ);

    if (!this.isSoftwareGl) {
      const span = Math.min(480, Math.max(100, this.camNow.r * 0.52));
      this.sunLight.shadow.camera.left = -span;
      this.sunLight.shadow.camera.right = span;
      this.sunLight.shadow.camera.top = span;
      this.sunLight.shadow.camera.bottom = -span;
      this.sunLight.shadow.camera.near = 40;
      this.sunLight.shadow.camera.far = 1400;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    // Night stars, moon, streetlamps, and vehicle headlights
    (this.starField.material as THREE.PointsMaterial).opacity = Math.max(0, (this.curNightFactor - 0.35) / 0.65);
    (this.moonMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (this.curNightFactor - 0.3) / 0.7);
    for (const m of this.assets.streetLampHeads) {
      m.emissiveIntensity = this.curNightFactor * 2.4;
    }
    for (const s of this.assets.streetLampSpills) {
      (s.material as THREE.MeshBasicMaterial).opacity = this.curNightFactor * 0.38;
    }
    for (const m of this.assets.vehicleHeadlights) {
      m.emissiveIntensity = this.curNightFactor * 2.2;
    }

    // 4. Seasonal Particles & Dynamic Campus Atmosphere
    if (!this.reducedMotion) {
      const posAttr = this.seasonalParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speedMult = this.season === 'monsoon' ? 6.5 : this.season === 'spring' ? 1.15 : 0.75;
      for (let i = 0; i < this.particleCount; i++) {
        const ix = i * 3;
        arr[ix] += (this.particleVelocities[ix] + (this.season === 'monsoon' ? -12 : Math.sin(this.elapsed + i) * 2.2)) * dt;
        arr[ix + 1] += this.particleVelocities[ix + 1] * speedMult * dt;
        arr[ix + 2] += this.particleVelocities[ix + 2] * dt;
        if (arr[ix + 1] < 2) {
          arr[ix + 1] = 120 + (i % 40);
          arr[ix] = ((i * 73) % 900) - 450;
          arr[ix + 2] = ((i * 53) % 650) - 325;
        }
      }
      posAttr.needsUpdate = true;

      // Pond shimmer + fluttering flag
      this.assets.flagMesh.rotation.y = Math.sin(this.elapsed * 3.4) * 0.16;
      const pondMat = this.assets.pondMesh.material as THREE.MeshStandardMaterial;
      pondMat.roughness = 0.1 + Math.sin(this.elapsed * 2.0) * 0.03;

      // Gentle float on custom marker heads
      for (const mk of this.markerMeshList) {
        const head = mk.group.children[2];
        if (head) {
          head.position.y = mk.baseY + Math.sin(this.elapsed * 2.4 + mk.group.position.x * 0.05) * 0.6;
          head.rotation.y += dt * 1.1;
        }
      }
    }

    // Articulated walking humans, realistic moving cars/shuttle, and enjoying groups
    this.campusLife.update(dt, this.elapsed, this.curNightFactor, this.reducedMotion);

    // 5. Real-time Navigation Live Walk Simulation
    if (this.activeRoute && this.isWalkingRoute) {
      const durationSec = Math.max(8, Math.min(24, this.activeRoute.totalDistanceMeters / 22));
      this.walkProgress = Math.min(1, this.walkProgress + dt / durationSec);
      const sample = sampleRouteAtProgress(this.activeRoute.points, this.walkProgress);
      this.walkerGuide.visible = true;
      this.walkerGuide.position.set(sample.x, 0, sample.z);
      this.walkerGuide.rotation.y = sample.yaw;

      // Gently follow walker with camera
      this.camGoal.x = sample.x;
      this.camGoal.z = sample.z;
      this.camGoal.r = Math.min(this.camGoal.r, 175);

      const roundedPct = Math.round(this.walkProgress * 100);
      if (roundedPct !== this.lastReportedWalkProgress) {
        this.lastReportedWalkProgress = roundedPct;
        this.callbacks.onWalkProgress?.(this.walkProgress);
      }
      if (this.walkProgress >= 1) {
        this.isWalkingRoute = false;
      }
    }
  }

  private projectLabels() {
    const used: Array<{ x: number; y: number; w: number }> = [];
    const minLeft = this.width >= 640 ? this.leftSafeInset : 20;
    const sorted = [...this.buildingLabelEls].sort(
      (a, b) => Number(b.id === this.selectedBuildingId) - Number(a.id === this.selectedBuildingId) || a.rank - b.rank
    );

    for (const item of sorted) {
      this._v3.copy(item.pos).project(this.camera);
      const x = ((this._v3.x + 1) / 2) * this.width;
      const y = ((1 - this._v3.y) / 2) * this.height;
      const w = item.el.offsetWidth || 88;
      const offscreen =
        this._v3.z > 1 ||
        x - w / 2 < minLeft ||
        x + w / 2 > this.width - 16 ||
        y < 76 ||
        y > this.height - 108;
      const clash =
        offscreen ||
        used.some((u) => Math.abs(u.x - x) < (u.w + w) / 2 + 10 && Math.abs(u.y - y) < 30);
      const hide = this.selectedBuildingId ? item.id !== this.selectedBuildingId && clash : clash;
      item.el.style.visibility = hide ? 'hidden' : 'visible';
      if (!hide) {
        used.push({ x, y, w });
        item.el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }

    for (const mk of this.markerLabelEls) {
      this._v3.copy(mk.pos).project(this.camera);
      const x = ((this._v3.x + 1) / 2) * this.width;
      const y = ((1 - this._v3.y) / 2) * this.height;
      const w = mk.el.offsetWidth || 96;
      const offscreen =
        this._v3.z > 1 ||
        x - w / 2 < minLeft ||
        x + w / 2 > this.width - 16 ||
        y < 76 ||
        y > this.height - 108;
      const clash =
        offscreen ||
        used.some((u) => Math.abs(u.x - x) < (u.w + w) / 2 + 8 && Math.abs(u.y - y) < 28);
      mk.el.style.visibility = clash ? 'hidden' : 'visible';
      if (!clash) {
        used.push({ x, y, w });
        mk.el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const cv = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    cv.removeEventListener('pointerdown', this.onPointerDown);
    cv.removeEventListener('pointermove', this.onPointerMove);
    cv.removeEventListener('pointerup', this.onPointerUp);
    cv.removeEventListener('pointercancel', this.onPointerUp);
    cv.removeEventListener('wheel', this.onWheel);
    cv.removeEventListener('contextmenu', this.onContextMenu);
    cv.removeEventListener('webglcontextlost', this.onContextLost);

    this.facadeLib.dispose();
    this.campusLife?.dispose();
    for (const tex of this.groundTextures.values()) tex.dispose();
    this.envTex?.dispose();
    for (const g of this.assets.disposables.geometries) g.dispose();
    for (const m of this.assets.disposables.materials) m.dispose();
    for (const t of this.assets.disposables.textures) t.dispose();
    for (const g of this.extraDisposables.geometries) g.dispose();
    for (const m of this.extraDisposables.materials) m.dispose();

    this.renderer.dispose();
    if (cv.parentElement === this.container) {
      this.container.removeChild(cv);
    }
    this.labelsRoot.innerHTML = '';
  }
}
