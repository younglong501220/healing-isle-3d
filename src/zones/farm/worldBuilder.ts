import * as THREE from 'three';
import { clayMat, createSignTexture, enableShadows } from './materials';
import type { CropId } from './types';

export interface StreamRippleMesh extends THREE.Mesh {
  userData: {
    onLeft: boolean;
    baseX: number;
    baseZ: number;
    speed: number;
  };
}

export function buildDioramaTerrain(worldGroup: THREE.Group): {
  streamRipples: StreamRippleMesh[];
  foamGroup: THREE.Group;
} {
  // Base earth cut
  const baseEarth = new THREE.Mesh(
    new THREE.BoxGeometry(21.6, 2.2, 20.4),
    clayMat('#9a6d49', false, { roughness: 0.88 })
  );
  baseEarth.position.set(-0.2, -1.5, -0.5);
  worldGroup.add(enableShadows(baseEarth, false, true));

  // Lower grass clearing
  const lowerGrass = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 0.5, 13.0),
    clayMat('#8ec26d', false, { roughness: 0.84 })
  );
  lowerGrass.position.set(1.3, -0.25, -0.1);
  worldGroup.add(enableShadows(lowerGrass, true, true));

  // Clear flowing L-shaped stream
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#5ec9db',
    roughness: 0.18,
    metalness: 0.12,
    transparent: true,
    opacity: 0.86,
  });
  const streamLeft = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 19.6), waterMat);
  streamLeft.position.set(-8.6, -0.32, -0.4);
  worldGroup.add(enableShadows(streamLeft, false, true));

  const streamFront = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.35, 3.6), waterMat);
  streamFront.position.set(-0.2, -0.32, 8.0);
  worldGroup.add(enableShadows(streamFront, false, true));

  // Stream ripples
  const streamRipples: StreamRippleMesh[] = [];
  for (let i = 0; i < 14; i++) {
    const rip = new THREE.Mesh(
      new THREE.BoxGeometry(0.9 + Math.random() * 0.7, 0.06, 0.24),
      clayMat('#d4f8ff', false, { transparent: true, opacity: 0.65, roughness: 0.25 })
    ) as unknown as StreamRippleMesh;
    const onLeft = i < 7;
    rip.userData = {
      onLeft,
      baseX: onLeft ? -8.6 + (Math.random() - 0.5) * 2.2 : -8 + Math.random() * 16,
      baseZ: onLeft ? -8 + Math.random() * 15 : 8.0 + (Math.random() - 0.5) * 1.6,
      speed: 0.9 + Math.random() * 0.6,
    };
    if (onLeft) rip.rotation.y = Math.PI / 2;
    rip.position.set(rip.userData.baseX, -0.12, rip.userData.baseZ);
    streamRipples.push(rip);
    worldGroup.add(rip);
  }

  // Stream pebbles
  for (let i = 0; i < 22; i++) {
    const pebble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.28, 0),
      clayMat(i % 2 === 0 ? '#9fa5a0' : '#b8bdb5', true, { roughness: 0.7 })
    );
    pebble.scale.set(1.2, 0.65, 1);
    if (i < 11) {
      pebble.position.set(-6.4 + (Math.random() - 0.5) * 0.6, -0.02, -5 + i * 1.15);
    } else {
      pebble.position.set(-5.8 + (i - 11) * 1.35, -0.02, 6.3 + (Math.random() - 0.5) * 0.4);
    }
    worldGroup.add(enableShadows(pebble));
  }

  // Mossy rock cliffs & waterfall
  const mountainGroup = new THREE.Group();
  const cliffConfigs = [
    { x: -6.5, y: 3.4, z: -8.2, r: 4.0, sy: 1.5, c: '#7d857e' },
    { x: -2.0, y: 4.5, z: -8.6, r: 4.6, sy: 1.75, c: '#707972' },
    { x: 3.0, y: 4.2, z: -8.4, r: 4.4, sy: 1.65, c: '#7d857e' },
    { x: 7.4, y: 3.2, z: -8.0, r: 3.8, sy: 1.45, c: '#757d76' },
    { x: -9.0, y: 2.2, z: -7.5, r: 2.8, sy: 1.3, c: '#868d85' },
    { x: 9.2, y: 2.0, z: -6.4, r: 2.6, sy: 1.25, c: '#868d85' },
  ];
  cliffConfigs.forEach((cfg) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.r, 1), clayMat(cfg.c, true, { roughness: 0.88 }));
    rock.scale.set(1.15, cfg.sy, 0.9);
    rock.position.set(cfg.x, cfg.y, cfg.z);
    rock.rotation.y = Math.random() * Math.PI;
    mountainGroup.add(rock);

    const moss = new THREE.Mesh(
      new THREE.DodecahedronGeometry(cfg.r * 0.84, 1),
      clayMat('#66a850', true, { roughness: 0.82 })
    );
    moss.scale.set(1.1, 0.42, 0.86);
    moss.position.set(cfg.x, cfg.y + cfg.r * cfg.sy * 0.72, cfg.z + 0.1);
    mountainGroup.add(moss);
  });

  const waterfall = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 5.4, 0.6),
    clayMat('#8be8f8', false, { transparent: true, opacity: 0.78, roughness: 0.18 })
  );
  waterfall.position.set(-7.6, 2.4, -6.2);
  waterfall.rotation.x = 0.22;
  mountainGroup.add(waterfall);

  const foamGroup = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), clayMat('#eefcff', false, { roughness: 0.35 }));
    f.position.set(-7.6 + (i - 2.5) * 0.32, -0.05, -5.4 + (Math.random() - 0.5) * 0.4);
    foamGroup.add(f);
  }
  mountainGroup.add(foamGroup);

  const createPineTree = (x: number, y: number, z: number, scale = 1) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.4, 7), clayMat('#7c5234', false, { roughness: 0.86 }));
    trunk.position.y = 0.7;
    tree.add(trunk);
    [
      { y: 1.5, r: 1.15, h: 1.3, c: '#4c8e43' },
      { y: 2.3, r: 0.9, h: 1.1, c: '#5ba04f' },
      { y: 2.95, r: 0.62, h: 0.9, c: '#6cb35c' },
    ].forEach((layer) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(layer.r, layer.h, 7), clayMat(layer.c, true, { roughness: 0.75 }));
      cone.position.y = layer.y;
      tree.add(cone);
    });
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);
    return enableShadows(tree);
  };

  mountainGroup.add(createPineTree(-5.2, 6.2, -7.2, 0.9));
  mountainGroup.add(createPineTree(4.8, 6.0, -7.1, 1.0));
  mountainGroup.add(createPineTree(8.6, 3.6, -5.8, 0.85));
  mountainGroup.add(createPineTree(8.2, 0, -2.5, 0.95));
  mountainGroup.add(createPineTree(-5.8, 0, 0.2, 0.8));
  worldGroup.add(enableShadows(mountainGroup));

  // Cobblestone terrace + wooden deck + railings + ladders + bamboo pergola
  const terraceGroup = new THREE.Group();

  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.5, 7.8), clayMat('#8e938f', false, { roughness: 0.86 }));
  stoneBase.position.set(1.5, 0.75, -1.3);
  terraceGroup.add(stoneBase);

  for (let i = 0; i < 24; i++) {
    const cobble = new THREE.Mesh(
      new THREE.SphereGeometry(0.32 + (i % 3) * 0.06, 7, 6),
      clayMat(i % 2 === 0 ? '#a1a6a2' : '#7b807c', true)
    );
    cobble.scale.set(1.3, 0.8, 0.55);
    const col = i % 12;
    const row = Math.floor(i / 12);
    cobble.position.set(-4.0 + col * 1.0, 0.45 + row * 0.6, 2.58);
    terraceGroup.add(cobble);
  }

  const woodDeck = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.2, 8.1), clayMat('#d49e66', false, { roughness: 0.68 }));
  woodDeck.position.set(1.5, 1.52, -1.3);
  terraceGroup.add(woodDeck);

  for (let i = -3; i <= 3; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.02, 0.05), clayMat('#b67d47'));
    seam.position.set(1.5, 1.635, -1.3 + i * 1.05);
    terraceGroup.add(seam);
  }

  const addFenceSegment = (x1: number, z1: number, x2: number, z2: number, y: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.1), clayMat('#9b6438'));
    rail.position.set((x1 + x2) / 2, y + 0.55, (z1 + z2) / 2);
    rail.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    terraceGroup.add(rail);

    const railLow = rail.clone();
    railLow.position.y = y + 0.28;
    terraceGroup.add(railLow);

    const steps = Math.max(2, Math.round(len / 1.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 7), clayMat('#7c4d28'));
      post.position.set(x1 + (x2 - x1) * t, y + 0.36, z1 + (z2 - z1) * t);
      terraceGroup.add(post);
    }
  };
  addFenceSegment(-4.6, -5.2, -4.6, 2.6, 1.6);
  addFenceSegment(7.6, -5.2, 7.6, 2.6, 1.6);
  addFenceSegment(-4.6, 2.6, -2.7, 2.6, 1.6);
  addFenceSegment(-1.3, 2.6, 3.3, 2.6, 1.6);
  addFenceSegment(4.7, 2.6, 7.6, 2.6, 1.6);

  const createWoodenLadder = (x: number) => {
    const ladder = new THREE.Group();
    const matSide = clayMat('#875329');
    const matStep = clayMat('#c78f56');
    [-0.48, 0.48].forEach((sx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 0.18), matSide);
      rail.position.set(sx, 0.8, 3.15);
      rail.rotation.x = -0.58;
      ladder.add(rail);
    });
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.26), matStep);
      const frac = (s + 0.5) / 5;
      step.position.set(0, 0.18 + frac * 1.35, 3.68 - frac * 1.05);
      ladder.add(step);
    }
    ladder.position.x = x;
    return ladder;
  };
  terraceGroup.add(createWoodenLadder(-2.0));
  terraceGroup.add(createWoodenLadder(4.0));

  // Bamboo vine pergola
  const pergola = new THREE.Group();
  const bambooMat = clayMat('#76a44e', false, { roughness: 0.58 });
  const vineLeafMat = clayMat('#4b8c3b', true);
  [
    [-1.1, -0.9],
    [1.1, -0.9],
    [-1.1, 0.9],
    [1.1, 0.9],
  ].forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 7), bambooMat);
    pole.position.set(px, 1.18, pz);
    pergola.add(pole);
  });
  for (let i = -2; i <= 2; i++) {
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.6, 6), bambooMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 2.32, i * 0.45);
    pergola.add(topBar);
  }
  for (let i = -2; i <= 2; i++) {
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 6), bambooMat);
    crossBar.rotation.x = Math.PI / 2;
    crossBar.position.set(i * 0.52, 2.38, 0);
    pergola.add(crossBar);
  }
  for (let i = 0; i < 18; i++) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + Math.random() * 0.14, 0), vineLeafMat);
    leaf.scale.set(1.2, 0.55, 1.1);
    leaf.position.set((Math.random() - 0.5) * 2.4, 2.45 + Math.random() * 0.15, (Math.random() - 0.5) * 2.0);
    pergola.add(leaf);
  }
  [
    [-1.1, 0.9],
    [1.1, 0.9],
    [1.1, -0.9],
  ].forEach(([vx, vz]) => {
    for (let k = 0; k < 4; k++) {
      const hang = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), vineLeafMat);
      hang.position.set(vx + (Math.random() - 0.5) * 0.25, 2.1 - k * 0.26, vz + (Math.random() - 0.5) * 0.25);
      pergola.add(hang);
    }
  });
  const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.45, 0.36, 10), clayMat('#8c562c'));
  teaTable.position.set(0, 0.18, 0);
  pergola.add(teaTable);
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), clayMat('#b84435', false, { roughness: 0.42 }));
  teapot.position.set(0.08, 0.44, 0.04);
  pergola.add(teapot);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.08, 8), clayMat('#f6efd9', false, { roughness: 0.35 }));
  cup.position.set(-0.18, 0.4, 0.12);
  pergola.add(cup);

  pergola.position.set(5.5, 1.6, 1.1);
  terraceGroup.add(pergola);
  worldGroup.add(enableShadows(terraceGroup));

  // Water well
  const wellGroup = new THREE.Group();
  const wellRing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.65, 10), clayMat('#8d928d', true));
  wellRing.position.y = 0.32;
  wellGroup.add(wellRing);
  const wellWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.06, 10),
    clayMat('#4ac3dc', false, { roughness: 0.18 })
  );
  wellWater.position.y = 0.58;
  wellGroup.add(wellWater);
  [-0.55, 0.55].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 6), clayMat('#7c4d28'));
    post.position.set(px, 0.85, 0);
    wellGroup.add(post);
  });
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.55, 4), clayMat('#a8683a', true));
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.position.y = 1.62;
  wellGroup.add(wellRoof);
  wellGroup.position.set(-5.2, 0, 2.0);
  worldGroup.add(enableShadows(wellGroup));

  // Chicken pasture fence & feed trough
  const pastureGroup = new THREE.Group();
  const addPastureFence = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), clayMat('#a66c3c'));
    bar.position.set((x1 + x2) / 2, 0.42, (z1 + z2) / 2);
    bar.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    pastureGroup.add(bar);
    const steps = Math.max(2, Math.round(len / 1.1));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 6), clayMat('#7c4d28'));
      p.position.set(x1 + (x2 - x1) * t, 0.27, z1 + (z2 - z1) * t);
      pastureGroup.add(p);
    }
  };
  addPastureFence(2.8, 3.4, 7.4, 3.4);
  addPastureFence(7.4, 3.4, 7.4, 6.0);
  addPastureFence(2.8, 6.0, 7.4, 6.0);
  addPastureFence(2.8, 3.4, 2.8, 4.4);
  addPastureFence(2.8, 5.2, 2.8, 6.0);

  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.4), clayMat('#9b6438'));
  trough.position.set(6.4, 0.1, 4.0);
  pastureGroup.add(trough);
  const feed = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.28), clayMat('#f2cf5c'));
  feed.position.set(6.4, 0.2, 4.0);
  pastureGroup.add(feed);
  worldGroup.add(enableShadows(pastureGroup));

  return { streamRipples, foamGroup };
}

