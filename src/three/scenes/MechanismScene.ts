import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { MechanismLayerId } from '../../data/prpData';
import { dayToProgress, type HealingPhaseId } from '../../model/efficacyModel';
import { buildCenteredTube } from '../anatomyGeometry';
import {
  createBoneTexture,
  createGlowSpriteTexture,
  createSupraspinatusTexture,
  createTornBedTexture,
} from '../proceduralTextures';
import { MicroTendonRepairScene } from './MicroTendonRepairScene';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function vec(t: readonly [number, number, number]): THREE.Vector3 {
  return new THREE.Vector3(t[0], t[1], t[2]);
}

interface PlateletNode {
  root: THREE.Group;
  body: THREE.Mesh;
  spikes: THREE.Mesh[];
  basePos: THREE.Vector3;
  phase: number;
}

interface FloatingParticle {
  seedX: number;
  seedY: number;
  seedZ: number;
  speed: number;
  phase: number;
}

export class MechanismScene {
  public readonly group = new THREE.Group();

  private macroGroup = new THREE.Group();
  private microScene = new MicroTendonRepairScene();
  private shoulderRoot = new THREE.Group();
  private anatomyGroup = new THREE.Group();

  private tearBedMesh: THREE.Mesh | null = null;
  private tearBedMat: THREE.MeshStandardMaterial;
  private healPatchMesh: THREE.Mesh | null = null;
  private healPatchMat: THREE.MeshStandardMaterial;
  private frayedWispsGroup = new THREE.Group();

  private plateletGroup = new THREE.Group();
  private gfGroup = new THREE.Group();
  private antiInflamGroup = new THREE.Group();
  private scaffoldGroup = new THREE.Group();
  private steroidGroup = new THREE.Group();

  private plateletNodes: PlateletNode[] = [];
  private gfInstanced: THREE.InstancedMesh[] = [];
  private gfSeeds: FloatingParticle[][] = [];
  private repairCells!: THREE.InstancedMesh;
  private repairCellSeeds: FloatingParticle[] = [];

  private badInflamInstanced!: THREE.InstancedMesh;
  private badInflamSeeds: FloatingParticle[] = [];
  private goodShieldInstanced!: THREE.InstancedMesh;
  private goodShieldSeeds: FloatingParticle[] = [];

  private vegfVessels: THREE.Mesh[] = [];
  private scaffoldStrands: THREE.Mesh[] = [];
  private cleftLight!: THREE.PointLight;
  private cleftGlowSprite!: THREE.Sprite;
  private steroidShell!: THREE.Mesh;

  private dummy = new THREE.Object3D();

