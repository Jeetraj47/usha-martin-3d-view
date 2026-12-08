import * as THREE from 'three';
import {
  CAMPUS_BOUND,
  CAMPUS_POND,
  CAMPUS_ROADS,
  WX,
  WZ,
} from '../data/campusData';
import {
  FacadeStyle,
  FacadeTextureLibrary,
  createRadialGlowTexture,
  createSignTexture,
} from './textures';

export interface BuildingLightTarget {
  buildingId: string;
  facadeMaterials: THREE.MeshStandardMaterial[];
  signMaterials: THREE.MeshStandardMaterial[];
  lampGlowMeshes: THREE.Mesh[];
  spillPlanes: THREE.Mesh[];
  accentLight?: THREE.PointLight;
}

export interface BuiltCampusAssets {
  pickables: THREE.Object3D[];
  buildingLights: Map<string, BuildingLightTarget>;
  streetLampHeads: THREE.MeshStandardMaterial[];
  streetLampSpills: THREE.Mesh[];
  vehicleHeadlights: THREE.MeshStandardMaterial[];
  foliageMesh: THREE.InstancedMesh;
  foliageBaseSeeds: number[];
  pondMesh: THREE.Mesh;
  flagMesh: THREE.Mesh;
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures: THREE.Texture[] };
}

