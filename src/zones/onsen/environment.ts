import * as THREE from 'three';
import { LanternInstance } from './types';

export const POOL_CENTER = new THREE.Vector3(0, 0, -0.3);
export const POOL_W = 4.6;
export const POOL_D = 3.6;
export const WATER_Y = 0.42;
export const TATAMI_SURFACE_Y = 0.28;
export const STEAM_COUNT = 240;

export interface SteamParticleDatum {
  baseX: number;
  baseZ: number;
  life: number;
  speed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
}

export interface OnsenEnvironment {
  starField: THREE.Points;
  starMat: THREE.PointsMaterial;
  moonMesh: THREE.Mesh;
  moonMat: THREE.MeshBasicMaterial;
  waterGeo: THREE.PlaneGeometry;
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshStandardMaterial;
  steamGeo: THREE.BufferGeometry;
  steamMat: THREE.PointsMaterial;
  steamData: SteamParticleDatum[];
  lanterns: LanternInstance[];
  hinokiMat: THREE.MeshStandardMaterial;
  fencePostMat: THREE.MeshStandardMaterial;
}

export function buildOnsenEnvironment(
  scene: THREE.Scene,
  textures: {
    starTex: THREE.CanvasTexture;
    tatamiTex: THREE.CanvasTexture;
    woodGridTex: THREE.CanvasTexture;
    steamTex: THREE.CanvasTexture;
    norenTextures: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture];
  },
): OnsenEnvironment {
  const lanterns: LanternInstance[] = [];

  // 1. Starfield & Moon for Night Mode
  const starGeo = new THREE.BufferGeometry();
  const starCount = 360;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42 + 0.08;
    const r = 46 + Math.random() * 14;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    size: 1.25,
    map: textures.starTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xfff4c8,
    transparent: true,
    opacity: 0,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.1, 24, 24), moonMat);
  moonMesh.position.set(-18, 22, -26);
  scene.add(moonMesh);

  // 2. Outer Meadow & 12x12 Wooden Courtyard Deck
  const outerGround = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 36, 0.5, 48),
    new THREE.MeshStandardMaterial({ color: 0xc6d8a4, roughness: 0.95 }),
  );
  outerGround.position.y = -0.35;
  outerGround.receiveShadow = true;
  // 合成島嶼時，外圍草地改由島嶼的小島地形取代
  void outerGround;

  const gardenBase = new THREE.Mesh(
    new THREE.BoxGeometry(16.8, 0.3, 16.8),
    new THREE.MeshStandardMaterial({
      map: textures.woodGridTex,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  gardenBase.position.y = -0.15;
  gardenBase.receiveShadow = true;
  scene.add(gardenBase);

  // 3. Stepping Stones
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.9 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x7a7d82, roughness: 0.92 });
  const addSteppingStone = (x: number, z: number, rx = 0.55, rz = 0.42) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(rx, rx * 1.05, 0.08, 10), stoneMat);
    s.scale.set(1, 1, rz / rx);
    s.position.set(x, 0.02, z);
    s.rotation.y = Math.random() * 0.6;
    s.receiveShadow = true;
    scene.add(s);
  };
  [
    [0, 7.1],
    [0.2, 5.9],
    [-0.15, 4.7],
    [0.1, 3.5],
    [1.8, 3.2],
    [3.1, 3.4],
    [-2.0, 2.8],
    [-3.4, 2.5],
  ].forEach((p) => addSteppingStone(p[0], p[1]));

  // 4. Raised Tatami Rest Area (Stage for guest stacking!)
  const tatamiGroup = new THREE.Group();
  const tatamiDeckFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.24, 4.4),
    new THREE.MeshStandardMaterial({ color: 0xb8824b, roughness: 0.78 }),
  );
  tatamiDeckFrame.position.y = 0.12;
  tatamiDeckFrame.castShadow = true;
  tatamiDeckFrame.receiveShadow = true;
  tatamiGroup.add(tatamiDeckFrame);

  const tatamiSurface = new THREE.Mesh(
    new THREE.BoxGeometry(4.05, 0.06, 4.05),
    new THREE.MeshStandardMaterial({ map: textures.tatamiTex, roughness: 0.88 }),
  );
  tatamiSurface.position.y = 0.25;
  tatamiSurface.receiveShadow = true;
  tatamiGroup.add(tatamiSurface);

  const lowTableTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.08, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x8e562e, roughness: 0.58 }),
  );
  lowTableTop.position.set(0.2, 0.55, -1.2);
  lowTableTop.castShadow = true;
  tatamiGroup.add(lowTableTop);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x734220, roughness: 0.7 });
  [
    [-0.4, -0.25],
    [0.4, -0.25],
    [-0.4, 0.25],
    [0.4, 0.25],
  ].forEach((leg) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), legMat);
    l.position.set(0.2 + leg[0], 0.4, -1.2 + leg[1]);
    tatamiGroup.add(l);
  });

  const teapot = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x4e7c59, roughness: 0.35 }),
  );
  teapot.scale.set(1.1, 0.85, 1.1);
  teapot.position.set(0.2, 0.68, -1.2);
  tatamiGroup.add(teapot);

  tatamiGroup.position.set(5.2, 0, 3.2);
  scene.add(tatamiGroup);

  // 5. Perimeter Wooden Fences
  const fenceWoodMat = new THREE.MeshStandardMaterial({ color: 0xb47b48, roughness: 0.8 });
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x8e5a31, roughness: 0.82 });
  const createFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const group = new THREE.Group();
    const postCount = Math.max(2, Math.round(len / 1.8) + 1);
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 8), fencePostMat);
      post.position.set(0, 0.47, -len / 2 + t * len);
      post.castShadow = true;
      group.add(post);
    }
    [0.32, 0.68].forEach((h) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len), fenceWoodMat);
      rail.position.set(0, h, 0);
      rail.castShadow = true;
      group.add(rail);
    });
    group.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    group.rotation.y = angle;
    scene.add(group);
  };
  createFenceSegment(-8.1, -8.1, 8.1, -8.1);
  createFenceSegment(-8.1, -8.1, -8.1, 8.1);
  createFenceSegment(8.1, -8.1, 8.1, 8.1);
  createFenceSegment(-8.1, 8.1, -1.7, 8.1);
  createFenceSegment(1.7, 8.1, 8.1, 8.1);

  // 6. Japanese Entrance Gate & Noren Curtain + Lantern
  const gateGroup = new THREE.Group();
  [-1.55, 1.55].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.7, 10), fencePostMat);
    pillar.position.set(px, 1.35, 0);
    pillar.castShadow = true;
    gateGroup.add(pillar);
  });
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 0.35), fencePostMat);
  gateBeam.position.set(0, 2.65, 0);
  gateBeam.castShadow = true;
  gateGroup.add(gateBeam);

  const gateRoof = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.18, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x5a4336, roughness: 0.8 }),
  );
  gateRoof.position.set(0, 2.86, 0);
  gateRoof.castShadow = true;
  gateGroup.add(gateRoof);

  const norenSideMat = new THREE.MeshStandardMaterial({
    color: 0xe67e66,
    roughness: 0.85,
  });
  [-0.85, 0, 0.85].forEach((nx, idx) => {
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.norenTextures[idx],
      roughness: 0.85,
    });
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.85, 0.05),
      [norenSideMat, norenSideMat, norenSideMat, norenSideMat, faceMat, faceMat],
    );
    cloth.position.set(nx, 2.1, 0);
    cloth.castShadow = true;
    gateGroup.add(cloth);
  });

  const gateLanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xff9e2c,
    emissiveIntensity: 0,
  });
  const gateLantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), gateLanternCoreMat);
  gateLantern.scale.set(0.9, 1.25, 0.9);
  gateLantern.position.set(1.55, 2.15, 0.36);
  gateGroup.add(gateLantern);
  const gatePointLight = new THREE.PointLight(0xffa84c, 0, 7.0, 1.6);
  gatePointLight.position.set(1.55, 2.15, 0.5);
  gateGroup.add(gatePointLight);

  gateGroup.position.set(0, 0, 8.1);
  scene.add(gateGroup);

  lanterns.push({
    light: gatePointLight,
    coreMat: gateLanternCoreMat,
    phase: 1.5,
  });

  // 7. Procedural Sakura Trees
  const createSakuraTree = (x: number, z: number, scale = 1) => {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4a33, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.4, 9), trunkMat);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    tree.add(trunk);

    const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.2, 8), trunkMat);
    branch1.position.set(0.45, 2.1, 0.1);
    branch1.rotation.z = -0.65;
    branch1.castShadow = true;
    tree.add(branch1);

    const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 1.1, 8), trunkMat);
    branch2.position.set(-0.42, 2.0, -0.15);
    branch2.rotation.z = 0.6;
    branch2.castShadow = true;
    tree.add(branch2);

    const blossomColors = [0xffb7ce, 0xffc8dd, 0xffa6c1, 0xffd6e4];
    const puffs: [number, number, number, number][] = [
      [0, 2.95, 0, 1.25],
      [0.95, 2.55, 0.35, 0.95],
      [-0.95, 2.45, -0.25, 0.98],
      [0.2, 2.65, 0.95, 0.88],
      [-0.25, 2.6, -0.92, 0.9],
      [0.45, 3.45, -0.2, 0.78],
    ];
    puffs.forEach((p, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: blossomColors[idx % blossomColors.length],
        roughness: 0.78,
      });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(p[3], 14, 12), mat);
      ball.scale.set(1.1, 0.85, 1.05);
      ball.position.set(p[0], p[1], p[2]);
      ball.castShadow = true;
      ball.receiveShadow = true;
      tree.add(ball);
    });

    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    tree.rotation.y = Math.random() * Math.PI * 2;
    scene.add(tree);
  };
  createSakuraTree(-6.5, -6.3, 1.15);
  createSakuraTree(6.4, -6.2, 1.08);
  createSakuraTree(-6.6, 6.1, 0.95);
  createSakuraTree(6.6, -1.6, 0.92);

  // 8. Stone Lanterns (Light up with warm orange PointLight at night)
  const createStoneLantern = (x: number, z: number) => {
    const g = new THREE.Group();
    const lStoneMat = new THREE.MeshStandardMaterial({ color: 0xa8aaad, roughness: 0.92 });
    const dStoneMat = new THREE.MeshStandardMaterial({ color: 0x8b8e93, roughness: 0.94 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.68), dStoneMat);
    base.position.y = 0.1;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.78, 8), lStoneMat);
    pole.position.y = 0.59;
    pole.castShadow = true;
    g.add(pole);

    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.56), dStoneMat);
    mid.position.y = 1.05;
    mid.castShadow = true;
    g.add(mid);

    const fireCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xff9b2e,
      emissiveIntensity: 0.0,
      roughness: 0.4,
    });
    const fireCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), fireCoreMat);
    fireCore.position.y = 1.29;
    g.add(fireCore);

    [
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17],
    ].forEach((c) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.06), dStoneMat);
      post.position.set(c[0], 1.29, c[1]);
      g.add(post);
    });

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.34, 4), lStoneMat);
    roof.position.y = 1.63;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), dStoneMat);
    finial.position.y = 1.84;
    g.add(finial);

    const pLight = new THREE.PointLight(0xff9c38, 0, 9.5, 1.55);
    pLight.position.set(0, 1.32, 0);
    g.add(pLight);

    g.position.set(x, 0, z);
    scene.add(g);

    lanterns.push({
      light: pLight,
      coreMat: fireCoreMat,
      phase: Math.random() * Math.PI * 2,
    });
  };
  createStoneLantern(-3.6, 3.0);
  createStoneLantern(3.5, 0.2);
  createStoneLantern(-3.8, -3.4);
  createStoneLantern(3.8, -3.4);

  // 9. Outdoor Hinoki Hot Spring Pool & Animated Sine-Wave Water
  const poolGroup = new THREE.Group();
  const poolBottom = new THREE.Mesh(
    new THREE.BoxGeometry(POOL_W, 0.16, POOL_D),
    new THREE.MeshStandardMaterial({ color: 0x5b7b85, roughness: 0.9 }),
  );
  poolBottom.position.y = 0.08;
  poolBottom.receiveShadow = true;
  poolGroup.add(poolBottom);

  const hinokiMat = new THREE.MeshStandardMaterial({ color: 0xd29b5c, roughness: 0.62 });
  const rimThickness = 0.44;
  const rimHeight = 0.56;
  const topRim = new THREE.Mesh(
    new THREE.BoxGeometry(POOL_W + rimThickness * 2, rimHeight, rimThickness),
    hinokiMat,
  );
  topRim.position.set(0, rimHeight / 2, -POOL_D / 2 - rimThickness / 2);
  const botRim = new THREE.Mesh(
    new THREE.BoxGeometry(POOL_W + rimThickness * 2, rimHeight, rimThickness),
    hinokiMat,
  );
  botRim.position.set(0, rimHeight / 2, POOL_D / 2 + rimThickness / 2);
  const leftRim = new THREE.Mesh(new THREE.BoxGeometry(rimThickness, rimHeight, POOL_D), hinokiMat);
  leftRim.position.set(-POOL_W / 2 - rimThickness / 2, rimHeight / 2, 0);
  const rightRim = new THREE.Mesh(new THREE.BoxGeometry(rimThickness, rimHeight, POOL_D), hinokiMat);
  rightRim.position.set(POOL_W / 2 + rimThickness / 2, rimHeight / 2, 0);
  [topRim, botRim, leftRim, rightRim].forEach((r) => {
    r.castShadow = true;
    r.receiveShadow = true;
    poolGroup.add(r);
  });

  const boulderPositions: [number, number, number][] = [
    [-2.8, -2.1, 0.45],
    [-1.7, -2.35, 0.38],
    [-0.4, -2.3, 0.42],
    [1.1, -2.32, 0.4],
    [2.4, -2.15, 0.48],
    [2.85, -1.1, 0.44],
    [2.85, 0.2, 0.39],
    [2.8, 1.5, 0.46],
    [-2.85, -1.0, 0.42],
    [-2.9, 0.4, 0.45],
    [-2.75, 1.7, 0.42],
    [-1.8, 2.25, 0.38],
    [1.9, 2.25, 0.41],
  ];
  boulderPositions.forEach((bp, i) => {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(bp[2], 1),
      i % 2 === 0 ? stoneMat : darkStoneMat,
    );
    rock.scale.set(1.25, 0.72, 1.1);
    rock.position.set(bp[0], 0.28, bp[1]);
    rock.rotation.set(i * 0.4, i * 0.9, 0);
    rock.castShadow = true;
    rock.receiveShadow = true;
    poolGroup.add(rock);
  });

  const waterGeo = new THREE.PlaneGeometry(POOL_W, POOL_D, 24, 18);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x7ed4f0,
    transparent: true,
    opacity: 0.75,
    roughness: 0.16,
    metalness: 0.08,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = WATER_Y;
  waterMesh.receiveShadow = true;
  poolGroup.add(waterMesh);

  poolGroup.position.copy(POOL_CENTER);
  scene.add(poolGroup);

  // 10. Rising Steam Particle System
  const steamPositions = new Float32Array(STEAM_COUNT * 3);
  const steamData: SteamParticleDatum[] = [];
  for (let i = 0; i < STEAM_COUNT; i++) {
    const life = Math.random();
    const sx = POOL_CENTER.x + (Math.random() - 0.5) * (POOL_W - 0.4);
    const sz = POOL_CENTER.z + (Math.random() - 0.5) * (POOL_D - 0.4);
    const sy = WATER_Y + 0.05 + life * 2.4;
    steamPositions[i * 3] = sx;
    steamPositions[i * 3 + 1] = sy;
    steamPositions[i * 3 + 2] = sz;
    steamData.push({
      baseX: sx,
      baseZ: sz,
      life,
      speed: 0.22 + Math.random() * 0.22,
      swayAmp: 0.14 + Math.random() * 0.18,
      swayFreq: 1.5 + Math.random() * 2.0,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
  const steamMat = new THREE.PointsMaterial({
    size: 0.78,
    map: textures.steamTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const steamPoints = new THREE.Points(steamGeo, steamMat);
  scene.add(steamPoints);

  return {
    starField,
    starMat,
    moonMesh,
    moonMat,
    waterGeo,
    waterMesh,
    waterMat,
    steamGeo,
    steamMat,
    steamData,
    lanterns,
    hinokiMat,
    fencePostMat,
  };
}