  constructor() {
    this.tearBedMat = new THREE.MeshStandardMaterial({
      map: createTornBedTexture(),
      color: 0xffffff,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.35,
      roughness: 0.65,
      transparent: true,
      opacity: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.healPatchMat = new THREE.MeshStandardMaterial({
      map: createSupraspinatusTexture(),
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.08,
      roughness: 0.38,
      transparent: true,
      opacity: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    this.setupShoulderAndBioRoot();
    this.loadRealCtShoulderAndCuff();
    this.microScene.group.visible = false;
    this.group.add(this.microScene.group);
  }

  private loadRealCtShoulderAndCuff(): void {
    const boneMat = new THREE.MeshStandardMaterial({
      map: createBoneTexture(),
      color: 0xeae1cf,
      roughness: 0.52,
      metalness: 0.04,
    });
    const ghostClavMat = new THREE.MeshPhysicalMaterial({
      color: 0xeae1cf,
      transparent: true,
      opacity: 0.22,
      roughness: 0.45,
      depthWrite: false,
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      map: createSupraspinatusTexture(),
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.02,
    });

    const loader = new GLTFLoader();
    loader.load(
      './models/prp-anatomy.glb',
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const m = obj as THREE.Mesh;
          if (m.name === 'scapula_r' || m.name === 'humerus_r') {
            const clone = m.clone();
            clone.material = boneMat;
            clone.castShadow = true;
            clone.receiveShadow = true;
            this.anatomyGroup.add(clone);
          } else if (m.name === 'clavicle_r') {
            const clone = m.clone();
            clone.material = ghostClavMat;
            this.anatomyGroup.add(clone);
          } else if (m.name === 'supraspinatus_r_torn') {
            const clone = m.clone();
            clone.material = cuffMat;
            clone.castShadow = true;
            clone.receiveShadow = true;
            clone.userData.inspectId = 'target_lesion';
            clone.userData.cuffDoubleClickTarget = true;
            this.anatomyGroup.add(clone);
          } else if (m.name === 'supraspinatus_r_tear_bed') {
            const clone = m.clone();
            clone.material = this.tearBedMat;
            clone.userData.inspectId = 'target_lesion';
            clone.userData.cuffDoubleClickTarget = true;
            this.tearBedMesh = clone;
            this.anatomyGroup.add(clone);
          } else if (m.name === 'supraspinatus_r_heal_patch') {
            const clone = m.clone();
            clone.material = this.healPatchMat;
            clone.userData.inspectId = 'target_lesion';
            clone.userData.cuffDoubleClickTarget = true;
            this.healPatchMesh = clone;
            this.anatomyGroup.add(clone);
          }
        });
      },
      undefined,
      (err) => {
        console.error('Failed to load CT shoulder & supraspinatus:', err);
      }
    );
  }

  private setupShoulderAndBioRoot(): void {
    const lm = PRP_ANATOMY_LANDMARKS.shoulder;
    const scale = 15.0;
    this.shoulderRoot.scale.setScalar(scale);
    this.anatomyGroup.position.set(-lm.center[0], -lm.center[1], -lm.center[2]);
    this.shoulderRoot.add(this.anatomyGroup);
    this.macroGroup.add(this.shoulderRoot);
    this.group.add(this.macroGroup);

    const tearPos = vec(lm.tearCenter);
    const tearNorm = vec(lm.tearNormal).normalize();

    // Generous invisible double-click hit proxy over the bursal supraspinatus footprint
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 16, 12),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    hitProxy.position.copy(tearPos);
    hitProxy.userData.cuffDoubleClickTarget = true;
    this.anatomyGroup.add(hitProxy);

    // Anchor all PRP repair mechanisms right inside the real CT partial-thickness bursal tear crater
    // Local +Y = tearNormal (outward from bursal tendon surface); local +X = along tendon fiber axis
    const bioRoot = new THREE.Group();
    bioRoot.userData.cuffDoubleClickTarget = true;
    bioRoot.position.copy(tearPos);
    const bioScale = 0.0115; // maps local ~0.75 radius -> ~8.6 mm crater radius
    bioRoot.scale.setScalar(bioScale);

    const up = new THREE.Vector3(0, 1, 0);
    bioRoot.quaternion.setFromUnitVectors(up, tearNorm);
    this.anatomyGroup.add(bioRoot);

    this.cleftLight = new THREE.PointLight(0xef4444, 0.9, 3.0);
    this.cleftLight.position.set(0, 0.55, 0.25);
    bioRoot.add(this.cleftLight);

    this.cleftGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#fee2e2', '#ef4444'),
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.cleftGlowSprite.position.set(0, 0.05, 0);
    this.cleftGlowSprite.scale.set(1.6, 0.95, 1);
    bioRoot.add(this.cleftGlowSprite);

    this.buildFrayedMarginWisps(bioRoot);
    this.buildPlateletsLayer(bioRoot);
    this.buildGrowthFactorsAndVessels(bioRoot);
    this.buildAntiInflammatoryLayer(bioRoot);
    this.buildFibrinScaffold(bioRoot);
    this.buildSteroidComparisonVisual(bioRoot);
  }

