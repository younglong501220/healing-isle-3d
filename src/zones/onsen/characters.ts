import * as THREE from 'three';
import { GuestType } from './types';

const std = (color: number, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });

function addEyes(group: THREE.Group, y: number, z: number, spread = 0.15, size = 0.042): void {
  const eyeMat = std(0x2b211b, 0.28);
  [-spread, spread].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 10), eyeMat);
    eye.position.set(ex, y, z);
    group.add(eye);
  });
}

function addBlush(group: THREE.Group, y: number, z: number, spread = 0.26): void {
  const blushMat = std(0xffaec4, 0.85);
  [-spread, spread].forEach((bx) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), blushMat);
    blush.scale.set(1.2, 0.7, 0.4);
    blush.position.set(bx, y, z);
    group.add(blush);
  });
}

function addTowel(group: THREE.Group, y: number, color = 0xffffff): void {
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.24), std(color, 0.9));
  towel.position.set(0, y, 0.02);
  towel.rotation.y = 0.25;
  towel.castShadow = true;
  group.add(towel);
  const fold = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.2), std(color, 0.9));
  fold.position.set(0.01, y + 0.05, 0.01);
  fold.rotation.y = 0.1;
  group.add(fold);
}

// Capybara: a long, calm barrel of brown fur with a yuzu balanced on its head
function createCapybara(): THREE.Group {
  const g = new THREE.Group();
  const fur = std(0xa9774a, 0.9);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 18), fur);
  body.scale.set(0.95, 0.82, 1.25);
  body.castShadow = true;
  g.add(body);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.3), fur);
  snout.position.set(0, 0.02, 0.52);
  g.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.06), std(0x5b3a22, 0.6));
  nose.position.set(0, 0.06, 0.68);
  g.add(nose);

  [-0.2, 0.2].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), std(0x7d5232, 0.9));
    ear.scale.set(1, 0.7, 0.6);
    ear.position.set(ex, 0.36, 0.18);
    g.add(ear);
  });
  addEyes(g, 0.2, 0.42, 0.17, 0.035);

  [[-0.26, 0.32], [0.26, 0.32], [-0.26, -0.32], [0.26, -0.32]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.2, 10), std(0x7d5232, 0.9));
    leg.position.set(lx, -0.42, lz);
    g.add(leg);
  });

  const yuzu = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), std(0xffc93a, 0.55));
  yuzu.position.set(0, 0.5, 0.08);
  yuzu.castShadow = true;
  g.add(yuzu);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), std(0x4f9a3a, 0.6));
  leaf.scale.set(1.4, 0.3, 0.7);
  leaf.position.set(0.06, 0.64, 0.08);
  g.add(leaf);
  return g;
}

// Snow monkey: grey-brown fur, pink face disc and a folded towel on the head
function createSnowMonkey(): THREE.Group {
  const g = new THREE.Group();
  const fur = std(0xb8aa98, 0.95);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 18), fur);
  body.scale.set(0.95, 1.0, 0.9);
  body.castShadow = true;
  g.add(body);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), std(0xf2a39a, 0.6));
  face.scale.set(1, 1.05, 0.45);
  face.position.set(0, 0.08, 0.4);
  g.add(face);
  addEyes(g, 0.14, 0.52, 0.09, 0.035);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), std(0x8a4b45, 0.5));
  nose.position.set(0, 0.04, 0.53);
  g.add(nose);

  [-0.46, 0.46].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), std(0xf2a39a, 0.6));
    ear.scale.set(0.6, 1, 0.6);
    ear.position.set(ex, 0.12, 0.08);
    g.add(ear);
  });
  [-0.44, 0.44].forEach((ax, i) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 4, 8), fur);
    arm.position.set(ax, -0.16, 0.22);
    arm.rotation.z = i === 0 ? 0.5 : -0.5;
    arm.rotation.x = -0.6;
    g.add(arm);
  });
  addTowel(g, 0.52, 0xbfe3f2);
  return g;
}