export function buildMansionStage1(): THREE.Group {
  const g = new THREE.Group();
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 2.4), clayMat('#e6cfac'));
  cabin.position.set(1.5, 2.45, -3.3);
  g.add(cabin);

  [-0.1, 3.1].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.75, 8), clayMat('#875329'));
    pillar.position.set(px, 2.48, -2.08);
    g.add(pillar);
  });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.08), clayMat('#7c4a24'));
  door.position.set(1.5, 2.22, -2.08);
  g.add(door);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.25, 4), clayMat('#c79e59', true, { roughness: 0.85 }));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.92);
  roof.position.set(1.5, 3.85, -3.3);
  g.add(roof);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    clayMat('#ffb84d', false, { emissive: '#ff8a1e', emissiveIntensity: 0.45, roughness: 0.4 })
  );
  lantern.position.set(2.35, 2.95, -1.95);
  g.add(lantern);

  return enableShadows(g);
}

export function buildMansionStage2(): { group: THREE.Group; stoneMillRotor: THREE.Group } {
  const g = new THREE.Group();

  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 2.8), clayMat('#f4ecd8'));
  mainHall.position.set(1.5, 2.65, -3.5);
  g.add(mainHall);

  [-0.6, 0.7, 2.3, 3.6].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.15, 8), clayMat('#b83227', false, { roughness: 0.55 }));
    col.position.set(px, 2.68, -2.05);
    g.add(col);
  });
  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 0.1), clayMat('#6e3a1c'));
  gate.position.set(1.5, 2.35, -2.08);
  g.add(gate);

  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.35, 4), clayMat('#4e626e', true, { roughness: 0.65 }));
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.38, 1, 0.95);
  mainRoof.position.set(1.5, 4.3, -3.5);
  g.add(mainRoof);

  [-2.3, 5.3].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 2.6), clayMat('#f4ecd8'));
    wing.position.set(wx, 2.42, -3.0);
    g.add(wing);
    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.0, 4), clayMat('#4e626e', true, { roughness: 0.65 }));
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.scale.set(1.0, 1, 1.15);
    wingRoof.position.set(wx, 3.68, -3.0);
    g.add(wingRoof);

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 8, 8),
      clayMat('#e63c2e', false, { emissive: '#ff3b1f', emissiveIntensity: 0.5, roughness: 0.4 })
    );
    lamp.position.set(wx, 2.9, -1.62);
    g.add(lamp);
  });

  // Stone mill
  const millBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.55, 10), clayMat('#8d918e'));
  millBase.position.set(-5.1, 0.28, -2.2);
  g.add(millBase);

  const stoneMillRotor = new THREE.Group();
  const millTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.3, 10), clayMat('#a9ada9'));
  stoneMillRotor.add(millTop);
  const millHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 6), clayMat('#7c4d28'));
  millHandle.position.set(0.34, 0.22, 0);
  stoneMillRotor.add(millHandle);
  stoneMillRotor.position.set(-5.1, 0.7, -2.2);
  g.add(stoneMillRotor);

  return { group: enableShadows(g), stoneMillRotor };
}

