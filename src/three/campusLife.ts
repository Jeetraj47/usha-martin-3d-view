import * as THREE from 'three';
import { CAMPUS_ROADS, HIGHWAY_PATH, WX, WZ } from '../data/campusData';
import { createRadialGlowTexture } from './textures';

export interface ArticulatedHumanRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
}

interface WalkingStudent {
  rig: ArticulatedHumanRig;
  curve: THREE.CatmullRomCurve3;
  length: number;
  speedMps: number;
  progress: number;
  direction: 1 | -1;
  stridePhase: number;
  yaw: number;
}

interface MovingVehicle {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Object3D[];
  wheelRadius: number;
  curve: THREE.CatmullRomCurve3;
  length: number;
  speedMps: number;
  progress: number;
  loop: boolean;
  direction: 1 | -1;
  yaw: number;
  laneOffset: number;
}

type EnjoyRole = 'chat' | 'wave' | 'clap' | 'guitar' | 'cheer' | 'catchA' | 'catchB';

interface EnjoyingPerson {
  rig: ArticulatedHumanRig;
  role: EnjoyRole;
  phase: number;
  baseY: number;
  baseYaw: number;
}

interface FlyingBall {
  mesh: THREE.Mesh;
  a: THREE.Vector3;
  b: THREE.Vector3;
  phase: number;
}