// Duckling: an egg-shaped yellow chick with a tiny wave-print towel
function createDuckling(): THREE.Group {
  const g = new THREE.Group();
  const yellow = std(0xffe066, 0.7);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 22, 18), yellow);
  body.scale.set(1.0, 1.12, 1.0);
  body.castShadow = true;
  g.add(body);

  const bill = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), std(0xff8a2a, 0.5));
  bill.scale.set(1.3, 0.45, 1.0);
  bill.position.set(0, 0.06, 0.48);
  g.add(bill);
  addEyes(g, 0.22, 0.42, 0.14, 0.04);
  addBlush(g, 0.1, 0.42, 0.24);

  [-0.47, 0.47].forEach((wx, i) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), yellow);
    wing.scale.set(0.35, 0.8, 1.0);
    wing.position.set(wx, -0.05, 0);
    wing.rotation.z = i === 0 ? 0.3 : -0.3;
    g.add(wing);
  });
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), yellow);
  tuft.position.set(0.02, 0.58, 0.05);
  tuft.rotation.z = -0.3;
  g.add(tuft);
  [-0.17, 0.17].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), std(0xff8a2a, 0.5));
    foot.scale.set(1.1, 0.35, 1.4);
    foot.position.set(fx, -0.52, 0.16);
    g.add(foot);
  });
  return g;
}

// River otter: a sleek brown body, cream muzzle, whiskers and a smooth pebble
function createOtter(): THREE.Group {
  const g = new THREE.Group();
  const fur = std(0x6e4b36, 0.8);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.32, 8, 18), fur);
  body.castShadow = true;
  g.add(body);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), std(0xf1dfc6, 0.8));
  muzzle.scale.set(1.25, 0.8, 0.7);
  muzzle.position.set(0, 0.12, 0.33);
  g.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std(0x2b211b, 0.3));
  nose.scale.set(1.3, 0.8, 0.8);
  nose.position.set(0, 0.18, 0.46);
  g.add(nose);
  addEyes(g, 0.3, 0.36, 0.13, 0.04);

  const whiskerMat = std(0xf8f2e8, 0.4);
  [-1, 1].forEach((side) => {
    [0.1, 0.15].forEach((wy) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4), whiskerMat);
      w.rotation.z = Math.PI / 2 + side * 0.15;
      w.position.set(side * 0.27, wy, 0.4);
      g.add(w);
    });
  });
  [-0.28, 0.28].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), fur);
    ear.position.set(ex, 0.5, 0.05);
    g.add(ear);
  });
  const pebble = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), std(0x9aa7b0, 0.4));
  pebble.scale.set(1.3, 0.8, 1);
  pebble.position.set(0, -0.12, 0.4);
  g.add(pebble);
  [-0.16, 0.16].forEach((px) => {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), fur);
    paw.position.set(px, -0.08, 0.4);
    g.add(paw);
  });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 10), fur);
  tail.position.set(0, -0.45, -0.38);
  tail.rotation.x = -Math.PI / 2.4;
  g.add(tail);
  return g;
}

export function createGuestMesh(type: GuestType): THREE.Group {
  switch (type) {
    case 'capybara':
      return createCapybara();
    case 'snowmonkey':
      return createSnowMonkey();
    case 'duckling':
      return createDuckling();
    case 'otter':
      return createOtter();
  }
}

export interface CaretakerRig {
  group: THREE.Group;
  broomPivot: THREE.Group;
  bucketPivot: THREE.Group;
}