export function buildMansionStage3(maxAnisotropy: number): {
  group: THREE.Group;
  stoneMillRotor: THREE.Group;
} {
  const { group: g, stoneMillRotor } = buildMansionStage2();

  const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.85, 2.3), clayMat('#fbf2de'));
  upperFloor.position.set(1.5, 4.95, -3.55);
  g.add(upperFloor);

  [-0.1, 3.1].forEach((px) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.85, 8), clayMat('#b83227', false, { roughness: 0.55 }));
    p.position.set(px, 4.95, -2.35);
    g.add(p);
  });

  const topRoof = new THREE.Mesh(new THREE.ConeGeometry(3.15, 1.45, 4), clayMat('#3f5463', true, { roughness: 0.62 }));
  topRoof.rotation.y = Math.PI / 4;
  topRoof.scale.set(1.32, 1, 0.96);
  topRoof.position.set(1.5, 6.5, -3.55);
  g.add(topRoof);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    clayMat('#f2bf38', false, { metalness: 0.65, roughness: 0.25 })
  );
  finial.position.set(1.5, 7.35, -3.55);
  g.add(finial);

  const plaqueTex = createSignTexture('世外桃源', '#7b1f17', '#ffdf70', '#f0b83a', maxAnisotropy);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 0.12), [
    clayMat('#d49a28', false, { metalness: 0.45, roughness: 0.35 }),
    clayMat('#d49a28', false, { metalness: 0.45, roughness: 0.35 }),
    clayMat('#d49a28', false, { metalness: 0.45, roughness: 0.35 }),
    clayMat('#d49a28', false, { metalness: 0.45, roughness: 0.35 }),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.48 }),
    clayMat('#7b1f17'),
  ]);
  plaque.position.set(1.5, 3.88, -2.18);
  g.add(plaque);

  // Stream gazebo pavilion
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.3), clayMat('#b97b45'));
  bridge.position.set(-5.7, 0.45, -1.8);
  g.add(bridge);

  const gazeboBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.25, 6), clayMat('#c98e55'));
  gazeboBase.position.set(-7.6, 0.48, -1.8);
  g.add(gazeboBase);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.65, 6), clayMat('#b83227'));
    post.position.set(-7.6 + Math.cos(ang) * 1.15, 1.35, -1.8 + Math.sin(ang) * 1.15);
    g.add(post);
  }
  const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(1.78, 0.95, 6), clayMat('#445a68', true));
  gazeboRoof.position.set(-7.6, 2.55, -1.8);
  g.add(gazeboRoof);

  return { group: enableShadows(g), stoneMillRotor };
}