export interface CampusLifeSystem {
  update: (dt: number, elapsed: number, nightFactor: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

export function createCampusLifeSystem(
  scene: THREE.Scene,
  anisotropy: number,
  isSoftwareGl: boolean
): CampusLifeSystem {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const headlightBeams: THREE.Mesh[] = [];

  const beamTex = createRadialGlowTexture('#FFF4CC', anisotropy);
  textures.push(beamTex);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // ==================== SHARED HUMAN GEOMETRIES & PALETTES ====================
  const headGeo = trackGeo(new THREE.SphereGeometry(0.22, 10, 8));
  const hairGeo = trackGeo(new THREE.SphereGeometry(0.235, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58));
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8));
  const torsoGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.62, 0.25));
  const pelvisGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.24));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.058, 0.54, 8));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.058, 7, 6));
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.076, 0.44, 8));
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.058, 0.42, 8));
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.26));
  const backpackGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.42, 0.17));
  const cupGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.042, 0.13, 8));
  const notebookGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.3));
  const guitarBodyGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.11, 10));
  const guitarNeckGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.65, 0.04));

  const skinMats = [0xe8be9e, 0xd8a37f, 0xc38a65, 0xf0ccb0, 0xb47b56].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 }))
  );
  const hairMats = [0x1b1918, 0x2c221d, 0x3b2a20, 0x16161a].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }))
  );
  const shirtMats = [
    0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed,
    0x0284c7, 0xe11d48, 0x0f766e, 0xf59e0b, 0x334155,
    0xec4899, 0x4f46e5, 0xf8fafc,
  ].map((c) => trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.74 })));
  const pantsMats = [0x1e293b, 0x334155, 0x1e3a5f, 0x3f3f46, 0x57534e].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }))
  );
  const shoeMats = [0xf8fafc, 0x18181b, 0x7c2d12, 0x1d4ed8].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }))
  );
  const bagMats = [0x0f172a, 0x991b1b, 0x166534, 0x1e40af, 0x92400e].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }))
  );
  const cupMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 }));
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 }));

  const createArticulatedHuman = (
    variantIdx: number,
    options?: {
      withBackpack?: boolean;
      withCup?: boolean;
      withNotebook?: boolean;
      withGuitar?: boolean;
      scale?: number;
    }
  ): ArticulatedHumanRig => {
    const scale = options?.scale ?? 1.48;
    const root = new THREE.Group();
    root.scale.setScalar(scale);

    const skin = skinMats[variantIdx % skinMats.length];
    const hair = hairMats[(variantIdx * 3) % hairMats.length];
    const shirt = shirtMats[(variantIdx * 5) % shirtMats.length];
    const pants = pantsMats[(variantIdx * 2) % pantsMats.length];
    const shoe = shoeMats[(variantIdx * 7) % shoeMats.length];

    // Body group (pivots near hips for realistic vertical bounce & torso twist)
    const body = new THREE.Group();
    body.position.y = 0.92;
    root.add(body);

    const pelvis = new THREE.Mesh(pelvisGeo, pants);
    pelvis.position.y = 0.02;
    pelvis.castShadow = true;
    body.add(pelvis);

    const torso = new THREE.Mesh(torsoGeo, shirt);
    torso.position.y = 0.4;
    torso.castShadow = true;
    body.add(torso);

    if (options?.withBackpack) {
      const bag = new THREE.Mesh(backpackGeo, bagMats[variantIdx % bagMats.length]);
      bag.position.set(0, 0.4, -0.2);
      bag.castShadow = true;
      body.add(bag);
    }

    // Head & Hair
    const head = new THREE.Group();
    head.position.set(0, 0.76, 0);
    body.add(head);

    const neck = new THREE.Mesh(neckGeo, skin);
    neck.position.y = 0.02;
    head.add(neck);

    const skull = new THREE.Mesh(headGeo, skin);
    skull.position.y = 0.22;
    skull.castShadow = true;
    head.add(skull);

    const hairCap = new THREE.Mesh(hairGeo, hair);
    hairCap.position.y = 0.24;
    hairCap.rotation.x = -0.18;
    head.add(hairCap);

    // Arms pivoting at shoulders
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.3, 0.65, 0);
      body.add(shoulder);

      const armMesh = new THREE.Mesh(upperArmGeo, shirt);
      armMesh.position.y = -0.25;
      armMesh.castShadow = true;
      shoulder.add(armMesh);

      const hand = new THREE.Mesh(handGeo, skin);
      hand.position.y = -0.54;
      shoulder.add(hand);
      return shoulder;
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    if (options?.withCup) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(0, -0.56, 0.09);
      rightArm.add(cup);
    }
    if (options?.withNotebook) {
      const nb = new THREE.Mesh(notebookGeo, bagMats[(variantIdx + 1) % bagMats.length]);
      nb.position.set(0.06, -0.52, 0.12);
      nb.rotation.z = 0.35;
      leftArm.add(nb);
    }
    if (options?.withGuitar) {
      const gGroup = new THREE.Group();
      gGroup.position.set(0.02, 0.28, 0.2);
      gGroup.rotation.z = -0.42;
      const gBody = new THREE.Mesh(guitarBodyGeo, woodMat);
      gBody.rotation.x = Math.PI / 2;
      gBody.position.set(-0.14, 0, 0);
      const gNeck = new THREE.Mesh(guitarNeckGeo, darkWoodMat);
      gNeck.rotation.z = Math.PI / 2;
      gNeck.position.set(0.28, 0.04, 0);
      gGroup.add(gBody, gNeck);
      body.add(gGroup);
    }

    // Legs pivoting at hips with knee hinge
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.13, 0.9, 0);
      root.add(hip);

      const thigh = new THREE.Mesh(thighGeo, pants);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);

      const shin = new THREE.Mesh(shinGeo, pants);
      shin.position.y = -0.21;
      shin.castShadow = true;
      knee.add(shin);

      const shoeMesh = new THREE.Mesh(shoeGeo, shoe);
      shoeMesh.position.set(0, -0.42, 0.05);
      knee.add(shoeMesh);

      return { hip, knee };
    };

    const left = buildLeg(-1);
    const right = buildLeg(1);

    scene.add(root);
    return {
      root,
      body,
      head,
      leftArm,
      rightArm,
      leftLeg: left.hip,
      rightLeg: right.hip,
      leftKnee: left.knee,
      rightKnee: right.knee,
    };
  };

  // ==================== 1. REALISTIC WALKING STUDENTS ====================
  const walkers: WalkingStudent[] = [];

  const walkerRoutesPx: Array<Array<[number, number]>> = [
    // Main Campus Boulevard stroll
    [[176, 452], [280, 418], [400, 380], [472, 356]],
    // Hostel & Central Library road
    [[494, 334], [466, 308], [428, 274], [398, 226], [376, 178]],
    // Nescafe to Dassam entrance plaza
    [[497, 336], [520, 368], [528, 430], [540, 495], [578, 522]],
    // Dassam along Cricket Ground to Koel Cafeteria
    [[588, 520], [608, 570], [638, 632], [688, 668]],
    // Koel Cafeteria to Baitarni & Damodar
    [[690, 668], [742, 682], [800, 665], [842, 622]],
    // Damodar & Amanat promenade
    [[835, 630], [858, 560], [912, 492], [932, 436]],
    // Cricket Ground west perimeter stroll
    [[612, 572], [648, 545], [680, 505]],
  ];

  const studentsPerRoute = isSoftwareGl ? 2 : 3;
  let studentCounter = 0;

  walkerRoutesPx.forEach((pts, rIdx) => {
    for (let j = 0; j < studentsPerRoute; j++) {
      const sideOffset = (j % 2 === 0 ? 1 : -1) * (1.8 + (j === 2 ? 1.1 : 0));
      const vecs = pts.map(([px, py], pIdx) => {
        const next = pts[Math.min(pts.length - 1, pIdx + 1)];
        const prev = pts[Math.max(0, pIdx - 1)];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        return new THREE.Vector3(WX(px) + nx * sideOffset, 0, WZ(py) + ny * sideOffset);
      });
      const curve = new THREE.CatmullRomCurve3(vecs);
      const length = curve.getLength();
      const rig = createArticulatedHuman(studentCounter, {
        withBackpack: studentCounter % 3 !== 0,
        withNotebook: studentCounter % 5 === 0,
        scale: 1.44 + (studentCounter % 3) * 0.08,
      });

      const startT = ((rIdx * 0.19 + j * 0.34) % 0.92) + 0.04;
      const dir: 1 | -1 = j % 2 === 0 ? 1 : -1;
      const p0 = curve.getPointAt(startT);
      const tan = curve.getTangentAt(startT).multiplyScalar(dir);
      const yaw = Math.atan2(tan.x, tan.z);
      rig.root.position.copy(p0);
      rig.root.rotation.y = yaw;

      walkers.push({
        rig,
        curve,
        length,
        speedMps: 2.3 + (studentCounter % 4) * 0.38,
        progress: startT,
        direction: dir,
        stridePhase: studentCounter * 1.7,
        yaw,
      });
      studentCounter++;
    }
  });

  // ==================== 2. REALISTIC MOVING CARS & CAMPUS SHUTTLE ====================
  const vehicles: MovingVehicle[] = [];

  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.35, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.37, 0.36, 0.08));

  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 }));
  const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.78 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.65 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65, metalness: 0.25 }));

  const createWheelAssembly = (radiusScale = 1): THREE.Group => {
    const wg = new THREE.Group();
    wg.scale.setScalar(radiusScale);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const spokeA = new THREE.Mesh(spokeGeo, rimMat);
    const spokeB = new THREE.Mesh(spokeGeo, rimMat);
    spokeB.rotation.x = Math.PI / 2;
    wg.add(tire, rim, spokeA, spokeB);
    return wg;
  };

  const makeLightMaterials = () => {
    const hl = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfefce8,
        emissive: new THREE.Color(0xfef08a),
        emissiveIntensity: 0.2,
        roughness: 0.18,
      })
    );
    const tl = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 0.25,
        roughness: 0.22,
      })
    );
    headlightMats.push(hl);
    taillightMats.push(tl);
    return { hl, tl };
  };

  const addHeadlightBeam = (parent: THREE.Group, zFront: number, width: number, length: number) => {
    const geo = trackGeo(new THREE.PlaneGeometry(width, length));
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: beamTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const beam = new THREE.Mesh(geo, mat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.14, zFront + length * 0.42);
    parent.add(beam);
    headlightBeams.push(beam);
  };

  const createRealisticCar = (paintHex: number, isSuv: boolean) => {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const paintMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: paintHex,
        roughness: 0.24,
        metalness: 0.42,
      })
    );
    const { hl, tl } = makeLightMaterials();

    const len = isSuv ? 5.2 : 4.8;
    const width = isSuv ? 2.25 : 2.1;
    const bodyH = isSuv ? 0.92 : 0.76;
    const cabinH = isSuv ? 0.85 : 0.68;

    // Lower sculpted body + bumpers
    const lowerBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, bodyH, len)), paintMat);
    lowerBody.position.set(0, 0.42 + bodyH / 2, 0);
    lowerBody.castShadow = true;
    chassis.add(lowerBody);

    const frontBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.06, 0.34, 0.28)), trimMat);
    frontBumper.position.set(0, 0.48, len / 2 + 0.04);
    chassis.add(frontBumper);

    const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.06, 0.34, 0.24)), trimMat);
    rearBumper.position.set(0, 0.48, -len / 2 - 0.03);
    chassis.add(rearBumper);

    // Cabin roof + tinted wraparound greenhouse
    const cabinLen = isSuv ? len * 0.66 : len * 0.54;
    const cabinZ = isSuv ? -0.3 : -0.18;
    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.86, cabinH, cabinLen)), paintMat);
    cabin.position.set(0, 0.42 + bodyH + cabinH / 2 - 0.04, cabinZ);
    cabin.castShadow = true;
    chassis.add(cabin);

    const glassBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width * 0.89, cabinH * 0.72, cabinLen + 0.08)),
      glassMat
    );
    glassBand.position.set(0, 0.42 + bodyH + cabinH * 0.46, cabinZ);
    chassis.add(glassBand);

    // Side mirrors
    [-1, 1].forEach((s) => {
      const mir = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.18)), paintMat);
      mir.position.set(s * (width * 0.54), 0.42 + bodyH + 0.06, cabinZ + cabinLen * 0.44);
      chassis.add(mir);
    });

    // Headlights & Taillights
    [-width * 0.34, width * 0.34].forEach((xOff) => {
      const hMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.2, 0.1)), hl);
      hMesh.position.set(xOff, 0.42 + bodyH * 0.64, len / 2 + 0.02);
      chassis.add(hMesh);

      const tMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.2, 0.1)), tl);
      tMesh.position.set(xOff, 0.42 + bodyH * 0.64, -len / 2 - 0.02);
      chassis.add(tMesh);
    });

    addHeadlightBeam(root, len / 2, 4.8, 12);

    // 4 Individual Spinning Wheels
    const wheelRadius = isSuv ? 0.46 : 0.42;
    const wScale = wheelRadius / 0.42;
    const wheels: THREE.Object3D[] = [];
    const axleZ = [len * 0.32, -len * 0.32];
    const axleX = [-width * 0.48, width * 0.48];
    for (const wz of axleZ) {
      for (const wx of axleX) {
        const w = createWheelAssembly(wScale);
        w.position.set(wx, wheelRadius, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    scene.add(root);
    return { root, chassis, wheels, wheelRadius };
  };

  const createCampusShuttle = () => {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const busYellow = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.32, metalness: 0.22 }));
    const busWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.1 }));
    const busStripe = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }));
    const { hl, tl } = makeLightMaterials();

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 2.25, 8.6)), busYellow);
    body.position.y = 1.62;
    body.castShadow = true;
    chassis.add(body);

    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.26, 8.64)), busStripe);
    stripe.position.y = 1.28;
    chassis.add(stripe);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.48, 0.42, 8.3)), busWhite);
    roof.position.y = 2.88;
    chassis.add(roof);

    const acPod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.28, 2.4)), busWhite);
    acPod.position.set(0, 3.16, -0.4);
    chassis.add(acPod);

    const sideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.71, 0.92, 6.4)), glassMat);
    sideWin.position.set(0, 2.02, 0.15);
    chassis.add(sideWin);

    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 1.05, 0.12)), glassMat);
    windshield.position.set(0, 2.0, 4.3);
    chassis.add(windshield);

    [-0.86, 0.86].forEach((xOff) => {
      const hMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.24, 0.1)), hl);
      hMesh.position.set(xOff, 0.95, 4.32);
      chassis.add(hMesh);
      const tMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.34, 0.1)), tl);
      tMesh.position.set(xOff, 1.05, -4.32);
      chassis.add(tMesh);
    });

    addHeadlightBeam(root, 4.3, 6.2, 16);

    const wheelRadius = 0.54;
    const wheels: THREE.Object3D[] = [];
    for (const wz of [2.6, -2.5]) {
      for (const wx of [-1.28, 1.28]) {
        const w = createWheelAssembly(wheelRadius / 0.42);
        w.position.set(wx, wheelRadius, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    scene.add(root);
    return { root, chassis, wheels, wheelRadius };
  };

  // Helper to register a moving vehicle on a smooth road spline
  const addMovingVehicle = (
    built: { root: THREE.Group; chassis: THREE.Group; wheels: THREE.Object3D[]; wheelRadius: number },
    roadPointsPx: [number, number][],
    speedMps: number,
    startProgress: number,
    loop: boolean,
    direction: 1 | -1,
    laneOffset: number
  ) => {
    const curve = new THREE.CatmullRomCurve3(
      roadPointsPx.map(([px, py]) => new THREE.Vector3(WX(px), 0, WZ(py)))
    );
    const length = curve.getLength();
    const p0 = curve.getPointAt(startProgress);
    const tan = curve.getTangentAt(startProgress).multiplyScalar(direction);
    const yaw = Math.atan2(tan.x, tan.z);
    built.root.position.copy(p0);
    built.root.rotation.y = yaw;
    vehicles.push({
      ...built,
      curve,
      length,
      speedMps,
      progress: startProgress,
      loop,
      direction,
      yaw,
      laneOffset,
    });
  };

  // 1) University Shuttle Bus cruising along Main Boulevard -> Central Spine -> Koel -> Baitarni
  const shuttlePoints: [number, number][] = [
    ...CAMPUS_ROADS[0][1],
    [520, 368],
    [528, 430],
    [540, 495],
    [588, 520],
    [608, 570],
    [638, 632],
    [690, 668],
    [742, 682],
    [800, 665],
  ];
  addMovingVehicle(createCampusShuttle(), shuttlePoints, 9.5, 0.14, false, 1, 1.4);

  // 2) Campus Sedans & SUVs gliding along internal campus roads
  addMovingVehicle(createRealisticCar(0x1d4ed8, false), shuttlePoints, 11.2, 0.56, false, -1, -1.4);
  addMovingVehicle(
    createRealisticCar(0xe2e8f0, true),
    [
      [497, 336], [520, 368], [528, 430], [540, 495], [588, 520],
      [608, 570], [638, 632], [690, 668], [742, 682], [800, 665], [842, 622], [858, 560], [912, 492],
    ],
    10.4,
    0.72,
    false,
    -1,
    1.2
  );
  addMovingVehicle(
    createRealisticCar(0xb91c1c, false),
    [
      [158, 464], [280, 418], [400, 380], [497, 336], [466, 308], [428, 274], [398, 226],
    ],
    9.2,
    0.38,
    false,
    1,
    1.1
  );

  // 3) Realistic Highway Traffic cruising in both directions on Ranchi–Purulia Highway
  addMovingVehicle(createRealisticCar(0x0f172a, true), HIGHWAY_PATH, 21.0, 0.18, true, 1, 2.4);
  addMovingVehicle(createRealisticCar(0xd97706, false), HIGHWAY_PATH, 19.5, 0.64, true, 1, 2.4);
  addMovingVehicle(createRealisticCar(0xf8fafc, false), HIGHWAY_PATH, 22.5, 0.82, true, -1, 2.4);
  if (!isSoftwareGl) {
    addMovingVehicle(createRealisticCar(0x0d9488, true), HIGHWAY_PATH, 18.8, 0.35, true, -1, 2.4);
  }

  // ==================== 3. LIVELY GROUPS OF PEOPLE ENJOYING CAMPUS ====================
  const enjoyers: EnjoyingPerson[] = [];
  const flyingBalls: FlyingBall[] = [];

  const spawnSocialCircle = (
    centerPx: number,
    centerPy: number,
    radiusM: number,
    members: Array<{ role: EnjoyRole; angle: number; withCup?: boolean; withGuitar?: boolean; withNotebook?: boolean }>,
    seedOffset: number
  ) => {
    const cx = WX(centerPx);
    const cz = WZ(centerPy);
    members.forEach((m, idx) => {
      const px = cx + Math.cos(m.angle) * radiusM;
      const pz = cz + Math.sin(m.angle) * radiusM;
      const rig = createArticulatedHuman(seedOffset + idx, {
        withCup: m.withCup,
        withGuitar: m.withGuitar,
        withNotebook: m.withNotebook,
        withBackpack: idx % 3 === 1 && !m.withGuitar,
        scale: 1.48 + (idx % 2) * 0.07,
      });
      const baseYaw = Math.atan2(cx - px, cz - pz);
      rig.root.position.set(px, 0, pz);
      rig.root.rotation.y = baseYaw;
      enjoyers.push({
        rig,
        role: m.role,
        phase: seedOffset * 0.9 + idx * 1.4,
        baseY: 0,
        baseYaw,
      });
    });
  };

  // Group 1: Nescafe Plaza Coffee & Laughter Hangout (open courtyard east of umbrellas & marker)
  spawnSocialCircle(
    498,
    370,
    2.4,
    [
      { role: 'chat', angle: 0.2, withCup: true },
      { role: 'wave', angle: 1.85, withCup: true },
      { role: 'clap', angle: 3.4 },
      { role: 'chat', angle: 4.9, withCup: true },
    ],
    2
  );

  // Group 2: Koel Cafeteria Acoustic Music & Jam Session
  spawnSocialCircle(
    678,
    678,
    2.8,
    [
      { role: 'guitar', angle: 0.4, withGuitar: true },
      { role: 'clap', angle: 2.0 },
      { role: 'cheer', angle: 3.5 },
      { role: 'clap', angle: 5.0, withCup: true },
    ],
    9
  );

  // Group 3: Dassam Block Nescafe-Facing Entrance Plaza Hangout
  spawnSocialCircle(
    562,
    514,
    2.7,
    [
      { role: 'chat', angle: 0.5, withNotebook: true },
      { role: 'wave', angle: 2.1 },
      { role: 'chat', angle: 3.7 },
      { role: 'clap', angle: 5.2, withNotebook: true },
    ],
    15
  );

  // Group 4: Central Library Colonnade Study & Conversation Circle
  spawnSocialCircle(
    426,
    252,
    2.4,
    [
      { role: 'chat', angle: 0.3, withNotebook: true },
      { role: 'chat', angle: 2.4, withNotebook: true },
      { role: 'wave', angle: 4.5 },
    ],
    22
  );

  // Group 5: Damodar–Baitarni–Amanat Green Courtyard Lawn Hangout
  spawnSocialCircle(
    838,
    546,
    3.0,
    [
      { role: 'cheer', angle: 0.1 },
      { role: 'clap', angle: 1.7 },
      { role: 'chat', angle: 3.2 },
      { role: 'wave', angle: 4.8 },
    ],
    28
  );

  // Group 6: Cricket Ground Friends Tossing a Ball & Cheering on the Oval
  {
    const aPos = new THREE.Vector3(WX(716), 0, WZ(564));
    const bPos = new THREE.Vector3(WX(752), 0, WZ(584));
    const rigA = createArticulatedHuman(35, { scale: 1.54 });
    const rigB = createArticulatedHuman(36, { scale: 1.54 });
    const yawA = Math.atan2(bPos.x - aPos.x, bPos.z - aPos.z);
    const yawB = Math.atan2(aPos.x - bPos.x, aPos.z - bPos.z);
    rigA.root.position.copy(aPos);
    rigA.root.rotation.y = yawA;
    rigB.root.position.copy(bPos);
    rigB.root.rotation.y = yawB;

    enjoyers.push(
      { rig: rigA, role: 'catchA', phase: 0, baseY: 0, baseYaw: yawA },
      { rig: rigB, role: 'catchB', phase: 0, baseY: 0, baseYaw: yawB }
    );

    const ballGeo = trackGeo(new THREE.SphereGeometry(0.32, 10, 8));
    const ballMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    scene.add(ballMesh);
    flyingBalls.push({
      mesh: ballMesh,
      a: aPos.clone().setY(2.2),
      b: bPos.clone().setY(2.2),
      phase: 0,
    });

    // Cheering spectators near the west boundary of Cricket Ground
    spawnSocialCircle(
      684,
      588,
      2.6,
      [
        { role: 'cheer', angle: 0.8 },
        { role: 'clap', angle: 2.9 },
        { role: 'wave', angle: 4.9 },
      ],
      40
    );
  }

  // ==================== ANIMATION UPDATE LOOP (ZERO GC) ====================
  const _pos = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _side = new THREE.Vector3();

  const update = (dt: number, elapsed: number, nightFactor: number, reducedMotion: boolean) => {
    // Update vehicle lights for Dusk/Night
    const hlIntensity = 0.2 + nightFactor * 2.8;
    const tlIntensity = 0.25 + nightFactor * 2.1;
    for (const m of headlightMats) m.emissiveIntensity = hlIntensity;
    for (const m of taillightMats) m.emissiveIntensity = tlIntensity;
    for (const b of headlightBeams) {
      (b.material as THREE.MeshBasicMaterial).opacity = nightFactor * 0.34;
    }

    if (reducedMotion) return;

    // 1) Realistic Human Walking Animation
    for (const w of walkers) {
      const distStep = w.speedMps * dt;
      w.progress += (distStep / Math.max(1, w.length)) * w.direction;
      if (w.progress >= 0.99) {
        w.progress = 0.99;
        w.direction = -1;
      } else if (w.progress <= 0.01) {
        w.progress = 0.01;
        w.direction = 1;
      }

      w.curve.getPointAt(w.progress, _pos);
      w.curve.getTangentAt(w.progress, _tan).multiplyScalar(w.direction);
      const targetYaw = Math.atan2(_tan.x, _tan.z);
      w.yaw = lerpAngle(w.yaw, targetYaw, Math.min(1, dt * 8));

      w.rig.root.position.set(_pos.x, 0, _pos.z);
      w.rig.root.rotation.y = w.yaw;

      // Natural gait cadence synchronized to walking speed
      w.stridePhase += distStep * 2.65;
      const s = Math.sin(w.stridePhase);
      const c = Math.cos(w.stridePhase);

      // Striding legs with realistic knee flexion on swing phase
      w.rig.leftLeg.rotation.x = s * 0.56;
      w.rig.rightLeg.rotation.x = -s * 0.56;
      w.rig.leftKnee.rotation.x = Math.max(0, -c) * 0.68;
      w.rig.rightKnee.rotation.x = Math.max(0, c) * 0.68;

      // Counter-swinging arms
      w.rig.leftArm.rotation.x = -s * 0.54;
      w.rig.rightArm.rotation.x = s * 0.54;
      w.rig.leftArm.rotation.z = 0.07;
      w.rig.rightArm.rotation.z = -0.07;

      // Subtle vertical gait bounce, slight forward lean, and hip/shoulder counter-rotation
      w.rig.body.position.y = 0.92 + Math.abs(c) * 0.055;
      w.rig.body.rotation.x = 0.06;
      w.rig.body.rotation.y = -s * 0.09;
      w.rig.head.rotation.y = Math.sin(elapsed * 0.9 + w.stridePhase * 0.15) * 0.12;
    }

    // 2) Realistic Moving Cars & Campus Shuttle
    for (const v of vehicles) {
      const distStep = v.speedMps * dt;
      v.progress += (distStep / Math.max(1, v.length)) * v.direction;

      if (v.loop) {
        if (v.progress > 1) v.progress -= 1;
        if (v.progress < 0) v.progress += 1;
      } else {
        if (v.progress >= 0.985) {
          v.progress = 0.985;
          v.direction = -1;
        } else if (v.progress <= 0.015) {
          v.progress = 0.015;
          v.direction = 1;
        }
      }

      v.curve.getPointAt(v.progress, _pos);
      v.curve.getTangentAt(v.progress, _tan).multiplyScalar(v.direction).normalize();
      // Left-hand Indian traffic lane offset perpendicular to travel direction
      _side.set(_tan.z, 0, -_tan.x).multiplyScalar(v.laneOffset);
      v.root.position.set(_pos.x + _side.x, 0, _pos.z + _side.z);

      const targetYaw = Math.atan2(_tan.x, _tan.z);
      v.yaw = lerpAngle(v.yaw, targetYaw, Math.min(1, dt * 7.5));
      v.root.rotation.y = v.yaw;

      // Subtle chassis suspension micro-bounce
      v.chassis.position.y = Math.sin(elapsed * 12 + v.speedMps) * 0.025;
      v.chassis.rotation.z = Math.sin(elapsed * 3.2 + v.laneOffset) * 0.012;

      // Rotate all 4 individual wheels proportionally to distance travelled
      const wheelSpin = distStep / v.wheelRadius;
      for (const w of v.wheels) {
        w.rotation.x += wheelSpin;
      }
    }

    // 3) Groups of People Enjoying Campus Life
    for (const p of enjoyers) {
      const t = elapsed + p.phase;
      const { rig } = p;

      // Reset legs to relaxed standing stance
      rig.leftLeg.rotation.x = 0.04;
      rig.rightLeg.rotation.x = -0.04;
      rig.leftKnee.rotation.x = 0;
      rig.rightKnee.rotation.x = 0;

      if (p.role === 'chat') {
        rig.body.position.y = 0.92 + Math.sin(t * 2.4) * 0.02;
        rig.body.rotation.y = Math.sin(t * 1.1) * 0.14;
        rig.head.rotation.x = Math.sin(t * 3.1) * 0.14;
        rig.head.rotation.y = Math.sin(t * 1.5) * 0.22;
        rig.rightArm.rotation.x = -0.75 + Math.sin(t * 3.6) * 0.28;
        rig.rightArm.rotation.z = -0.18;
        rig.leftArm.rotation.x = -0.22 + Math.cos(t * 2.4) * 0.16;
        rig.leftArm.rotation.z = 0.1;
      } else if (p.role === 'wave') {
        rig.body.position.y = 0.92 + Math.abs(Math.sin(t * 3.0)) * 0.04;
        rig.body.rotation.y = Math.sin(t * 1.4) * 0.12;
        rig.head.rotation.y = Math.sin(t * 2.0) * 0.18;
        rig.rightArm.rotation.x = -2.45;
        rig.rightArm.rotation.z = -0.35 + Math.sin(t * 7.5) * 0.38;
        rig.leftArm.rotation.x = -0.18;
        rig.leftArm.rotation.z = 0.14;
      } else if (p.role === 'clap') {
        const beat = Math.abs(Math.sin(t * 5.2));
        rig.body.position.y = 0.92 + beat * 0.05;
        rig.head.rotation.x = Math.sin(t * 5.2) * 0.12;
        rig.leftArm.rotation.x = -1.1;
        rig.rightArm.rotation.x = -1.1;
        rig.leftArm.rotation.z = -0.25 + beat * 0.28;
        rig.rightArm.rotation.z = 0.25 - beat * 0.28;
      } else if (p.role === 'guitar') {
        rig.body.position.y = 0.92 + Math.sin(t * 3.8) * 0.03;
        rig.body.rotation.z = Math.sin(t * 1.9) * 0.07;
        rig.head.rotation.x = Math.sin(t * 3.8) * 0.14;
        rig.leftArm.rotation.x = -0.95;
        rig.leftArm.rotation.z = -0.28;
        rig.rightArm.rotation.x = -0.85 + Math.sin(t * 11) * 0.24;
        rig.rightArm.rotation.z = 0.22;
      } else if (p.role === 'cheer') {
        const hop = Math.max(0, Math.sin(t * 4.4));
        rig.root.position.y = p.baseY + hop * 0.26;
        rig.body.position.y = 0.92;
        rig.leftArm.rotation.x = -2.55 + Math.sin(t * 6) * 0.2;
        rig.rightArm.rotation.x = -2.55 - Math.sin(t * 6) * 0.2;
        rig.leftArm.rotation.z = 0.28;
        rig.rightArm.rotation.z = -0.28;
        rig.head.rotation.x = -0.15;
      } else if (p.role === 'catchA' || p.role === 'catchB') {
        const cycle = (elapsed * 0.45) % 2;
        const isThrowing = p.role === 'catchA' ? cycle < 0.25 : cycle >= 1 && cycle < 1.25;
        const isCatching = p.role === 'catchA' ? cycle > 1.75 : cycle > 0.75 && cycle < 1;
        rig.body.position.y = 0.92 + Math.sin(elapsed * 3.2) * 0.03;
        if (isThrowing) {
          rig.rightArm.rotation.x = -2.4 + (cycle % 1) * 6.0;
          rig.leftArm.rotation.x = -0.4;
        } else if (isCatching) {
          rig.rightArm.rotation.x = -1.35;
          rig.leftArm.rotation.x = -1.35;
        } else {
          rig.rightArm.rotation.x = -0.45 + Math.sin(elapsed * 2.5) * 0.15;
          rig.leftArm.rotation.x = -0.45 - Math.sin(elapsed * 2.5) * 0.15;
        }
      }
    }

    // 4) Parabolic Tossed Ball between Cricket Ground Friends
    for (const ball of flyingBalls) {
      const cycle = (elapsed * 0.45 + ball.phase) % 2;
      const forward = cycle <= 1;
      const t = forward ? cycle : 2 - cycle;
      ball.mesh.position.lerpVectors(ball.a, ball.b, t);
      ball.mesh.position.y += Math.sin(t * Math.PI) * 5.8;
      ball.mesh.rotation.x += dt * 7;
      ball.mesh.rotation.z += dt * 5;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { update, dispose };
}
