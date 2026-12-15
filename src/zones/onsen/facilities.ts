import * as THREE from 'three';
import { LanternInstance } from './types';

function createSingleMassageChair(x: number, z: number, rotY: number): THREE.Group {
  const c = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xa86e42, roughness: 0.68 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xffe3ec, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xffb0c8, roughness: 0.7 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.92), frameMat);
  base.position.y = 0.14;
  base.castShadow = true;
  c.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.78), cushionMat);
  seat.position.set(0, 0.35, 0.05);
  c.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.85, 0.2), cushionMat);
  back.position.set(0, 0.75, -0.32);
  back.rotation.x = -0.22;
  back.castShadow = true;
  c.add(back);

  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), accentMat);
  pillow.scale.set(1.2, 0.75, 0.7);
  pillow.position.set(0, 0.95, -0.22);
  c.add(pillow);

  [-0.44, 0.44].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.78), frameMat);
    arm.position.set(ax, 0.48, 0);
    arm.castShadow = true;
    c.add(arm);
  });

  const stool = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.42), cushionMat);
  stool.position.set(0, 0.14, 0.78);
  stool.castShadow = true;
  c.add(stool);

  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  return c;
}

export class FacilityManager {
  public yuzuStandGroup: THREE.Group | null = null;
  public teaStallGroup: THREE.Group | null = null;
  public massageChairGroup: THREE.Group | null = null;

  constructor(
    private scene: THREE.Scene,
    private hinokiMat: THREE.MeshStandardMaterial,
    private fencePostMat: THREE.MeshStandardMaterial,
    private lanterns: LanternInstance[],
    private triggerBounceIn: (obj: THREE.Object3D, targetScale?: number) => void,
    private spawnYuzu: (isPermanent: boolean) => void,
  ) {}

  public buildOrUpgradeYuzuBath(level: number): void {
    if (!this.yuzuStandGroup) {
      const group = new THREE.Group();
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.38, 0.42, 14), this.hinokiMat);
      tub.position.set(0, 0.21, 0);
      tub.castShadow = true;
      group.add(tub);

      for (let i = 0; i < 4; i++) {
        const yz = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xffd93d, roughness: 0.4 }),
        );
        yz.position.set(
          ((i % 2) - 0.5) * 0.24,
          0.43 + (i > 1 ? 0.12 : 0),
          (Math.floor(i / 2) - 0.5) * 0.22,
        );
        group.add(yz);
      }

      const signPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8),
        this.fencePostMat,
      );
      signPost.position.set(0.55, 0.45, 0);
      group.add(signPost);

      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.36, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xfff3b0, roughness: 0.7 }),
      );
      signBoard.position.set(0.55, 0.85, 0);
      signBoard.castShadow = true;
      group.add(signBoard);

      group.position.set(2.95, 0, 1.9);
      this.scene.add(group);
      this.yuzuStandGroup = group;
    }

    this.triggerBounceIn(this.yuzuStandGroup, 1 + (level - 1) * 0.08);
    for (let i = 0; i < 3; i++) {
      this.spawnYuzu(true);
    }
  }

  public buildOrUpgradeTeaStall(level: number): void {
    if (!this.teaStallGroup) {
      const group = new THREE.Group();
      const woodDark = new THREE.MeshStandardMaterial({ color: 0x7a4b2b, roughness: 0.8 });
      const woodLight = new THREE.MeshStandardMaterial({ color: 0xd7a46a, roughness: 0.75 });

      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.82, 0.95), woodDark);
      counter.position.set(0, 0.41, 0);
      counter.castShadow = true;
      counter.receiveShadow = true;
      group.add(counter);

      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.1, 1.08), woodLight);
      counterTop.position.set(0, 0.86, 0);
      counterTop.castShadow = true;
      group.add(counterTop);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), woodDark);
      pole.position.set(-0.55, 1.25, -0.15);
      pole.castShadow = true;
      group.add(pole);

      const umbrella = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 0.55, 12),
        new THREE.MeshStandardMaterial({ color: 0x6bbf59, roughness: 0.7 }),
      );
      umbrella.position.set(-0.55, 2.55, -0.15);
      umbrella.castShadow = true;
      group.add(umbrella);

      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.22, 0.05, 14),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
      );
      plate.position.set(0.35, 0.93, 0.1);
      group.add(plate);

      const dangoColors = [0xffa6c9, 0xfffdf7, 0x8cd17d];
      for (let dIdx = 0; dIdx < 3; dIdx++) {
        const dango = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 10, 10),
          new THREE.MeshStandardMaterial({ color: dangoColors[dIdx], roughness: 0.5 }),
        );
        dango.position.set(0.22 + dIdx * 0.13, 0.99, 0.1);
        group.add(dango);
      }

      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.09, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0x3e5c3a, roughness: 0.6 }),
      );
      bowl.position.set(-0.35, 0.96, 0.15);
      group.add(bowl);

      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.45), woodLight);
      bench.position.set(0, 0.175, 1.05);
      bench.castShadow = true;
      group.add(bench);

      const tLanternMat = new THREE.MeshStandardMaterial({
        color: 0xfff0c9,
        emissive: 0xff9e2c,
        emissiveIntensity: 0,
      });
      const tLantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), tLanternMat);
      tLantern.scale.set(0.9, 1.25, 0.9);
      tLantern.position.set(0.85, 1.55, 0.45);
      const tPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), woodDark);
      tPost.position.set(0.85, 1.25, 0.45);
      group.add(tPost);
      group.add(tLantern);

      const teaLight = new THREE.PointLight(0xffa040, 0, 6.5, 1.6);
      teaLight.position.set(0.85, 1.55, 0.55);
      group.add(teaLight);

      this.lanterns.push({
        light: teaLight,
        coreMat: tLanternMat,
        phase: 2.3,
      });

      group.position.set(-5.3, 0, 2.2);
      group.rotation.y = 0.45;
      this.scene.add(group);
      this.teaStallGroup = group;
    } else if (level === 2) {
      const redDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xe86f68 }),
      );
      redDot.position.set(-0.55, 2.86, -0.15);
      this.teaStallGroup.add(redDot);
    } else if (level === 3) {
      const keg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.26, 0.52, 12),
        new THREE.MeshStandardMaterial({ color: 0xd29b5c }),
      );
      keg.position.set(-1.3, 0.26, 0);
      keg.castShadow = true;
      this.teaStallGroup.add(keg);
    }

    this.triggerBounceIn(this.teaStallGroup, 1);
  }

  public buildOrUpgradeMassageChair(level: number): void {
    if (!this.massageChairGroup) {
      const group = new THREE.Group();
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.12, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xd29b5c, roughness: 0.78 }),
      );
      deck.position.y = 0.06;
      deck.receiveShadow = true;
      group.add(deck);

      const chair1 = createSingleMassageChair(-0.7, -0.1, 0.15);
      chair1.position.y = 0.12;
      group.add(chair1);

      group.position.set(-5.0, 0, -3.2);
      group.rotation.y = 0.35;
      this.scene.add(group);
      this.massageChairGroup = group;
    } else if (level === 2) {
      const chair2 = createSingleMassageChair(0.75, -0.1, -0.15);
      chair2.position.y = 0.12;
      this.massageChairGroup.add(chair2);
    } else if (level === 3) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.16, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
      );
      pot.position.set(0, 0.26, -0.78);
      this.massageChairGroup.add(pot);
      const plant = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x76c86f }),
      );
      plant.position.set(0, 0.5, -0.78);
      this.massageChairGroup.add(plant);
    }

    this.triggerBounceIn(this.massageChairGroup, 1);
  }
}