export function createCropMesh(cropId: CropId): THREE.Group {
  const g = new THREE.Group();
  if (cropId === 'cabbage') {
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 7), clayMat('#5cb84d'));
      leaf.scale.set(1.1, 0.85, 0.65);
      leaf.position.set(Math.cos(ang) * 0.14, 0.16, Math.sin(ang) * 0.14);
      g.add(leaf);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), clayMat('#a7e378'));
    core.position.y = 0.22;
    g.add(core);
  } else if (cropId === 'pumpkin') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 9, 8), clayMat('#f49a24', false, { roughness: 0.65 }));
    body.scale.set(1.15, 0.85, 1.15);
    body.position.y = 0.23;
    g.add(body);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.16, 6), clayMat('#527a34'));
    stem.position.y = 0.46;
    g.add(stem);
  } else {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.24, 7), clayMat('#7c3a22'));
    stem.position.y = 0.12;
    g.add(stem);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 9, 7),
      clayMat('#c93a32', false, { emissive: '#6e1414', emissiveIntensity: 0.35, roughness: 0.45 })
    );
    cap.scale.set(1.25, 0.42, 1.05);
    cap.position.y = 0.27;
    g.add(cap);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.04, 6, 12),
      clayMat('#f7d560', false, { metalness: 0.35, roughness: 0.35 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.26;
    g.add(rim);
  }
  return enableShadows(g);
}

export function createChickenMesh(isRooster: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = isRooster ? '#fff2da' : '#ffffff';
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 8), clayMat(bodyColor));
  body.scale.set(0.95, 0.88, 1.18);
  body.position.y = 0.25;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), clayMat(bodyColor));
  head.position.set(0, 0.43, 0.18);
  g.add(head);

  const combSize = isRooster ? 0.085 : 0.05;
  const comb = new THREE.Mesh(new THREE.SphereGeometry(combSize, 6, 6), clayMat('#de362a'));
  comb.scale.set(0.6, 1.2, 1.3);
  comb.position.set(0, 0.56, 0.19);
  g.add(comb);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 6), clayMat('#f79d25'));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.42, 0.33);
  g.add(beak);

  [-0.08, 0.08].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), clayMat('#221c18'));
    eye.position.set(ex, 0.46, 0.28);
    g.add(eye);
  });

  const tailColor = isRooster ? '#d94832' : '#f2ede0';
  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(isRooster ? 0.11 : 0.08, isRooster ? 0.28 : 0.18, 6),
    clayMat(tailColor)
  );
  tail.rotation.x = -0.6;
  tail.position.set(0, 0.34, -0.26);
  g.add(tail);

  return enableShadows(g);
}