export function buildCampusArchitecture(
  scene: THREE.Scene,
  facadeLib: FacadeTextureLibrary,
  anisotropy: number,
  isSoftwareGl: boolean
): BuiltCampusAssets {
  const pickables: THREE.Object3D[] = [];
  const buildingLights = new Map<string, BuildingLightTarget>();
  const streetLampHeads: THREE.MeshStandardMaterial[] = [];
  const streetLampSpills: THREE.Mesh[] = [];
  const vehicleHeadlights: THREE.MeshStandardMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const warmGlowTex = createRadialGlowTexture('#FFD48A', anisotropy);
  textures.push(warmGlowTex);

  const ensureLightTarget = (id: string): BuildingLightTarget => {
    let t = buildingLights.get(id);
    if (!t) {
      t = {
        buildingId: id,
        facadeMaterials: [],
        signMaterials: [],
        lampGlowMeshes: [],
        spillPlanes: [],
      };
      buildingLights.set(id, t);
    }
    return t;
  };

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const sharedMats = new Map<string, THREE.MeshStandardMaterial>();
  const stdMat = (color: number, roughness = 0.82, metalness = 0.05): THREE.MeshStandardMaterial => {
    const key = `${color}_${roughness}_${metalness}`;
    let m = sharedMats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      sharedMats.set(key, m);
      materials.push(m);
    }
    return m;
  };

  const add = (mesh: THREE.Mesh, g: THREE.Group, id: string | null) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    if (id) {
      mesh.userData.buildingId = id;
      pickables.push(mesh);
    }
    return mesh;
  };

  const box = (
    g: THREE.Group,
    id: string | null,
    w: number,
    h: number,
    d: number,
    c: number | THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    roughness = 0.8,
    metalness = 0.05
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geometries.push(geo);
    const m = new THREE.Mesh(
      geo,
      typeof c === 'number' ? stdMat(c, roughness, metalness) : c
    );
    m.position.set(x, y, z);
    return add(m, g, id);
  };

  const cyl = (
    g: THREE.Group,
    id: string | null,
    r: number,
    h: number,
    c: number | THREE.Material,
    x: number,
    y: number,
    z: number,
    seg = 14,
    roughness = 0.72,
    metalness = 0.1
  ) => {
    const geo = new THREE.CylinderGeometry(r, r, h, seg);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, typeof c === 'number' ? stdMat(c, roughness, metalness) : c);
    m.position.set(x, y, z);
    return add(m, g, id);
  };

  const facadeMatForBuilding = (
    id: string,
    style: FacadeStyle,
    w: number,
    h: number,
    fh: number
  ): THREE.MeshStandardMaterial => {
    const bundle = facadeLib.get(style, w, h, fh);
    const isGlazed = style === 'blue' || style === 'green';
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bundle.albedo,
      roughnessMap: bundle.roughness,
      roughness: isGlazed ? 0.32 : 0.85,
      metalness: isGlazed ? 0.28 : 0.06,
      emissive: new THREE.Color(0xffdfa6),
      emissiveMap: bundle.emissive,
      emissiveIntensity: 0,
    });
    materials.push(mat);
    ensureLightTarget(id).facadeMaterials.push(mat);
    return mat;
  };

  const relief = (
    g: THREE.Group,
    style: FacadeStyle,
    w: number,
    h: number,
    d: number,
    x: number,
    z: number,
    y0: number,
    fh: number
  ) => {
    const list: Array<[number, number, number, number, number, number]> = [];
    const faces: Array<[number, number, number, number]> = [
      [w, 0, d / 2, 0],
      [w, 0, -d / 2, 0],
      [d, w / 2, 0, 1],
      [d, -w / 2, 0, 1],
    ];
    const put = (
      side: number,
      ox: number,
      oz: number,
      u: number,
      y: number,
      len: number,
      th: number,
      out: number
    ) => {
      const sx = Math.sign(ox);
      const sz = Math.sign(oz);
      list.push(
        side
          ? [x + ox + (sx * out) / 2, y, z + u, out, th, len]
          : [x + u, y, z + oz + (sz * out) / 2, len, th, out]
      );
    };

    faces.forEach(([W, ox, oz, side]) => {
      const floors = Math.round(h / fh);
      if (style === 'dassam') {
        const n = Math.max(1, Math.round(W / 9));
        const bw = W / n;
        for (let i = 0; i <= n; i++) put(side, ox, oz, -W / 2 + i * bw, y0 + h / 2, 0.7, h, 0.7);
        for (let f = 1; f < floors; f++) put(side, ox, oz, 0, y0 + f * fh, W, 0.24, 0.36);
        return;
      }
      if (style === 'amanat') {
        const n = Math.max(1, Math.round(W / 4.8));
        const bw = W / n;
        for (let i = 0; i <= n; i++) put(side, ox, oz, -W / 2 + i * bw, y0 + h / 2, 0.35, h, 0.55);
        for (let f = 1; f < floors; f++) put(side, ox, oz, 0, y0 + f * fh, W + 0.4, 0.3, 0.55);
        return;
      }
      const cfg = {
        cream: [3.6, 0.44, 0.8, 1],
        hostel: [4, 0.5, 0.8, 0.9],
        koel: [4.5, 0.44, 0.7, 1],
      }[style as 'cream' | 'hostel' | 'koel'];
      if (!cfg) return;
      const [bay, frac, lo, hi] = cfg;
      const n = Math.max(1, Math.round(W / bay));
      const bw = W / n;
      for (let f = 0; f < floors; f++) {
        for (let i = 0; i < n; i++) {
          const u = -W / 2 + (i + 0.5) * bw;
          put(side, ox, oz, u, y0 + (f + 1) * fh - hi + 0.25, bw * frac + 0.5, 0.2, 0.7);
          put(side, ox, oz, u, y0 + f * fh + lo - 0.1, bw * frac + 0.3, 0.16, 0.35);
        }
        if (f) put(side, ox, oz, 0, y0 + f * fh, W + 0.3, 0.25, 0.28);
      }
      put(side, ox, oz, 0, y0 + 0.45, W + 0.2, 0.9, 0.3);
    });

    if (list.length === 0) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geometries.push(geo);
    const col =
      style === 'dassam'
        ? 0xf7f8f5
        : style === 'amanat'
        ? 0xe8f0ef
        : style === 'hostel'
        ? 0xdcd6ca
        : 0xf5ecd9;
    const im = new THREE.InstancedMesh(geo, stdMat(col, 0.78, 0.04), list.length);
    const dummy = new THREE.Object3D();
    list.forEach(([a, b, c, sx, sy, sz], i) => {
      dummy.position.set(a, b, c);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = true;
    im.receiveShadow = true;
    g.add(im);
  };

  const block = (
    g: THREE.Group,
    id: string,
    style: FacadeStyle,
    w: number,
    h: number,
    d: number,
    x: number,
    z: number,
    y0 = 0,
    fh = 3.6,
    roof = 0xc9c2b4
  ) => {
    const a = facadeMatForBuilding(id, style, d, h, fh);
    const b = facadeMatForBuilding(id, style, w, h, fh);
    const t = stdMat(roof, 0.92, 0.02);
    box(g, id, w, h, d, [a, a, t, t, b, b], x, y0 + h / 2, z);
    relief(g, style, w, h, d, x, z, y0, fh);
  };

  const parapet = (
    g: THREE.Group,
    id: string,
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: number
  ) => {
    [
      [w + 0.6, 0.95, x, z + d / 2],
      [w + 0.6, 0.95, x, z - d / 2],
    ].forEach(([a, h, px, pz]) => box(g, id, a, h, 0.6, c, px, y + h / 2, pz));
    [x - w / 2, x + w / 2].forEach((px) => box(g, id, 0.6, 0.95, d, c, px, y + 0.475, z));
  };

  const sign = (
    g: THREE.Group,
    id: string | null,
    text: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: string,
    bg?: string
  ) => {
    const tex = createSignTexture(text, w, h, color, anisotropy, bg);
    textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.35,
      transparent: !bg,
      roughness: 0.45,
      metalness: 0.08,
      emissive: new THREE.Color(bg ? 0xffe8cc : color),
      emissiveMap: tex,
      emissiveIntensity: 0,
    });
    materials.push(mat);
    if (id) ensureLightTarget(id).signMaterials.push(mat);
    const geo = new THREE.PlaneGeometry(w, h);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  const gable = (
    g: THREE.Group,
    id: string | null,
    w: number,
    d: number,
    rise: number,
    c: number,
    x: number,
    y: number,
    z: number
  ) => {
    const shape = new THREE.Shape([
      new THREE.Vector2(-d / 2, 0),
      new THREE.Vector2(d / 2, 0),
      new THREE.Vector2(0, rise),
    ]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(Math.PI / 2);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, stdMat(c, 0.72, 0.08));
    m.position.set(x, y, z);
    return add(m, g, id);
  };

  const addSpillGlow = (g: THREE.Group, id: string, x: number, z: number, radius: number) => {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    geometries.push(geo);
    const mat = new THREE.MeshBasicMaterial({
      map: warmGlowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materials.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.14, z);
    g.add(m);
    ensureLightTarget(id).spillPlanes.push(m);
    return m;
  };

  const addEntranceFixture = (g: THREE.Group, id: string, x: number, y: number, z: number, radius = 0.55) => {
    const geo = new THREE.SphereGeometry(radius, 10, 10);
    geometries.push(geo);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: new THREE.Color(0xffcc70),
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    materials.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    ensureLightTarget(id).lampGlowMeshes.push(m);
    return m;
  };

  const rooftop = (g: THREE.Group, id: string, x: number, y: number, z: number, w: number, d: number) => {
    box(g, id, 5, 2.8, 4, 0xd9d3c6, x - w * 0.22, y + 1.4, z - d * 0.15);
    box(g, id, 5.6, 0.35, 4.6, 0xb9b2a3, x - w * 0.22, y + 2.95, z - d * 0.15);
    for (let i = 0; i < 3; i++) {
      const tx = x + w * 0.1 + i * 3.2;
      const tz = z - d * 0.22;
      box(g, id, 2.4, 0.5, 2.4, 0x8d867a, tx, y + 0.25, tz);
      cyl(g, id, 1.15, 2.1, 0x26282b, tx, y + 1.55, tz, 12, 0.4, 0.2);
    }
    for (let i = 0; i < 4; i++) {
      box(g, id, 1.6, 0.85, 1.1, 0xbfc3c6, x - w * 0.3 + i * 2.6, y + 0.425, z + d * 0.24, 0.5, 0.35);
    }
  };

  const groupAt = (px: number, py: number, yaw = 0) => {
    const g = new THREE.Group();
    g.position.set(WX(px), 0, WZ(py));
    g.rotation.y = yaw;
    scene.add(g);
    return g;
  };

  // ==================== 1. DASSAM BLOCK (ADMINISTRATION) ====================
  {
    const g = groupAt(546, 585, -1.62);
    const id = 'dassam';
    block(g, id, 'dassam', 68, 23, 22, 0, 0);
    parapet(g, id, 68, 22, 0, 23, 0, 0xe9ebe8);
    [-31, -8, 12, 31].forEach((x) => block(g, id, 'dassam', 8, 25.5, 24, x, 0));
    // Nescafe-facing entrance gate, cobalt glass stairwell tower, portico & steps (local -X faces North toward Nescafe Plaza)
    block(g, id, 'blue', 3, 23, 11, -36.4, 0, 4);
    box(g, id, 4.4, 1.2, 13, 0xf4f5f2, -36.4, 27.4, 0);
    box(g, id, 7.5, 0.9, 15, 0xf4f5f2, -38.8, 8, 0);
    [-6, -2, 2, 6].forEach((z) => cyl(g, id, 0.45, 8, 0xf4f5f2, -41.9, 4, z, 12, 0.55));
    block(g, id, 'blue', 1, 6, 11, -35.6, 0);
    block(g, id, 'dassam', 20, 23, 26, 24, -22);
    parapet(g, id, 20, 26, 24, 23, -22, 0xe9ebe8);
    rooftop(g, id, 8, 23, 0, 36, 20);
    rooftop(g, id, 24, 23, -24, 18, 22);
    [0, 1, 2].forEach((i) => box(g, id, 4 - i, 0.3, 17 - i * 1.4, 0xbdbab2, -43.4 + i * 0.5, 0.15 + i * 0.3, 0));
    [-3, 0, 3].forEach((z) => box(g, id, 0.25, 4, 2.4, 0x33566b, -38.1, 2.9, z, 0.2, 0.3));
    const dassamSign = sign(g, id, 'DASSAM BLOCK', 14.6, 2.2, -42.65, 9.55, 0, '#1B3FA0', '#F5F6F2');
    dassamSign.rotation.y = -Math.PI / 2;
    addEntranceFixture(g, id, -41.8, 7.3, -4, 0.45);
    addEntranceFixture(g, id, -41.8, 7.3, 4, 0.45);
    addSpillGlow(g, id, -43, 0, 24);

    const pt = new THREE.PointLight(0xffcf82, 0, 95, 1.6);
    pt.position.set(-45, 12, 0);
    g.add(pt);
    ensureLightTarget(id).accentLight = pt;
  }

  // ==================== 2. DAMODAR & BAITARNI COMPLEX ====================
  {
    const g = groupAt(892, 608, -1.98);
    const white = 0xf7f1e4;
    const cream = 0xe9dcc8;

    // Damodar Academic Wing
    block(g, 'damodar', 'cream', 24, 21, 22, -38, 1);
    parapet(g, 'damodar', 24, 22, -38, 21, 1, white);
    block(g, 'damodar', 'cream', 16, 21, 20, -18, 0);
    const bayGeo = new THREE.CylinderGeometry(8, 8, 22, 24, 1, false, -Math.PI / 2, Math.PI);
    geometries.push(bayGeo);
    const bay = new THREE.Mesh(bayGeo, stdMat(cream, 0.8));
    bay.position.set(-18, 11, 9);
    bay.scale.z = 0.45;
    add(bay, g, 'damodar');
    [-22, -18, -14].forEach((x, i) => block(g, 'damodar', 'green', 2.4, 12, 0.5, x, i === 1 ? 12.7 : 12.3, 8));
    cyl(g, 'damodar', 8.6, 1.6, white, -18, 22.6, 9, 24).scale.z = 0.5;
    box(g, 'damodar', 18, 1.4, 9, white, -18, 8, 15);
    [-26, -22, -18, -14, -10].forEach((x) => {
      cyl(g, 'damodar', 0.6, 8, white, x, 4, 18.8);
      box(g, 'damodar', 1.7, 0.5, 1.7, white, x, 7.1, 18.8);
      box(g, 'damodar', 1.7, 0.5, 1.7, white, x, 0.55, 18.8);
    });
    [0, 1, 2].forEach((i) => box(g, 'damodar', 20 - i * 1.6, 0.3, 5 - i * 1.4, 0xcfc6b4, -18, 0.15 + i * 0.3, 21 - i * 0.7));
    sign(g, 'damodar', 'DAMODAR', 14, 2.6, -39, 23.8, 12.2, '#C4202B');
    rooftop(g, 'damodar', -38, 21, 0, 22, 20);
    addEntranceFixture(g, 'damodar', -22, 7.1, 18.8, 0.42);
    addEntranceFixture(g, 'damodar', -14, 7.1, 18.8, 0.42);
    addSpillGlow(g, 'damodar', -24, 19, 24);

    // Baitarni Engineering Wing
    block(g, 'baitarni', 'cream', 38, 21, 18, 9, -1);
    parapet(g, 'baitarni', 38, 18, 9, 21, -1, white);
    block(g, 'baitarni', 'green', 38, 7.4, 0.6, 9, 8.2);
    box(g, 'baitarni', 38.4, 1, 3.6, white, 9, 7.9, 9.4);
    for (let x = -9; x <= 27; x += 4.5) {
      cyl(g, 'baitarni', 0.5, 7.5, white, x, 3.75, 10.6);
      box(g, 'baitarni', 1.4, 0.45, 1.4, white, x, 7.2, 10.6);
      box(g, 'baitarni', 1.4, 0.45, 1.4, white, x, 0.5, 10.6);
    }
    block(g, 'baitarni', 'cream', 22, 22.4, 24, 39, 2);
    parapet(g, 'baitarni', 22, 24, 39, 22.4, 2, white);
    sign(g, 'baitarni', 'BAITARNI', 15, 2.6, 39, 25.2, 14.2, '#C4202B');
    box(g, null, 112, 0.3, 5, 0xd8d0c0, 0, 0.15, 21);
    rooftop(g, 'baitarni', 8, 21, -1, 34, 16);
    rooftop(g, 'baitarni', 39, 22.4, 0, 20, 20);
    addEntranceFixture(g, 'baitarni', 0, 7.1, 10.8, 0.42);
    addEntranceFixture(g, 'baitarni', 18, 7.1, 10.8, 0.42);
    addSpillGlow(g, 'baitarni', 15, 16, 28);

    const pt = new THREE.PointLight(0xffcf82, 0, 105, 1.6);
    pt.position.set(12, 12, 18);
    g.add(pt);
    ensureLightTarget('baitarni').accentLight = pt;
  }

  // ==================== 3. KOEL CAFETERIA ====================
  {
    const g = groupAt(675, 694, 2.76);
    const id = 'koel';
    block(g, id, 'koel', 32, 8, 12, 0, -3);
    gable(g, id, 33, 13.4, 2, 0x8a8f93, 0, 8, -3);
    box(g, id, 33.4, 0.5, 13.8, 0xb5603f, 0, 8, -3);
    block(g, id, 'doors', 18, 4.6, 6, 5, 5, 0, 4.6, 0xd9ccb0);
    box(g, id, 20, 0.9, 7.4, 0xf3ead6, 5, 5, 5.4);
    [0, 0.35, 0.7].forEach((y, i) => box(g, id, 18 - i, 0.35, 4 - i * 1.2, 0x6f7276, 5, y + 0.17, 9.6 - i * 0.6));
    block(g, id, 'koel', 9, 4.6, 5, -9, 4.6, 0, 4.6);
    sign(g, id, 'CAFETERIA', 12, 1.9, 3, 6.5, 9.2, '#C4202B');
    [7, 12.4].forEach((x) => box(g, id, 0.25, 4, 0.25, 0x222222, x, 9.6, 1.6, 0.4, 0.6));
    sign(g, id, 'KOEL', 8, 2.8, 9.7, 11.8, 1.8, '#C4202B');
    for (let i = 0; i < 12; i++) {
      box(g, id, 3, 0.25, 0.9, 0x6f7276, 19, 0.35 * i + 0.2, 7 - i * 0.75);
      box(g, id, 0.14, 1.1, 0.14, 0x2f6fb0, 20.4, 0.35 * i + 0.9, 7 - i * 0.75, 0.4, 0.5);
    }
    box(g, id, 4, 0.3, 5, 0x6f7276, 18.5, 4.4, -3);
    [-0.5, -5.5].forEach((z) => box(g, id, 0.3, 4.4, 0.3, 0x4c5a66, 20.3, 2.2, z));
    box(g, id, 0.14, 0.14, 5, 0x2f6fb0, 20.4, 5.5, -3);
    for (let x = -15; x <= 15; x += 2) {
      const m = box(g, id, 0.18, 0.18, 7, 0x6d7276, x, 9.15, 0.2, 0.4, 0.5);
      m.rotation.x = 0.29;
    }
    [-3, 0.2, 3.4, 6.6, 9.8, 13].forEach((x) => box(g, id, 0.16, 3.4, 0.16, 0xf8f7f2, x, 2.8, 8.1));
    box(g, id, 18, 0.16, 0.16, 0xf8f7f2, 5, 4.1, 8.1);
    addEntranceFixture(g, id, 1, 4.6, 8.8, 0.38);
    addEntranceFixture(g, id, 9, 4.6, 8.8, 0.38);
    addSpillGlow(g, id, 4, 10, 20);
  }

  // ==================== 4. MAIN GATE ====================
  {
    const g = groupAt(152, 465, -1.05);
    const id = 'gate';
    const c = 0xe8d9b8;
    [-1, 1].forEach((s) => {
      block(g, id, 'koel', 7, 10, 7, s * 15, -1, 0, 5, 0xe8d9b8);
      box(g, id, 5, 7, 6, c, s * 20.8, 3.5, -1);
      [11.4, 15.6].forEach((x) => {
        cyl(g, id, 1, 11, 0xf6f1e2, s * x, 5.5, 3.6, 12);
        box(g, id, 2.6, 0.7, 2.6, 0xe8d9b8, s * x, 0.35, 3.6);
      });
      box(g, id, 26, 2.4, 0.8, 0xd9ccaa, s * 36, 1.2, -1);
      for (let x = 24; x < 49; x += 1.6) {
        box(g, id, 0.18, 2.2, 0.18, 0x25262a, s * x, 3.5, -1, 0.35, 0.7);
      }
    });
    box(g, id, 39, 1, 10, 0xf0e6cc, 0, 11.5, 0.5);
    box(g, id, 36, 2.8, 8, c, 0, 13.4, 0.5);
    box(g, id, 38, 0.7, 9, 0xf0e6cc, 0, 15.1, 0.5);
    [-15.6, -11.4, 11.4, 15.6].forEach((x) => {
      box(g, id, 2.5, 0.5, 2.5, 0xf0e6cc, x, 10.75, 3.6);
      cyl(g, id, 1.25, 0.35, 0xf6f1e2, x, 0.9, 3.6);
    });
    [-1, 1].forEach((sd) => {
      box(g, null, 22, 1, 1.4, 0x4f6b37, sd * 32, 0.5, 8);
      box(g, null, 1.4, 1, 12, 0x4f6b37, sd * 21, 0.5, 9);
      box(g, null, 22, 0.15, 11, 0x7f9a52, sd * 32, 0.1, 2.6);
      cyl(g, id, 0.35, 1.4, 0xe3a92b, sd * 9.5, 0.7, 2.4, 8, 0.3, 0.6);
      box(g, id, 7, 0.25, 0.5, 0xb8a981, sd * 15, 5, 2.6);
      addEntranceFixture(g, id, sd * 13.5, 10.6, 4.7, 0.48);
    });
    sign(g, id, 'USHA MARTIN UNIVERSITY', 28, 2.4, 0, 13.4, 4.56, '#1B3FA0', '#E8D9B8');
    [-9.5, 0, 9.5].forEach((x) => box(g, id, 1.4, 6, 1.4, c, x, 3, 0));
    for (let x = -8; x <= 8.2; x += 1.1) {
      if (Math.abs(x) > 0.9) box(g, id, 0.18, 4.6, 0.18, 0x1d1e22, x, 2.3, 0, 0.35, 0.75);
    }
    [-4.8, 4.8].forEach((x) => {
      box(g, id, 8, 0.22, 0.22, 0x1d1e22, x, 4.6, 0, 0.35, 0.75);
      box(g, id, 8, 0.22, 0.22, 0x1d1e22, x, 1, 0, 0.35, 0.75);
    });
    addSpillGlow(g, id, 0, 4, 24);
  }

  // ==================== 5. HUNDRU & GOMTI HOSTELS ====================
  const buildHostelRing = (id: string, px: number, py: number, yaw: number, w: number, d: number, label: string) => {
    const g = groupAt(px, py, yaw);
    const t = 10;
    const h = 18;
    [
      [w, t, 0, d / 2 - t / 2],
      [w, t, 0, -d / 2 + t / 2],
      [t, d - 2 * t, -w / 2 + t / 2, 0],
      [t, d - 2 * t, w / 2 - t / 2, 0],
    ].forEach(([a, b, x, z]) => {
      block(g, id, 'hostel', a, h, b, x, z);
      parapet(g, id, a, b, x, h, z, 0xe4e0d8);
    });
    box(g, id, 7, 4, 7, 0xddd7cb, 0, h + 2, -d / 2 + t / 2);
    rooftop(g, id, 0, h, d / 2 - t / 2, w - 6, t);
    for (let f = 1; f < 5; f++) {
      box(g, id, w - 8, 0.25, 1.5, 0xcfc8b9, 0, f * 3.6, d / 2 + 0.75);
      box(g, id, w - 8, 0.12, 0.12, 0x5e6670, 0, f * 3.6 + 1.1, d / 2 + 1.45, 0.35, 0.65);
    }
    box(g, id, 6, 0.5, 4, 0xe8e3d8, 0, 4, d / 2 + 2);
    [-2.6, 2.6].forEach((x) => cyl(g, id, 0.3, 4, 0xe8e3d8, x, 2, d / 2 + 3.6));
    box(g, id, 3.4, 3, 0.2, 0x4a5560, 0, 1.5, d / 2 + 0.25, 0.3, 0.3);
    sign(g, id, label, 11, 1.8, 0, h + 1.3, d / 2 + 0.6, '#1E3A5F', '#F4F1EA');
    addEntranceFixture(g, id, 0, 3.65, d / 2 + 3.5, 0.4);
    addSpillGlow(g, id, 0, d / 2 + 5, 22);
  };
  buildHostelRing('hundru', 420, 163, -1.42, 36, 38, 'HUNDRU');
  buildHostelRing('gomti', 504, 278, -1.08, 31, 42, 'GOMTI');

  // ==================== 6. CENTRAL LIBRARY ====================
  {
    const g = groupAt(447, 231, -1.08);
    const id = 'library';
    block(g, id, 'koel', 40, 10, 24, 0, 0, 0, 5);
    gable(g, id, 43, 28, 6, 0xb4503c, 0, 10, 0);
    box(g, id, 18, 0.8, 5, 0xf1e8d4, 0, 6, 14);
    for (let x = -8; x <= 8; x += 4) {
      cyl(g, id, 0.45, 6, 0xf6f0e0, x, 3, 15.6);
      box(g, id, 1.2, 0.35, 1.2, 0xf6f0e0, x, 5.5, 15.6);
    }
    box(g, id, 44, 0.35, 0.5, 0x8e3b2d, 0, 16, 0);
    [0, 1, 2].forEach((i) => box(g, id, 19 - i, 0.3, 5 - i * 1.3, 0xc9c2b2, 0, 0.15 + i * 0.3, 16 - i * 0.6));
    sign(g, id, 'CENTRAL LIBRARY', 15, 1.9, 0, 7.4, 16.6, '#7C2D12', '#F7EFE1');
    addEntranceFixture(g, id, -4, 5.4, 15.6, 0.38);
    addEntranceFixture(g, id, 4, 5.4, 15.6, 0.38);
    addSpillGlow(g, id, 0, 17, 22);
  }

  // ==================== 7. AMANAT NURSING & HEALTH BLOCK (UPGRADED REALISTIC ARCHITECTURE) ====================
  {
    const g = groupAt(962, 482, -1.57);
    const id = 'amanat';
    block(g, id, 'amanat', 38, 15.2, 20, 0, 0, 0, 3.8, 0xcfd6d4);
    parapet(g, id, 38, 20, 0, 15.2, 0, 0xe8efee);
    // Central teal glass stairwell atrium
    block(g, id, 'blue', 7.4, 16.8, 2.6, 0, 10.6, 0, 3.8, 0xdbe6e5);
    box(g, id, 9.2, 0.9, 3.6, 0xf4f7f6, 0, 17.2, 10.6);
    // Cantilevered ambulance/clinical entrance canopy
    box(g, id, 12, 0.7, 6.2, 0xf2f6f5, 0, 4.6, 13.6);
    [-5.2, 5.2].forEach((x) => cyl(g, id, 0.38, 4.6, 0xe2ebea, x, 2.3, 16.2));
    [0, 1].forEach((i) => box(g, id, 13 - i * 1.2, 0.25, 3.4 - i * 1.1, 0xc8d0ce, 0, 0.125 + i * 0.25, 16.2 - i * 0.5));
    // Rooftop utility housing
    rooftop(g, id, 2, 15.2, 0, 26, 16);
    sign(g, id, 'AMANAT BLOCK', 13, 1.9, 0, 5.9, 16.8, '#0F766E', '#F4F7F6');
    addEntranceFixture(g, id, -3.5, 4.15, 16, 0.38);
    addEntranceFixture(g, id, 3.5, 4.15, 16, 0.38);
    addSpillGlow(g, id, 0, 16, 22);
  }

  // ==================== 8. WORKSHOP, NESCAFE, CRICKET GROUND STAGE & FLOODLIGHTS ====================
  {
    const g = groupAt(625, 668, -0.38);
    const id = 'workshop';
    block(g, id, 'hostel', 29, 5.2, 11, 0, 0, 0, 5.2);
    gable(g, id, 30.2, 12.2, 2.5, 0x8f979d, 0, 5.2, 0);
    // Industrial bay doors
    [-8, 0, 8].forEach((x) => box(g, id, 4.2, 3.4, 0.3, 0x5c6670, x, 1.7, 5.6, 0.5, 0.4));
    sign(g, id, 'WORKSHOP', 10, 1.6, 0, 5.8, 5.8, '#1E293B', '#E2E8F0');
    addEntranceFixture(g, id, 0, 4.4, 5.9, 0.35);
    addSpillGlow(g, id, 0, 8, 16);
  }

  {
    const g = groupAt(484, 362, 0.35);
    const id = 'nescafe';
    block(g, id, 'doors', 7.2, 3.4, 5.2, 0, 0, 0, 3.4, 0xf3eee4);
    box(g, id, 9.4, 0.55, 7.6, 0xb3231f, 0, 3.7, 0.6, 0.5, 0.15);
    sign(g, id, 'NESCAFE', 6.4, 1.35, 0, 4.7, 3.1, '#ffffff', '#B3231F');
    [-5.2, 5.2].forEach((x) => {
      cyl(g, id, 0.12, 2.5, 0x4b5563, x, 1.25, 5.2, 8, 0.4, 0.5);
      const coneGeo = new THREE.ConeGeometry(2.3, 1.05, 10);
      geometries.push(coneGeo);
      const u = new THREE.Mesh(coneGeo, stdMat(0xc4352b, 0.65));
      u.position.set(x, 2.9, 5.2);
      add(u, g, id);
      cyl(g, id, 0.75, 0.12, 0xefe9de, x, 1.0, 5.2, 10);
    });
    addEntranceFixture(g, id, 0, 3.25, 3.8, 0.3);
    addSpillGlow(g, id, 0, 4.5, 14);
  }

  // Cricket Ground: Floodlight masts + invisible click disc
  {
    const g = groupAt(734, 575, 0);
    const id = 'ground';
    // Invisible flat click target over oval
    const discGeo = new THREE.CylinderGeometry(58, 58, 0.25, 28);
    geometries.push(discGeo);
    const discMat = new THREE.MeshBasicMaterial({ visible: false });
    materials.push(discMat);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = 0.15;
    disc.userData.buildingId = id;
    g.add(disc);
    pickables.push(disc);

    // 4 Stadium Floodlight Towers around the oval
    const towerAngles = [0.65, 2.45, 3.85, 5.55];
    towerAngles.forEach((ang) => {
      const tx = Math.cos(ang) * 63;
      const tz = Math.sin(ang) * 63;
      cyl(g, id, 0.45, 22, 0x64748b, tx, 11, tz, 8, 0.45, 0.65);
      const head = box(g, id, 4.2, 2.0, 1.1, 0x334155, tx, 22.4, tz, 0.4, 0.6);
      head.lookAt(g.position.x, 22.4, g.position.z);
      addEntranceFixture(g, id, tx * 0.96, 22.2, tz * 0.96, 0.95);
    });

    addSpillGlow(g, id, 0, 0, 56);

    const pt = new THREE.PointLight(0xfff1d6, 0, 160, 1.4);
    pt.position.set(0, 26, 0);
    g.add(pt);
    ensureLightTarget(id).accentLight = pt;
  }

  // ==================== 9. VEHICLES (BUS PARKING & CENTRAL PARKING) ====================
  const buildVehicle = (id: string, px: number, py: number, yaw: number, color: number, len: number, h: number) => {
    const g = groupAt(px, py, yaw);
    box(g, id, len, h * 0.54, 2.3, color, 0, h * 0.42, 0, 0.38, 0.25);
    box(g, id, len * (len > 6 ? 0.95 : 0.55), h * 0.44, 2.15, len > 6 ? color : 0x334155, 0, h * 0.88, 0, 0.25, 0.3);
    [-len * 0.32, len * 0.32].forEach((x) => {
      cyl(g, id, 0.45, 2.42, 0x18181b, x, 0.45, 0, 10, 0.85, 0.05).rotation.x = Math.PI / 2;
    });
    // Headlights
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    materials.push(hlMat);
    vehicleHeadlights.push(hlMat);
    [-0.7, 0.7].forEach((zOff) => {
      box(g, id, 0.16, 0.32, 0.42, hlMat, len / 2 + 0.04, h * 0.42, zOff);
    });
  };
  for (let i = 0; i < 4; i++) {
    buildVehicle('buspark', 180 + i * 13, 414 - i * 4, 1.25, 0xe9b22c, 11, 3.2);
  }
  addSpillGlow(groupAt(196, 412, 0), 'buspark', 0, 0, 22);

  for (let i = 0; i < 12; i++) {
    buildVehicle(
      'parking',
      468 + (i % 4) * 7,
      388 + Math.floor(i / 4) * 10,
      1.5,
      [0xe8e8ea, 0x9a2a2a, 0x2d4a74, 0x55585e][i % 4],
      4.4,
      1.7
    );
  }
  addSpillGlow(groupAt(480, 398, 0), 'parking', 0, 0, 18);

  // ==================== 10. SHIMMERING CAMPUS POND & UNIVERSITY FLAGPOLE ====================
  const pondShape = new THREE.Shape(CAMPUS_POND.map(([px, py]) => new THREE.Vector2(WX(px), -WZ(py))));
  const pondGeo = new THREE.ShapeGeometry(pondShape);
  pondGeo.rotateX(-Math.PI / 2);
  geometries.push(pondGeo);
  const pondMat = new THREE.MeshStandardMaterial({
    color: 0x285f6e,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.9,
  });
  materials.push(pondMat);
  const pondMesh = new THREE.Mesh(pondGeo, pondMat);
  pondMesh.position.y = 0.08;
  pondMesh.receiveShadow = true;
  scene.add(pondMesh);

  // Ceremonial Flagpole beside Dassam Block's Nescafe-facing entrance plaza
  const flagGroup = groupAt(570, 524, 0);
  cyl(flagGroup, null, 0.9, 0.6, 0xd6cfc2, 0, 0.3, 0, 12);
  cyl(flagGroup, null, 0.14, 15, 0xe2e8f0, 0, 7.8, 0, 10, 0.25, 0.8);
  const flagGeo = new THREE.PlaneGeometry(4.2, 2.4, 8, 2);
  flagGeo.translate(2.1, 0, 0);
  geometries.push(flagGeo);
  const flagTex = createSignTexture('UMU', 4.2, 2.4, '#FFFFFF', anisotropy, '#1E3A5F');
  textures.push(flagTex);
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  materials.push(flagMat);
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.14, 13.8, 0);
  flagGroup.add(flagMesh);

  // ==================== 11. CAMPUS TREES, VILLAGE COTTAGES & BOULEVARD STREETLAMPS ====================
  const inPoly = (p: [number, number][], a: number, b: number) => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i];
      const [xj, yj] = p[j];
      if ((yi > b) !== (yj > b) && a < ((xj - xi) * (b - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };

  const X0 = -180;
  const Y0 = -120;
  const GW = 1680;
  const GH = 1040;
  const spots: Array<[number, number, number]> = [];
  const FOREST: [number, number][] = [
    [440, -120], [1040, -120], [930, 200], [880, 330], [820, 470],
    [690, 455], [590, 395], [555, 330], [535, 262], [455, 150],
  ];
  const FOREST2: [number, number][] = [[130, -120], [420, -120], [355, 70], [240, 110]];

  const forestBudgets: Array<[[number, number][], number]> = [
    [FOREST, isSoftwareGl ? 720 : 1600],
    [FOREST2, isSoftwareGl ? 180 : 380],
  ];
  forestBudgets.forEach(([poly, n]) => {
    let k = 0;
    let guard = 0;
    while (k < n && guard < n * 15) {
      guard++;
      const a = X0 + rnd() * GW;
      const b = Y0 + rnd() * 640;
      if (inPoly(poly, a, b) && !inPoly(CAMPUS_BOUND, a, b)) {
        spots.push([a, b, 0.8 + rnd() * 0.7]);
        k++;
      }
    }
  });

  const scatterCount = isSoftwareGl ? 260 : 560;
  for (let i = 0; i < scatterCount; i++) {
    const a = X0 + rnd() * GW;
    const b = Y0 + rnd() * GH;
    if (!inPoly(CAMPUS_BOUND, a, b) && !inPoly(CAMPUS_POND, a, b)) {
      spots.push([a, b, 0.65 + rnd() * 0.7]);
    }
  }

  // Avenue trees lining Main Campus Boulevard
  CAMPUS_ROADS[0][1].slice(0, 5).forEach(([a, b], i, pts) => {
    if (!i) return;
    const [c, d] = pts[i - 1];
    for (let t = 0.12; t < 1; t += 0.16) {
      const x = c + (a - c) * t;
      const y = d + (b - d) * t;
      spots.push([x - 4, y - 12, 0.72], [x + 4, y + 12, 0.72]);
    }
  });
  // Keep Main Gate sightline unobstructed
  for (let i = spots.length - 1; i >= 0; i--) {
    if (Math.hypot(spots[i][0] - 152, spots[i][1] - 465) < 48) spots.splice(i, 1);
  }

  const crownGeo = new THREE.IcosahedronGeometry(3.4, 1);
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 3.2, 6);
  geometries.push(crownGeo, trunkGeo);

  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const trunkMat = stdMat(0x6b533b, 0.92, 0.02);
  materials.push(crownMat);

  const foliageMesh = new THREE.InstancedMesh(crownGeo, crownMat, spots.length);
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const dummy = new THREE.Object3D();
  const foliageBaseSeeds: number[] = [];

  spots.forEach(([a, b, s], i) => {
    const ry = rnd() * Math.PI * 2;
    const sy = s * (0.85 + rnd() * 0.42);
    dummy.position.set(WX(a), 3.9 * s, WZ(b));
    dummy.scale.set(s, sy, s);
    dummy.rotation.set(0, ry, 0);
    dummy.updateMatrix();
    foliageMesh.setMatrixAt(i, dummy.matrix);
    foliageBaseSeeds.push(i % 4);

    dummy.position.set(WX(a), 1.6 * s, WZ(b));
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
  });
  foliageMesh.instanceMatrix.needsUpdate = true;
  trunkMesh.instanceMatrix.needsUpdate = true;
  foliageMesh.computeBoundingSphere();
  trunkMesh.computeBoundingSphere();
  foliageMesh.castShadow = true;
  foliageMesh.receiveShadow = true;
  scene.add(foliageMesh, trunkMesh);

  // Surrounding Angara village houses beyond campus walls
  const villageClusters: [number, number][] = [
    [40, 300], [55, 275], [1120, 600], [1150, 620], [1180, 605], [1210, 640], [1140, 660],
    [300, 690], [330, 700], [420, 720], [460, 700], [560, 730], [600, 750], [1290, 330],
    [1310, 460], [800, 740], [870, 750], [230, 580], [1060, 700], [520, 700],
  ];
  villageClusters.forEach(([a, b]) => {
    for (let i = 0; i < 3; i++) {
      const vg = groupAt(a + rnd() * 50 - 25, b + rnd() * 34 - 17, rnd() * 3);
      const w = 6 + rnd() * 5;
      box(vg, null, w, 3.4, 6, [0xe9e2d4, 0xd9c7ae, 0xcfd8dc][i % 3], 0, 1.7, 0);
      gable(vg, null, w + 1, 7, 2, [0x9a5b45, 0x7d8287][i % 2], 0, 3.4, 0);
    }
  });

  // Campus Boulevard Streetlamps (glow warmly at night!)
  const lampPositions: [number, number][] = [];
  CAMPUS_ROADS.slice(0, 4).forEach(([rw, pts]) => {
    pts.forEach(([a, b], i) => {
      if (!i) return;
      const [c, d] = pts[i - 1];
      const len = Math.hypot(a - c, b - d);
      for (let t = 18; t < len; t += 38) {
        const k = t / len;
        const nx = -(b - d) / len;
        const ny = (a - c) / len;
        lampPositions.push([c + (a - c) * k + nx * (rw / 2 + 3.2), d + (b - d) * k + ny * (rw / 2 + 3.2)]);
      }
    });
  });

  const sharedLampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xffca6b),
    emissiveIntensity: 0,
    roughness: 0.25,
  });
  materials.push(sharedLampHeadMat);
  streetLampHeads.push(sharedLampHeadMat);

  const lampSpillGeo = new THREE.PlaneGeometry(18, 18);
  geometries.push(lampSpillGeo);
  const lampSpillMat = new THREE.MeshBasicMaterial({
    map: warmGlowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  materials.push(lampSpillMat);

  lampPositions
    .filter(([a, b]) => Math.hypot(a - 675, b - 694) > 42 && Math.hypot(a - 550, b - 514) > 22)
    .forEach(([a, b]) => {
      const lg = groupAt(a, b, 0);
      cyl(lg, null, 0.16, 6.2, 0x475569, 0, 3.1, 0, 6, 0.4, 0.7);
      box(lg, null, 1.35, 0.28, 0.55, sharedLampHeadMat, 0, 6.25, 0);
      const spill = new THREE.Mesh(lampSpillGeo, lampSpillMat);
      spill.rotation.x = -Math.PI / 2;
      spill.position.y = 0.12;
      lg.add(spill);
      streetLampSpills.push(spill);
    });

  // ==================== 12. 3D CAMPUS PERIMETER BOUNDARY WALLS & PILLARS ====================
  {
    const wallPanels: Array<{ cx: number; cz: number; len: number; yaw: number }> = [];
    const pillarPoints: Array<{ x: number; z: number }> = [];

    const isGateOpening = (px: number, py: number) =>
      Math.hypot(px - 146, py - 466) < 26 || // Main Gate highway approach
      Math.hypot(px - 676, py - 792) < 16; // South exit roadway near Koel

    const nVerts = CAMPUS_BOUND.length;
    for (let i = 0; i < nVerts; i++) {
      const [ax, ay] = CAMPUS_BOUND[i];
      const [bx, by] = CAMPUS_BOUND[(i + 1) % nVerts];
      const distPx = Math.hypot(bx - ax, by - ay);
      if (distPx < 1) continue;

      // Subdivide every ~18 px (~11.7 m) so gate cutouts and pillar intervals stay crisp
      const steps = Math.max(1, Math.round(distPx / 18));
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const p0x = ax + (bx - ax) * t0;
        const p0y = ay + (by - ay) * t0;
        const p1x = ax + (bx - ax) * t1;
        const p1y = ay + (by - ay) * t1;
        const midPx = (p0x + p1x) * 0.5;
        const midPy = (p0y + p1y) * 0.5;

        if (isGateOpening(midPx, midPy)) continue;

        const w0x = WX(p0x);
        const w0z = WZ(p0y);
        const w1x = WX(p1x);
        const w1z = WZ(p1y);
        const segLen = Math.hypot(w1x - w0x, w1z - w0z);
        const yaw = Math.atan2(w1x - w0x, w1z - w0z);

        wallPanels.push({
          cx: (w0x + w1x) * 0.5,
          cz: (w0z + w1z) * 0.5,
          len: segLen + 0.35,
          yaw,
        });

        if (!isGateOpening(p0x, p0y)) {
          pillarPoints.push({ x: w0x, z: w0z });
        }
      }
    }

    const wallGeo = new THREE.BoxGeometry(0.7, 2.5, 1);
    const copingGeo = new THREE.BoxGeometry(0.92, 0.3, 1);
    const pillarGeo = new THREE.BoxGeometry(1.18, 3.25, 1.18);
    const pillarCapGeo = new THREE.BoxGeometry(1.44, 0.32, 1.44);
    geometries.push(wallGeo, copingGeo, pillarGeo, pillarCapGeo);

    const wallMat = stdMat(0xe7ddc7, 0.86, 0.03);
    const copingMat = stdMat(0xd49b2a, 0.72, 0.08);
    const pillarMat = stdMat(0xf3ebda, 0.82, 0.03);

    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallPanels.length);
    const copingInst = new THREE.InstancedMesh(copingGeo, copingMat, wallPanels.length);
    const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarPoints.length);
    const pillarCapInst = new THREE.InstancedMesh(pillarCapGeo, copingMat, pillarPoints.length);

    const mDummy = new THREE.Object3D();
    wallPanels.forEach((seg, idx) => {
      mDummy.position.set(seg.cx, 1.25, seg.cz);
      mDummy.rotation.set(0, seg.yaw, 0);
      mDummy.scale.set(1, 1, seg.len);
      mDummy.updateMatrix();
      wallInst.setMatrixAt(idx, mDummy.matrix);

      mDummy.position.set(seg.cx, 2.65, seg.cz);
      mDummy.updateMatrix();
      copingInst.setMatrixAt(idx, mDummy.matrix);
    });

    pillarPoints.forEach((pt, idx) => {
      mDummy.position.set(pt.x, 1.625, pt.z);
      mDummy.rotation.set(0, 0, 0);
      mDummy.scale.set(1, 1, 1);
      mDummy.updateMatrix();
      pillarInst.setMatrixAt(idx, mDummy.matrix);

      mDummy.position.set(pt.x, 3.38, pt.z);
      mDummy.updateMatrix();
      pillarCapInst.setMatrixAt(idx, mDummy.matrix);
    });

    wallInst.instanceMatrix.needsUpdate = true;
    copingInst.instanceMatrix.needsUpdate = true;
    pillarInst.instanceMatrix.needsUpdate = true;
    pillarCapInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    copingInst.computeBoundingSphere();
    pillarInst.computeBoundingSphere();
    pillarCapInst.computeBoundingSphere();
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    pillarInst.castShadow = true;
    pillarInst.receiveShadow = true;

    scene.add(wallInst, copingInst, pillarInst, pillarCapInst);
  }

  return {
    pickables,
    buildingLights,
    streetLampHeads,
    streetLampSpills,
    vehicleHeadlights,
    foliageMesh,
    foliageBaseSeeds,
    pondMesh,
    flagMesh,
    disposables: { geometries, materials, textures },
  };
}