export function createCaretakerMesh(): CaretakerRig {
  const g = new THREE.Group();

  // Fox innkeeper wearing a traditional navy happi coat
  const headMat = new THREE.MeshStandardMaterial({ color: 0xe8964a, roughness: 0.72 });
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x355070, roughness: 0.78 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0xe56b6f, roughness: 0.75 });
  const towelMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2b211b, roughness: 0.3 });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xffaec4, roughness: 0.85 });

  // Lower body / happi coat
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.62, 18), coatMat);
  coat.position.y = -0.14;
  coat.castShadow = true;
  g.add(coat);

  // Obi sash belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.50, 0.12, 18), beltMat);
  belt.position.y = -0.18;
  g.add(belt);

  // Round fox head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), headMat);
  head.scale.set(1.06, 0.94, 0.98);
  head.position.y = 0.24;
  head.castShadow = true;
  g.add(head);

  // Pointed fox ears with dark tips
  [-0.27, 0.27].forEach((ex, i) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 10), headMat);
    ear.position.set(ex, 0.66, 0);
    ear.rotation.z = i === 0 ? 0.25 : -0.25;
    g.add(ear);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x4a2e22, roughness: 0.8 }));
    tip.position.set(ex + (i === 0 ? -0.03 : 0.03), 0.79, 0);
    tip.rotation.z = i === 0 ? 0.25 : -0.25;
    g.add(tip);
  });

  // Cream muzzle and nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), new THREE.MeshStandardMaterial({ color: 0xfff4e2, roughness: 0.75 }));
  muzzle.scale.set(1.1, 0.75, 0.8);
  muzzle.position.set(0, 0.12, 0.34);
  g.add(muzzle);
  const foxNose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eyeMat);
  foxNose.position.set(0, 0.16, 0.5);
  g.add(foxNose);

  // White hachimaki headband
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.055, 8, 22), towelMat);
  headband.rotation.x = Math.PI / 2 + 0.1;
  headband.position.set(0, 0.42, 0.02);
  g.add(headband);

  // Headband front knot
  const hKnot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), towelMat);
  hKnot.position.set(0.18, 0.43, 0.39);
  g.add(hKnot);

  // Eyes & blush
  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), eyeMat);
    eye.position.set(ex, 0.26, 0.42);
    g.add(eye);
  });
  [-0.23, 0.23].forEach((bx) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), blushMat);
    blush.scale.set(1.2, 0.75, 0.4);
    blush.position.set(bx, 0.19, 0.39);
    g.add(blush);
  });

  // Feet
  [-0.19, 0.19].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), headMat);
    foot.scale.set(1.0, 0.65, 1.25);
    foot.position.set(fx, -0.47, 0.1);
    g.add(foot);
  });

  // Right Arm + Bamboo Broom (pivot at shoulder for sweeping animation)
  const broomPivot = new THREE.Group();
  broomPivot.position.set(0.48, 0.04, 0.08);
  const rArm = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), coatMat);
  rArm.scale.set(0.85, 1.15, 0.85);
  broomPivot.add(rArm);

  const stickMat = new THREE.MeshStandardMaterial({ color: 0xb98b4e, roughness: 0.8 });
  const bristleMat = new THREE.MeshStandardMaterial({ color: 0xd9b86c, roughness: 0.92 });
  const broomStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 1.15, 8), stickMat);
  broomStick.position.set(0.06, -0.1, 0.22);
  broomStick.rotation.x = 0.55;
  broomStick.castShadow = true;
  broomPivot.add(broomStick);

  const broomHead = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 10), bristleMat);
  broomHead.position.set(0.06, -0.58, 0.52);
  broomHead.rotation.x = 0.55;
  broomHead.castShadow = true;
  broomPivot.add(broomHead);
  g.add(broomPivot);

  // Left Arm + Wooden Water Bucket (pivot at shoulder for pouring animation)
  const bucketPivot = new THREE.Group();
  bucketPivot.position.set(-0.48, 0.04, 0.08);
  const lArm = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), coatMat);
  lArm.scale.set(0.85, 1.15, 0.85);
  bucketPivot.add(lArm);

  const bucketMat = new THREE.MeshStandardMaterial({ color: 0xd29b5c, roughness: 0.65 });
  const bucketWaterMat = new THREE.MeshStandardMaterial({
    color: 0x7ed4f0,
    roughness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.24, 12), bucketMat);
  bucket.position.set(-0.04, -0.26, 0.14);
  bucket.castShadow = true;
  bucketPivot.add(bucket);

  const bucketWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12),
    bucketWaterMat,
  );
  bucketWater.position.set(-0.04, -0.16, 0.14);
  bucketPivot.add(bucketWater);
  g.add(bucketPivot);

  return { group: g, broomPivot, bucketPivot };
}