function buildRealisticHead(
  skinColor: string,
  hairColor: string,
  options: {
    browColor?: string;
    eyeWhite?: boolean;
    beardStyle?: 'none' | 'guanyu' | 'zhangfei' | 'goatee';
  } = {}
): THREE.Group {
  const headGroup = new THREE.Group();
  const skinMat = clayMat(skinColor, false, { roughness: 0.68 });
  const hairMat = clayMat(hairColor, false, { roughness: 0.82 });
  const browMat = clayMat(options.browColor ?? hairColor, false, { roughness: 0.85 });

  // Cranium + tapered jaw for realistic oval human head (~0.20 tall)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), skinMat);
  cranium.scale.set(0.86, 1.08, 0.96);
  cranium.position.y = 0.11;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.044, 0.075, 10), skinMat);
  jaw.scale.set(0.86, 1, 0.92);
  jaw.position.set(0, 0.048, 0.012);
  headGroup.add(jaw);

  // Ears
  [-0.076, 0.076].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 7, 7), skinMat);
    ear.scale.set(0.45, 1.15, 0.7);
    ear.position.set(ex, 0.1, -0.005);
    headGroup.add(ear);
  });

  // Sculpted nose bridge
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.024), skinMat);
  nose.position.set(0, 0.095, 0.086);
  nose.rotation.x = -0.18;
  headGroup.add(nose);

  // Realistic small eyes + brow ridges
  [-0.028, 0.028].forEach((ex) => {
    const side = ex < 0 ? -1 : 1;
    if (options.eyeWhite) {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), clayMat('#f8f6f0'));
      sclera.scale.set(1.1, 0.8, 0.55);
      sclera.position.set(ex, 0.116, 0.078);
      headGroup.add(sclera);
    }
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), clayMat('#1f1814'));
    iris.position.set(ex, 0.116, options.eyeWhite ? 0.083 : 0.079);
    headGroup.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.007, 0.01), browMat);
    brow.position.set(ex, 0.132, 0.08);
    brow.rotation.z = side * (options.beardStyle === 'zhangfei' ? -0.22 : -0.08);
    headGroup.add(brow);
  });

  // Subtle mouth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.005, 0.008), clayMat('#9c5a4c'));
  mouth.position.set(0, 0.058, 0.075);
  headGroup.add(mouth);

  // Hair cap
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.091, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.scale.set(0.87, 1.06, 0.98);
  hairCap.position.set(0, 0.118, -0.006);
  headGroup.add(hairCap);

  // Facial hair styles
  if (options.beardStyle === 'guanyu') {
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.014), hairMat);
    mustache.position.set(0, 0.066, 0.078);
    headGroup.add(mustache);

    // Long flowing Guan Yu beard (five-tuft silhouette)
    const mainBeard = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.34, 8), hairMat);
    mainBeard.scale.set(0.95, 1, 0.45);
    mainBeard.rotation.x = Math.PI - 0.1;
    mainBeard.position.set(0, -0.1, 0.088);
    headGroup.add(mainBeard);

    [-0.026, 0.026].forEach((bx) => {
      const sideBeard = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.24, 6), hairMat);
      sideBeard.rotation.x = Math.PI - 0.08;
      sideBeard.position.set(bx, -0.055, 0.078);
      headGroup.add(sideBeard);
    });
  } else if (options.beardStyle === 'zhangfei') {
    const fullBeard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), hairMat);
    fullBeard.scale.set(1.15, 1.05, 0.65);
    fullBeard.position.set(0, 0.042, 0.054);
    headGroup.add(fullBeard);

    [-0.038, 0.038].forEach((wx) => {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.065, 0.045), hairMat);
      sideburn.position.set(wx, 0.072, 0.04);
      headGroup.add(sideburn);
    });
  } else if (options.beardStyle === 'goatee') {
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.008, 0.01), hairMat);
    mustache.position.set(0, 0.065, 0.077);
    headGroup.add(mustache);

    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.1, 6), hairMat);
    goatee.rotation.x = Math.PI - 0.08;
    goatee.position.set(0, -0.005, 0.074);
    headGroup.add(goatee);
  }

  return headGroup;
}

function buildHumanLeg(
  trouserColor: string,
  bootColor: string,
  heightScale = 1
): THREE.Group {
  const legPivot = new THREE.Group();
  const trouserMat = clayMat(trouserColor, false, { roughness: 0.84 });
  const bootMat = clayMat(bootColor, false, { roughness: 0.62 });

  // Thigh
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.34 * heightScale, 9), trouserMat);
  thigh.position.y = -0.17 * heightScale;
  legPivot.add(thigh);

  // Shin / calf wrap
  const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.31 * heightScale, 9), trouserMat);
  calf.position.y = -0.495 * heightScale;
  legPivot.add(calf);

  // Boot / shoe (bottom at -0.71 * heightScale)
  const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.038, 0.065 * heightScale, 8), bootMat);
  bootShaft.position.y = -0.665 * heightScale;
  legPivot.add(bootShaft);

  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.048, 0.145), bootMat);
  foot.position.set(0, -0.695 * heightScale + 0.024, 0.028);
  legPivot.add(foot);

  return legPivot;
}

function buildArticulatedArm(
  sleeveColor: string,
  skinColor: string,
  upperLen = 0.23,
  foreLen = 0.21,
  sleeveWide = false
): {
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
} {
  const shoulderPivot = new THREE.Group();
  const sleeveMat = clayMat(sleeveColor, false, { roughness: 0.78 });
  const skinMat = clayMat(skinColor, false, { roughness: 0.68 });

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), sleeveMat);
  shoulderPivot.add(shoulderCap);

  const upperArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, sleeveWide ? 0.052 : 0.036, upperLen, 8),
    sleeveMat
  );
  upperArm.position.y = -upperLen / 2;
  shoulderPivot.add(upperArm);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.y = -upperLen;
  shoulderPivot.add(elbowPivot);

  const forearm = new THREE.Mesh(
    new THREE.CylinderGeometry(sleeveWide ? 0.052 : 0.035, sleeveWide ? 0.068 : 0.028, foreLen, 8),
    sleeveMat
  );
  forearm.position.y = -foreLen / 2;
  elbowPivot.add(forearm);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 7), skinMat);
  hand.scale.set(0.85, 1.15, 0.75);
  hand.position.y = -foreLen - 0.018;
  elbowPivot.add(hand);

  return { shoulderPivot, elbowPivot };
}