  private buildFrayedMarginWisps(parent: THREE.Group): void {
    const wispMat = new THREE.MeshStandardMaterial({
      color: 0xf4eee6,
      roughness: 0.52,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rx = Math.cos(ang) * 0.68;
      const rz = Math.sin(ang) * 0.44;
      const built = buildCenteredTube(
        [
          new THREE.Vector3(rx, -0.1, rz),
          new THREE.Vector3(rx * 0.72, -0.02 + (i % 2) * 0.05, rz * 0.75),
          new THREE.Vector3(rx * 0.46, 0.02, rz * 0.52),
        ],
        8,
        0.022,
        6
      );
      const m = new THREE.Mesh(built.geometry, wispMat);
      m.position.copy(built.center);
      this.frayedWispsGroup.add(m);
    }
    parent.add(this.frayedWispsGroup);
  }

  private buildPlateletsLayer(parent: THREE.Group): void {
    this.plateletGroup.userData.inspectId = 'activated_platelet';
    const pltMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.48,
      roughness: 0.24,
    });
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
      roughness: 0.22,
    });

    const positions = [
      new THREE.Vector3(-0.36, 0.08, 0.16),
      new THREE.Vector3(0.06, 0.14, -0.14),
      new THREE.Vector3(0.35, 0.06, 0.2),
      new THREE.Vector3(-0.14, 0.02, -0.22),
      new THREE.Vector3(0.16, 0.08, 0.04),
      new THREE.Vector3(-0.02, 0.12, 0.24),
    ];

    positions.forEach((pos, idx) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), pltMat.clone());
      body.scale.set(1.2, 0.48, 1.2);
      body.userData.inspectId = 'activated_platelet';
      root.add(body);

      const spikes: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const angle = (s / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 8), spikeMat);
        spike.position.set(Math.cos(angle) * 0.1, (s % 2 === 0 ? 1 : -1) * 0.018, Math.sin(angle) * 0.1);
        spike.rotation.z = -Math.PI / 2;
        spike.rotation.y = -angle;
        spike.userData.inspectId = 'activated_platelet';
        root.add(spike);
        spikes.push(spike);
      }

      this.plateletGroup.add(root);
      this.plateletNodes.push({ root, body, spikes, basePos: pos.clone(), phase: idx * 0.9 });
    });

    parent.add(this.plateletGroup);
  }

  private buildGrowthFactorsAndVessels(parent: THREE.Group): void {
    this.gfGroup.userData.inspectId = 'growth_factors_cluster';

    const colors = [0xfbbf24, 0x38bdf8, 0xfb7185, 0xa78bfa];
    colors.forEach((hex, cIdx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      });
      const count = 16;
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 10, 10), mat, count);
      inst.userData.inspectId = 'growth_factors_cluster';
      const seeds: FloatingParticle[] = [];
      for (let i = 0; i < count; i++) {
        seeds.push({
          seedX: (((i * 37 + cIdx * 13) % 100) / 100 - 0.5) * 1.0,
          seedY: 0.02 + ((i * 53 + cIdx * 29) % 100) / 260,
          seedZ: (((i * 71 + cIdx * 17) % 100) / 100 - 0.5) * 0.65,
          speed: 0.65 + (i % 5) * 0.15,
          phase: i * 0.45 + cIdx,
        });
      }
      this.gfInstanced.push(inst);
      this.gfSeeds.push(seeds);
      this.gfGroup.add(inst);
    });

    const cellMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const cellCount = 10;
    this.repairCells = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.036, 0.095, 6, 10), cellMat, cellCount);
    this.repairCells.userData.inspectId = 'growth_factors_cluster';
    for (let i = 0; i < cellCount; i++) {
      this.repairCellSeeds.push({
        seedX: (i % 2 === 0 ? -1 : 1) * (0.55 + (i % 3) * 0.16),
        seedY: -0.06 + ((i * 19) % 10) * 0.02,
        seedZ: -0.28 + ((i * 23) % 10) * 0.06,
        speed: 0.5 + (i % 3) * 0.15,
        phase: i * 0.6,
      });
    }
    this.gfGroup.add(this.repairCells);

    // Neo-capillaries sprouting from deep intact tendon bed & bursa edge into the recessed crater
    const vesselMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.42,
      roughness: 0.34,
    });
    const curves = [
      [new THREE.Vector3(-0.6, -0.24, 0.2), new THREE.Vector3(-0.3, -0.1, 0.1), new THREE.Vector3(-0.08, -0.02, 0.04)],
      [new THREE.Vector3(0.6, -0.24, -0.18), new THREE.Vector3(0.3, -0.09, -0.1), new THREE.Vector3(0.06, -0.01, 0)],
      [new THREE.Vector3(0.04, -0.24, 0.35), new THREE.Vector3(0.02, -0.09, 0.18), new THREE.Vector3(0, -0.01, 0.05)],
    ];
    curves.forEach((pts) => {
      const built = buildCenteredTube(pts, 14, 0.024, 8);
      const mesh = new THREE.Mesh(built.geometry, vesselMat);
      mesh.position.copy(built.center);
      mesh.userData.inspectId = 'growth_factors_cluster';
      this.vegfVessels.push(mesh);
      this.gfGroup.add(mesh);
    });

    parent.add(this.gfGroup);
  }

  private buildAntiInflammatoryLayer(parent: THREE.Group): void {
    this.antiInflamGroup.userData.inspectId = 'anti_inflammatory_shield';

    const badMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    });
    const badCount = 16;
    this.badInflamInstanced = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.045, 0), badMat, badCount);
    for (let i = 0; i < badCount; i++) {
      this.badInflamSeeds.push({
        seedX: (((i * 29) % 100) / 100 - 0.5) * 0.95,
        seedY: 0.01 + ((i * 47) % 100) / 260,
        seedZ: (((i * 61) % 100) / 100 - 0.5) * 0.6,
        speed: 0.8 + (i % 5) * 0.2,
        phase: i * 0.7,
      });
    }
    parent.add(this.badInflamInstanced);

    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.62,
      roughness: 0.22,
    });
    const shieldCount = 16;
    this.goodShieldInstanced = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.042, 0), shieldMat, shieldCount);
    this.goodShieldInstanced.userData.inspectId = 'anti_inflammatory_shield';
    for (let i = 0; i < shieldCount; i++) {
      this.goodShieldSeeds.push({
        seedX: (((i * 41) % 100) / 100 - 0.5) * 0.92,
        seedY: 0.02 + ((i * 59) % 100) / 260,
        seedZ: (((i * 73) % 100) / 100 - 0.5) * 0.58,
        speed: 0.7 + (i % 4) * 0.18,
        phase: i * 0.8,
      });
    }
    this.antiInflamGroup.add(this.goodShieldInstanced);

    parent.add(this.antiInflamGroup);
  }

  private buildFibrinScaffold(parent: THREE.Group): void {
    this.scaffoldGroup.userData.inspectId = 'fibrin_scaffold';

    const fibrinMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.68,
      roughness: 0.28,
    });

    for (let i = 0; i < 10; i++) {
      const yA = -0.06 + (i % 2) * 0.1;
      const zA = -0.32 + Math.floor(i / 2) * 0.16;
      const yB = -0.05 + ((i + 1) % 2) * 0.1;
      const zB = -0.28 + ((Math.floor(i / 2) + 1) % 5) * 0.14;
      const built = buildCenteredTube(
        [
          new THREE.Vector3(-0.56, yA, zA),
          new THREE.Vector3(-0.18, (yA + yB) * 0.5 + 0.06 * Math.sin(i), (zA + zB) * 0.5),
          new THREE.Vector3(0.18, (yA + yB) * 0.5 - 0.05 * Math.cos(i), (zA + zB) * 0.5),
          new THREE.Vector3(0.56, yB, zB),
        ],
        14,
        0.015,
        6
      );
      const strand = new THREE.Mesh(built.geometry, fibrinMat);
      strand.position.copy(built.center);
      strand.userData.inspectId = 'fibrin_scaffold';
      this.scaffoldStrands.push(strand);
      this.scaffoldGroup.add(strand);
    }

    parent.add(this.scaffoldGroup);
  }

  private buildSteroidComparisonVisual(parent: THREE.Group): void {
    this.steroidShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 24, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.26,
        roughness: 0.18,
        depthWrite: false,
      })
    );
    this.steroidShell.scale.set(1.2, 0.68, 0.85);
    this.steroidShell.position.y = 0.04;
    this.steroidGroup.add(this.steroidShell);
    parent.add(this.steroidGroup);
  }

  public setViewMode(mode: 'macro' | 'micro'): void {
    this.macroGroup.visible = mode === 'macro';
    this.microScene.group.visible = mode === 'micro';
  }

  public update(
    day: number,
    phase: HealingPhaseId,
    layers: Record<MechanismLayerId, boolean>,
    compareMode: 'prp' | 'steroid',
    viewMode: 'macro' | 'micro',
    elapsed: number
  ): void {
    this.setViewMode(viewMode);
    if (viewMode === 'micro') {
      this.microScene.update(day, phase, layers, compareMode, elapsed);
      return;
    }

    const p = clamp01(dayToProgress(day));
    const isPrp = compareMode === 'prp';

    this.plateletGroup.visible = isPrp && layers.platelets;
    this.gfGroup.visible = isPrp && layers.growthFactors;
    this.antiInflamGroup.visible = isPrp && layers.antiInflammatory;
    this.scaffoldGroup.visible = isPrp && layers.scaffold;
    this.steroidGroup.visible = !isPrp;

    const act = smoothstep(0.05, 0.35, p);
    this.plateletNodes.forEach((node) => {
      node.root.position.set(
        node.basePos.x + Math.sin(elapsed * 1.1 + node.phase) * 0.035,
        node.basePos.y + Math.cos(elapsed * 1.3 + node.phase) * 0.03,
        node.basePos.z + Math.sin(elapsed * 0.9 + node.phase) * 0.03
      );
      node.root.rotation.y = elapsed * 0.45 + node.phase;
      node.body.scale.set(1.2 - act * 0.2, 0.48 + act * 0.32, 1.2 - act * 0.2);
      const bMat = node.body.material as THREE.MeshStandardMaterial;
      bMat.emissiveIntensity = 0.25 + act * 0.75;
      node.spikes.forEach((sp) => {
        sp.scale.setScalar(0.05 + act * 1.05);
      });
    });

    const gfSurge = smoothstep(0.15, 0.45, p);
    this.gfInstanced.forEach((inst, cIdx) => {
      const seeds = this.gfSeeds[cIdx];
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        const t = elapsed * s.speed + s.phase;
        this.dummy.position.set(
          s.seedX * (0.45 + gfSurge * 0.68) + Math.sin(t) * 0.06,
          s.seedY + Math.cos(t * 1.2) * 0.06,
          s.seedZ + Math.sin(t * 0.8) * 0.05
        );
        this.dummy.scale.setScalar(gfSurge > 0.04 ? 0.45 + gfSurge * 0.65 : 0.001);
        this.dummy.updateMatrix();
        inst.setMatrixAt(i, this.dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    });

    const cellRecruit = smoothstep(0.28, 0.85, p);
    for (let i = 0; i < this.repairCellSeeds.length; i++) {
      const s = this.repairCellSeeds[i];
      const targetX = s.seedX * (1 - cellRecruit * 0.7);
      this.dummy.position.set(targetX, s.seedY + Math.sin(elapsed + s.phase) * 0.02, s.seedZ);
      this.dummy.rotation.set(0, 0, Math.PI / 2);
      this.dummy.scale.setScalar(isPrp ? 0.8 + cellRecruit * 0.3 : 0.001);
      this.dummy.updateMatrix();
      this.repairCells.setMatrixAt(i, this.dummy.matrix);
    }
    this.repairCells.instanceMatrix.needsUpdate = true;

    const vesselGrowth = smoothstep(0.32, 0.92, p);
    this.vegfVessels.forEach((v) => {
      v.scale.setScalar(vesselGrowth);
      v.visible = vesselGrowth > 0.03;
    });

    let inflamSuppression = 0;
    if (isPrp) {
      inflamSuppression = layers.antiInflammatory ? smoothstep(0.2, 0.82, p) : 0.12;
    } else {
      const earlyMute = smoothstep(0.05, 0.22, p);
      const rebound = smoothstep(0.58, 0.92, p);
      inflamSuppression = earlyMute * (1 - rebound * 0.85);
    }

    for (let i = 0; i < this.badInflamSeeds.length; i++) {
      const s = this.badInflamSeeds[i];
      const remain = 1 - inflamSuppression * 0.88;
      this.dummy.position.set(
        s.seedX + Math.sin(elapsed * s.speed + s.phase) * 0.05,
        s.seedY + Math.cos(elapsed * s.speed + s.phase) * 0.04,
        s.seedZ
      );
      this.dummy.rotation.set(elapsed + s.phase, elapsed * 0.8, 0);
      this.dummy.scale.setScalar(Math.max(0.001, remain * (0.85 + 0.22 * Math.sin(elapsed * 4 + s.phase))));
      this.dummy.updateMatrix();
      this.badInflamInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.badInflamInstanced.instanceMatrix.needsUpdate = true;

    const shieldAppear = smoothstep(0.18, 0.55, p);
    for (let i = 0; i < this.goodShieldSeeds.length; i++) {
      const s = this.goodShieldSeeds[i];
      this.dummy.position.set(
        s.seedX * (1.1 - shieldAppear * 0.35) + Math.cos(elapsed + s.phase) * 0.04,
        s.seedY + Math.sin(elapsed * 1.2 + s.phase) * 0.04,
        s.seedZ
      );
      this.dummy.rotation.set(elapsed * 0.6, s.phase, 0);
      this.dummy.scale.setScalar(shieldAppear > 0.04 ? shieldAppear : 0.001);
      this.dummy.updateMatrix();
      this.goodShieldInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.goodShieldInstanced.instanceMatrix.needsUpdate = true;

    const badColor = new THREE.Color(0xef4444);
    const calmColor = new THREE.Color(isPrp ? 0x10b981 : 0x94a3b8);
    this.cleftLight.color.lerpColors(badColor, calmColor, inflamSuppression);
    this.cleftLight.intensity = 1.0 - inflamSuppression * 0.4;
    const spMat = this.cleftGlowSprite.material as THREE.SpriteMaterial;
    spMat.color.lerpColors(new THREE.Color(0xff7777), calmColor, inflamSuppression);
    spMat.opacity = 0.38 - inflamSuppression * 0.2;

    const scaffoldBuild = smoothstep(0.22, 0.65, p);
    this.scaffoldStrands.forEach((strand, idx) => {
      const appear = clamp01(scaffoldBuild * 1.4 - (idx / this.scaffoldStrands.length) * 0.4);
      strand.scale.set(appear, 1, 1);
      strand.visible = appear > 0.02;
    });

    // Conformal healing patch fills recessed crater smoothly in PRP mode; remains recessed in Steroid mode!
    const healAmount = isPrp ? smoothstep(0.45, 0.96, p) : 0;
    this.healPatchMat.opacity = healAmount;
    if (this.healPatchMesh) {
      this.healPatchMesh.visible = healAmount > 0.02;
    }

    this.tearBedMat.opacity = 0.96 - healAmount * 0.85;
    this.tearBedMat.emissiveIntensity = 0.35 * (1 - inflamSuppression * 0.75);
    if (this.tearBedMesh) {
      this.tearBedMesh.visible = this.tearBedMat.opacity > 0.03;
    }

    const wispVis = 1 - healAmount * 0.95;
    this.frayedWispsGroup.visible = wispVis > 0.04;
    this.frayedWispsGroup.scale.set(1, wispVis, 1);

    if (!isPrp) {
      const shellMat = this.steroidShell.material as THREE.MeshPhysicalMaterial;
      shellMat.opacity = 0.1 + inflamSuppression * 0.24;
      this.steroidShell.scale.setScalar(0.86 + Math.sin(elapsed * 1.8) * 0.03);
    }
  }
}