export function createVillagerMesh(tunicColor: string): {
  mesh: THREE.Group;
  bucketPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
} {
  const g = new THREE.Group();
  const skinColor = '#f2c9a5';
  const tunicMat = clayMat(tunicColor, false, { roughness: 0.8 });
  const sashMat = clayMat('#6b4428', false, { roughness: 0.85 });

  // Realistic human height (~1.44 units, hip pivot at y = 0.70)
  const leftLegPivot = buildHumanLeg('#4f4a44', '#3b2b20', 0.98);
  leftLegPivot.position.set(-0.072, 0.7, 0);
  g.add(leftLegPivot);

  const rightLegPivot = buildHumanLeg('#4f4a44', '#3b2b20', 0.98);
  rightLegPivot.position.set(0.072, 0.7, 0);
  g.add(rightLegPivot);

  // Pelvis / lower tunic skirt flap
  const hipSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.2, 10), tunicMat);
  hipSkirt.scale.set(1, 1, 0.74);
  hipSkirt.position.y = 0.69;
  g.add(hipSkirt);

  // Waist sash
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.12, 0.055, 10), sashMat);
  belt.scale.set(1, 1, 0.75);
  belt.position.y = 0.79;
  g.add(belt);

  // Torso (tapered chest & shoulders)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.112, 0.38, 10), tunicMat);
  torso.scale.set(1.06, 1, 0.72);
  torso.position.y = 0.99;
  g.add(torso);

  // Crossed Hanfu collar trim
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.14), clayMat('#f0e5d1'));
  collar.position.set(0, 1.13, 0.02);
  g.add(collar);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.08, 8), clayMat(skinColor));
  neck.position.y = 1.21;
  g.add(neck);

  // Realistic Head + traditional hair bun
  const head = buildRealisticHead(skinColor, '#261f1c');
  head.position.y = 1.23;
  g.add(head);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), clayMat('#261f1c'));
  bun.position.set(0, 1.44, -0.02);
  g.add(bun);
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 10), clayMat('#c94638'));
  headband.rotation.x = Math.PI / 2;
  headband.position.set(0, 1.41, -0.02);
  g.add(headband);

  // Articulated arms reaching forward to hold the wooden bucket
  [-0.17, 0.17].forEach((sx) => {
    const { shoulderPivot, elbowPivot } = buildArticulatedArm(tunicColor, skinColor, 0.22, 0.2, false);
    shoulderPivot.position.set(sx, 1.14, 0);
    shoulderPivot.rotation.x = -0.68;
    shoulderPivot.rotation.z = sx < 0 ? -0.14 : 0.14;
    elbowPivot.rotation.x = -0.78;
    g.add(shoulderPivot);
  });

  // Wooden water bucket held naturally in front of hands
  const bucketPivot = new THREE.Group();
  bucketPivot.position.set(0, 0.84, 0.27);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.23, 10), clayMat('#a46a3c'));
  bucketPivot.add(bucket);
  const hoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.135, 0.014, 6, 12),
    clayMat('#66615d', false, { metalness: 0.45, roughness: 0.45 })
  );
  hoop.rotation.x = Math.PI / 2;
  hoop.position.y = 0.045;
  bucketPivot.add(hoop);
  const waterDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.122, 0.122, 0.035, 10),
    clayMat('#52d2ea', false, { roughness: 0.18 })
  );
  waterDisc.position.y = 0.105;
  bucketPivot.add(waterDisc);

  g.add(bucketPivot);

  return { mesh: enableShadows(g), bucketPivot, leftLegPivot, rightLegPivot };
}

export function createGuanYuActor(): {
  group: THREE.Group;
  actor: THREE.Group;
  weaponArm: THREE.Group;
} {
  const g = new THREE.Group();
  const actor = new THREE.Group();
  const skinColor = '#c95c48';
  const greenRobe = '#24683e';
  const goldTrim = '#d9a93b';

  // Imposing martial height (~1.62 units)
  const leftLeg = buildHumanLeg('#1f452d', '#2b1e16', 1.1);
  leftLeg.position.set(-0.095, 0.78, 0);
  leftLeg.rotation.z = 0.06;
  actor.add(leftLeg);

  const rightLeg = buildHumanLeg('#1f452d', '#2b1e16', 1.1);
  rightLeg.position.set(0.095, 0.78, 0);
  rightLeg.rotation.z = -0.06;
  actor.add(rightLeg);

  // Flowing war robe skirt
  const warSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.21, 0.42, 12, 1, true),
    clayMat(greenRobe, false, { side: THREE.DoubleSide })
  );
  warSkirt.scale.set(1.05, 1, 0.8);
  warSkirt.position.y = 0.62;
  actor.add(warSkirt);

  // Armored chest & broad shoulders
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.135, 0.44, 12), clayMat(greenRobe));
  torso.scale.set(1.12, 1, 0.74);
  torso.position.y = 1.07;
  actor.add(torso);

  const breastplate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.184, 0.145, 0.26, 10),
    clayMat('#c79a3a', false, { metalness: 0.55, roughness: 0.32 })
  );
  breastplate.scale.set(1.05, 1, 0.76);
  breastplate.position.y = 1.12;
  actor.add(breastplate);

  // Belt & crimson sash
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.144, 0.075, 10), clayMat('#a62c22'));
  sash.scale.set(1.06, 1, 0.78);
  sash.position.y = 0.85;
  actor.add(sash);

  // Shoulder pauldrons
  [-0.21, 0.21].forEach((px) => {
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 9, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
      clayMat(goldTrim, false, { metalness: 0.5, roughness: 0.32 })
    );
    pauldron.position.set(px, 1.26, 0);
    pauldron.rotation.z = px < 0 ? 0.35 : -0.35;
    actor.add(pauldron);
  });

  // Neck & Noble Head with Guan Yu flowing long beard
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.09, 8), clayMat(skinColor));
  neck.position.y = 1.32;
  actor.add(neck);

  const head = buildRealisticHead(skinColor, '#1f1916', { eyeWhite: true, beardStyle: 'guanyu' });
  head.position.y = 1.35;
  actor.add(head);

  // Green General Headgear
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.088, 0.09, 10), clayMat('#1f5935'));
  cap.scale.set(0.9, 1, 1.02);
  cap.position.set(0, 1.54, -0.004);
  actor.add(cap);
  const capCrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.045, 0.02),
    clayMat(goldTrim, false, { metalness: 0.55, roughness: 0.3 })
  );
  capCrest.position.set(0, 1.54, 0.085);
  actor.add(capCrest);

  // Left supporting arm
  const leftArm = buildArticulatedArm(greenRobe, skinColor, 0.25, 0.23, false);
  leftArm.shoulderPivot.position.set(-0.21, 1.24, 0);
  leftArm.shoulderPivot.rotation.x = -0.55;
  leftArm.shoulderPivot.rotation.z = -0.2;
  leftArm.elbowPivot.rotation.x = -0.65;
  actor.add(leftArm.shoulderPivot);

  // Right weapon arm wielding the Green Dragon Crescent Blade
  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.21, 1.24, 0.02);

  const rightArm = buildArticulatedArm(greenRobe, skinColor, 0.25, 0.23, false);
  rightArm.shoulderPivot.rotation.x = -0.9;
  rightArm.elbowPivot.rotation.x = -0.4;
  weaponArm.add(rightArm.shoulderPivot);

  const halberdGroup = new THREE.Group();
  halberdGroup.position.set(0, -0.34, 0.3);
  halberdGroup.rotation.x = Math.PI / 2.3;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.48, 8), clayMat('#7c4b24'));
  pole.position.y = 0.22;
  halberdGroup.add(pole);

  const collarGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.032, 0.1, 8),
    clayMat(goldTrim, false, { metalness: 0.65, roughness: 0.25 })
  );
  collarGuard.position.y = 0.96;
  halberdGroup.add(collarGuard);

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.42, 0.14),
    clayMat('#9ae0c4', false, { metalness: 0.72, roughness: 0.2 })
  );
  blade.position.set(0, 1.18, 0.05);
  halberdGroup.add(blade);
  weaponArm.add(halberdGroup);

  actor.add(weaponArm);

  actor.position.set(-0.55, 0, 0);
  actor.rotation.y = Math.PI / 2;
  g.add(actor);

  // Tree stump & firewood logs
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.36, 9), clayMat('#8a5a32'));
  stump.position.set(0.22, 0.18, 0);
  g.add(stump);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 7), clayMat('#b8814d'));
  log.position.set(0.22, 0.5, 0);
  g.add(log);

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3 - r; c++) {
      const pileLog = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6), clayMat('#a86e3b'));
      pileLog.rotation.x = Math.PI / 2;
      pileLog.position.set(-0.2 + c * 0.17 + r * 0.08, 0.09 + r * 0.15, -0.62);
      g.add(pileLog);
    }
  }

  g.position.set(-3.0, 1.6, 0.4);
  return { group: enableShadows(g), actor, weaponArm };
}

export function createZhangFeiActor(maxAnisotropy: number): {
  group: THREE.Group;
  actor: THREE.Group;
} {
  const g = new THREE.Group();
  const actor = new THREE.Group();
  const skinColor = '#a37155';
  const armorDark = '#2d313a';
  const bronzeGold = '#c79438';

  // Burly muscular build (~1.58 units)
  const leftLeg = buildHumanLeg('#262930', '#241b15', 1.04);
  leftLeg.position.set(-0.105, 0.74, 0);
  leftLeg.rotation.z = 0.05;
  actor.add(leftLeg);

  const rightLeg = buildHumanLeg('#262930', '#241b15', 1.04);
  rightLeg.position.set(0.105, 0.74, 0);
  rightLeg.rotation.z = -0.05;
  actor.add(rightLeg);

  // Armored war tassets / skirt
  const tassets = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.21, 0.32, 10), clayMat(armorDark));
  tassets.scale.set(1.12, 1, 0.82);
  tassets.position.y = 0.65;
  actor.add(tassets);

  // Broad muscular armored torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.152, 0.44, 12), clayMat(armorDark));
  torso.scale.set(1.15, 1, 0.78);
  torso.position.y = 1.03;
  actor.add(torso);

  const chestArmor = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.24),
    clayMat(bronzeGold, false, { metalness: 0.55, roughness: 0.32 })
  );
  chestArmor.position.y = 1.08;
  actor.add(chestArmor);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.165, 0.07, 10), clayMat('#8c2e22'));
  belt.scale.set(1.14, 1, 0.8);
  belt.position.y = 0.82;
  actor.add(belt);

  // Neck & Head with bushy Zhang Fei beard
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.08, 8), clayMat(skinColor));
  neck.position.y = 1.28;
  actor.add(neck);

  const head = buildRealisticHead(skinColor, '#1d1917', { eyeWhite: true, beardStyle: 'zhangfei' });
  head.position.y = 1.3;
  actor.add(head);

  const topknot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), clayMat('#1d1917'));
  topknot.position.set(0, 1.52, -0.01);
  actor.add(topknot);
  const circlet = new THREE.Mesh(
    new THREE.TorusGeometry(0.084, 0.012, 6, 14),
    clayMat(bronzeGold, false, { metalness: 0.55, roughness: 0.3 })
  );
  circlet.rotation.x = Math.PI / 2;
  circlet.position.set(0, 1.45, -0.005);
  actor.add(circlet);

  // Muscular arms tending the wine vat
  const leftArm = buildArticulatedArm(armorDark, skinColor, 0.24, 0.22, false);
  leftArm.shoulderPivot.position.set(-0.24, 1.2, 0);
  leftArm.shoulderPivot.rotation.x = -0.35;
  leftArm.shoulderPivot.rotation.z = -0.22;
  leftArm.elbowPivot.rotation.x = -0.6;
  actor.add(leftArm.shoulderPivot);

  const rightArm = buildArticulatedArm(armorDark, skinColor, 0.24, 0.22, false);
  rightArm.shoulderPivot.position.set(0.24, 1.2, 0);
  rightArm.shoulderPivot.rotation.x = -0.85;
  rightArm.shoulderPivot.rotation.z = 0.12;
  rightArm.elbowPivot.rotation.x = -0.45;
  actor.add(rightArm.shoulderPivot);

  actor.position.set(-0.46, 0, 0);
  actor.rotation.y = Math.PI / 2;
  g.add(actor);

  // Giant Wine Vat
  const vat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), clayMat('#7c4628', false, { roughness: 0.48 }));
  vat.scale.set(1, 1.18, 1);
  vat.position.set(0.28, 0.46, 0);
  g.add(vat);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 10), clayMat('#5c3018'));
  rim.position.set(0.28, 0.94, 0);
  g.add(rim);

  const labelTex = createSignTexture('酒', '#d43a2e', '#fff4d4', '#f2bd48', maxAnisotropy);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.26),
    new THREE.MeshBasicMaterial({ map: labelTex })
  );
  label.position.set(0.28, 0.48, 0.425);
  g.add(label);

  g.position.set(1.0, 0, 4.95);
  return { group: enableShadows(g), actor };
}

export function createZhugeLiangActor(): {
  group: THREE.Group;
  fanPivot: THREE.Group;
} {
  const g = new THREE.Group();
  const skinColor = '#f0cfb2';
  const robeWhite = '#eef2f5';
  const trimBlue = '#3e6d96';

  // Cushion on terrace floor
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.08, 12), clayMat('#a6372b'));
  cushion.position.y = 0.04;
  g.add(cushion);

  // Seated cross-legged lower robe & folded knees (realistic seated adult height ~1.05)
  const seatedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.22, 12), clayMat(robeWhite));
  seatedBase.scale.set(1.15, 1, 0.92);
  seatedBase.position.y = 0.18;
  g.add(seatedBase);

  [-0.14, 0.14].forEach((kx) => {
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), clayMat(robeWhite));
    knee.scale.set(1.1, 0.75, 1.35);
    knee.position.set(kx, 0.14, 0.14);
    g.add(knee);
  });

  // Slender scholar torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.12, 0.4, 10), clayMat(robeWhite));
  torso.scale.set(1.08, 1, 0.74);
  torso.position.y = 0.46;
  g.add(torso);

  const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.13), clayMat(trimBlue));
  collarTrim.position.set(0, 0.56, 0.03);
  g.add(collarTrim);

  const waistRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.126, 0.055, 10), clayMat('#2b4a6f'));
  waistRibbon.scale.set(1.08, 1, 0.75);
  waistRibbon.position.y = 0.29;
  g.add(waistRibbon);

  // Neck & Scholarly Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 8), clayMat(skinColor));
  neck.position.y = 0.69;
  g.add(neck);

  const head = buildRealisticHead(skinColor, '#241f1d', { eyeWhite: true, beardStyle: 'goatee' });
  head.position.y = 0.71;
  g.add(head);

  // Iconic Lun-jin Scholar Crown Cap
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.15), clayMat('#243f61'));
  crown.position.set(0, 0.92, -0.005);
  g.add(crown);
  const jadeClasp = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.015), clayMat('#d7e6cf'));
  jadeClasp.position.set(0, 0.91, 0.072);
  g.add(jadeClasp);

  // Left wide-sleeve arm resting peacefully on knee
  const leftArm = buildArticulatedArm(robeWhite, skinColor, 0.23, 0.2, true);
  leftArm.shoulderPivot.position.set(-0.16, 0.62, 0);
  leftArm.shoulderPivot.rotation.x = -0.45;
  leftArm.shoulderPivot.rotation.z = -0.15;
  leftArm.elbowPivot.rotation.x = -0.85;
  g.add(leftArm.shoulderPivot);

  // Right wide-sleeve arm holding feather fan
  const fanPivot = new THREE.Group();
  fanPivot.position.set(0.16, 0.62, 0.02);

  const rightArm = buildArticulatedArm(robeWhite, skinColor, 0.23, 0.2, true);
  rightArm.shoulderPivot.rotation.x = -0.85;
  rightArm.elbowPivot.rotation.x = -0.55;
  fanPivot.add(rightArm.shoulderPivot);

  const fanGroup = new THREE.Group();
  fanGroup.position.set(0, -0.22, 0.34);
  fanGroup.rotation.x = 0.25;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6), clayMat('#8d582c'));
  handle.position.y = 0.1;
  fanGroup.add(handle);
  const feather = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 10),
    clayMat('#ffffff', false, { side: THREE.DoubleSide })
  );
  feather.scale.set(0.85, 1.25, 1);
  feather.position.y = 0.28;
  fanGroup.add(feather);
  fanPivot.add(fanGroup);

  g.add(fanPivot);

  g.position.set(5.5, 1.6, 0.38);
  return { group: enableShadows(g), fanPivot };
}
