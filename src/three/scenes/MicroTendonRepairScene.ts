import * as THREE from 'three';
import type { MechanismLayerId } from '../../data/prpData';
import type { HealingPhaseId } from '../../model/efficacyModel';
import { buildCenteredTube } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createTornBedTexture,
} from '../proceduralTextures';

interface FloatingSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
}

interface MicroPlatelet {
  root: THREE.Group;
  body: THREE.Mesh;
  spikes: THREE.Mesh[];
  basePos: THREE.Vector3;
  phase: number;
}

interface TenocyteNode {
  root: THREE.Group;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  phase: number;
  tilt: number;
}

interface RepairFiberNode {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  delay: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Natural humeral-head arch height along the supraspinatus tendon axis X in [-2.65, +2.65].
 */
function tendonArchY(x: number): number {
  return 0.14 - 0.052 * x * x;
}

/**
 * Microscopic 3D supraspinatus tendon collagen bundle ultrastructure shown when
 * the user double-clicks the rotator cuff in Module 2.
 * Displays undulating crimp-patterned collagen fascicles, staggered partial-thickness
 * torn stumps, platelets, tenocyte migration, neo-capillaries, fibrin bridge, and
 * progressive Type I collagen remodeling synced with D0..D365.
 */
export class MicroTendonRepairScene {
  public readonly group = new THREE.Group();

  private bundleGroup = new THREE.Group();
  private tornBedMesh!: THREE.Mesh;
  private tornBedMat!: THREE.MeshStandardMaterial;
  private frayWisps: THREE.Mesh[] = [];
  private frayMat!: THREE.MeshStandardMaterial;

  private plateletGroup = new THREE.Group();
  private platelets: MicroPlatelet[] = [];

  private gfGroup = new THREE.Group();
  private gfInstanced: THREE.InstancedMesh[] = [];
  private gfSeeds: FloatingSeed[][] = [];
  private tenocytes: TenocyteNode[] = [];
  private capillaries: THREE.Mesh[] = [];
  private capillaryMat!: THREE.MeshStandardMaterial;

  private antiInflamGroup = new THREE.Group();
  private badInflamInstanced!: THREE.InstancedMesh;
  private badInflamSeeds: FloatingSeed[] = [];
  private goodShieldInstanced!: THREE.InstancedMesh;
  private goodShieldSeeds: FloatingSeed[] = [];

  private scaffoldGroup = new THREE.Group();
  private fibrinStrands: THREE.Mesh[] = [];
  private fibrinMat!: THREE.MeshPhysicalMaterial;

  private type3Group = new THREE.Group();
  private type3Mat!: THREE.MeshStandardMaterial;
  private type3Strands: THREE.Mesh[] = [];

  private type1Group = new THREE.Group();
  private type1Fibers: RepairFiberNode[] = [];

  private steroidGroup = new THREE.Group();
  private steroidHaze!: THREE.Mesh;

  private cleftLight!: THREE.PointLight;
  private cleftGlowSprite!: THREE.Sprite;
  private dummy = new THREE.Object3D();

  private tendonTex: THREE.CanvasTexture;
  private remodeledTex: THREE.CanvasTexture;
  private tornBedTex: THREE.CanvasTexture;
  private boneTex: THREE.CanvasTexture;

  constructor() {
    this.tendonTex = createFibrousTexture('#ebe3d7', '#ffffff', 58, 0.05);
    this.tendonTex.repeat.set(3, 1);
    this.remodeledTex = createFibrousTexture('#f6f1ea', '#ffffff', 64, 0.03);
    this.remodeledTex.repeat.set(3, 1);
    this.tornBedTex = createTornBedTexture();
    this.boneTex = createBoneTexture();

    this.group.add(this.bundleGroup);
    this.buildEnthesisAndSheath();
    this.buildCollagenFasciclesAndPartialTear();
    this.buildRecessedTearBedAndFrays();
    this.buildPlateletsLayer();
    this.buildGrowthFactorAndTenocyteLayer();
    this.buildAntiInflammatoryLayer();
    this.buildFibrinScaffoldLayer();
    this.buildCollagenMaturationLayers();
    this.buildSteroidLayer();
  }

  private buildEnthesisAndSheath(): void {
    // Subtle greater-tuberosity cortical footprint anchor beneath the right distal tendon insertion
    const boneMat = new THREE.MeshStandardMaterial({
      map: this.boneTex,
      color: 0xeadfce,
      roughness: 0.62,
      metalness: 0.02,
    });
    const footprintGeom = new THREE.CylinderGeometry(0.65, 0.85, 0.55, 22, 6);
    footprintGeom.scale(1.15, 0.72, 1.45);
    const footprint = new THREE.Mesh(footprintGeom, boneMat);
    footprint.position.set(2.38, tendonArchY(2.38) - 0.36, 0);
    footprint.rotation.z = 0.24;
    footprint.receiveShadow = true;
    this.bundleGroup.add(footprint);

    // Subtle translucent paratenon / endotenon outer envelope framing the tendon bundle
    const sheathMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.12,
      roughness: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sheathPts = [
      new THREE.Vector3(-2.65, tendonArchY(-2.65) - 0.04, 0),
      new THREE.Vector3(-1.2, tendonArchY(-1.2) - 0.04, 0),
      new THREE.Vector3(0, tendonArchY(0) - 0.04, 0),
      new THREE.Vector3(1.2, tendonArchY(1.2) - 0.04, 0),
      new THREE.Vector3(2.65, tendonArchY(2.65) - 0.04, 0),
    ];
    const sheathBuilt = buildCenteredTube(sheathPts, 28, 0.78, 20);
    sheathBuilt.geometry.scale(1, 0.52, 1.25);
    const sheath = new THREE.Mesh(sheathBuilt.geometry, sheathMat);
    sheath.position.copy(sheathBuilt.center);
    this.bundleGroup.add(sheath);
  }

  private makeFascicleCurvePoints(
    x0: number,
    x1: number,
    yOff: number,
    zOff: number,
    crimpPhase: number,
    crimpAmp = 0.032,
    endLiftY = 0,
    endCurlZ = 0
  ): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [];
    const span = Math.abs(x1 - x0);
    const steps = Math.max(8, Math.round(span * 5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = THREE.MathUtils.lerp(x0, x1, t);
      const crimp = Math.sin(x * 4.5 + crimpPhase) * crimpAmp;
      const zDrift = Math.cos(x * 2.1 + crimpPhase * 0.7) * 0.018;
      // Only flare near the torn stump end when endLiftY/endCurlZ are supplied
      const tipFactor = Math.pow(Math.max(0, (t - 0.72) / 0.28), 2);
      const y = tendonArchY(x) + yOff + crimp + tipFactor * endLiftY;
      const z = zOff + zDrift + tipFactor * endCurlZ;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return pts;
  }

  private buildCollagenFasciclesAndPartialTear(): void {
    const deepMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      bumpMap: this.tendonTex,
      bumpScale: 0.016,
      color: 0xe9dfd2,
      roughness: 0.44,
      metalness: 0.03,
    });
    const flankMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      bumpMap: this.tendonTex,
      bumpScale: 0.016,
      color: 0xf4eee6,
      roughness: 0.36,
      metalness: 0.04,
    });

    const addTube = (pts: THREE.Vector3[], radius: number, mat: THREE.MeshStandardMaterial) => {
      const { geometry, center } = buildCenteredTube(pts, Math.max(12, Math.round(pts.length * 1.6)), radius, 9);
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.copy(center);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.bundleGroup.add(mesh);
      return mesh;
    };

    // 1) Deep intact articular-side collagen layer (~11 continuous undulating fascicles)
    for (let i = 0; i < 11; i++) {
      const u = i / 10 - 0.5;
      const z = u * 1.54;
      const y = -0.19 - Math.abs(u) * 0.06 + (i % 2) * 0.028;
      const pts = this.makeFascicleCurvePoints(-2.65, 2.65, y, z, i * 0.72, 0.028);
      addTube(pts, 0.056 + (i % 3) * 0.005, deepMat);
    }

    // 2) Mid-depth intact sub-layer (~9 continuous fascicles beneath the partial defect)
    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5;
      const z = u * 1.42;
      const y = -0.055 + (i % 2) * 0.024 - (Math.abs(z) < 0.42 ? 0.035 : 0);
      const pts = this.makeFascicleCurvePoints(-2.65, 2.65, y, z, i * 0.95 + 0.4, 0.031);
      addTube(pts, 0.051 + (i % 2) * 0.006, deepMat);
    }

    // 3) Superficial anterior & posterior intact flanking fascicles (bordering the bursal cleft)
    const flankZs = [-0.74, -0.62, -0.50, 0.50, 0.62, 0.74];
    flankZs.forEach((z, idx) => {
      const y = 0.095 - (Math.abs(z) - 0.5) * 0.14;
      const pts = this.makeFascicleCurvePoints(-2.65, 2.65, y, z, idx * 1.1, 0.032);
      addTube(pts, 0.05 + (idx % 2) * 0.005, flankMat);
    });

    // 4) Superficial-central TORN partial-thickness fascicles (staggered retracted stumps!)
    //    Left stumps extend from x = -2.65 to varied cleft rim [-0.90 .. -0.44];
    //    Right stumps extend from x = +2.65 to varied cleft rim [+0.42 .. +0.92].
    const tornSpecs = [
      { z: -0.37, y: 0.14, leftEnd: -0.56, rightEnd: 0.62, r: 0.048, curlZ: -0.05 },
      { z: -0.26, y: 0.19, leftEnd: -0.78, rightEnd: 0.50, r: 0.052, curlZ: -0.03 },
      { z: -0.15, y: 0.22, leftEnd: -0.64, rightEnd: 0.84, r: 0.046, curlZ: 0.02 },
      { z: -0.04, y: 0.24, leftEnd: -0.88, rightEnd: 0.72, r: 0.054, curlZ: -0.02 },
      { z: 0.07, y: 0.23, leftEnd: -0.50, rightEnd: 0.88, r: 0.049, curlZ: 0.03 },
      { z: 0.18, y: 0.21, leftEnd: -0.82, rightEnd: 0.58, r: 0.051, curlZ: 0.04 },
      { z: 0.29, y: 0.17, leftEnd: -0.68, rightEnd: 0.78, r: 0.047, curlZ: 0.05 },
      { z: 0.39, y: 0.12, leftEnd: -0.45, rightEnd: 0.46, r: 0.044, curlZ: 0.06 },
      // Sub-superficial partial-layer staggered split
      { z: -0.18, y: 0.08, leftEnd: -0.48, rightEnd: 0.54, r: 0.043, curlZ: -0.02 },
      { z: 0.12, y: 0.08, leftEnd: -0.58, rightEnd: 0.44, r: 0.043, curlZ: 0.02 },
    ];

    tornSpecs.forEach((spec, idx) => {
      const leftPts = this.makeFascicleCurvePoints(
        -2.65,
        spec.leftEnd,
        spec.y,
        spec.z,
        idx * 0.85,
        0.03,
        0.042 + (idx % 2) * 0.018,
        spec.curlZ
      );
      addTube(leftPts, spec.r, flankMat);

      const rightPts = this.makeFascicleCurvePoints(
        2.65,
        spec.rightEnd,
        spec.y,
        spec.z,
        idx * 0.85 + 2.1,
        0.03,
        0.04 + ((idx + 1) % 2) * 0.018,
        spec.curlZ * 0.9
      );
      addTube(rightPts, spec.r, flankMat);
    });
  }

  private buildRecessedTearBedAndFrays(): void {
    // Inflamed dark-crimson interstitial cleft floor visible between staggered torn stumps
    const bedGeom = new THREE.SphereGeometry(0.88, 30, 22);
    bedGeom.scale(1.06, 0.16, 0.54);
    this.tornBedMat = new THREE.MeshStandardMaterial({
      color: 0xa6262c,
      map: this.tornBedTex,
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0.96,
      emissive: 0x450a0f,
      emissiveIntensity: 0.32,
    });
    this.tornBedMesh = new THREE.Mesh(bedGeom, this.tornBedMat);
    this.tornBedMesh.position.set(0.0, tendonArchY(0) + 0.03, 0.0);
    this.tornBedMesh.userData.inspectId = 'target_lesion';
    this.bundleGroup.add(this.tornBedMesh);

    this.cleftLight = new THREE.PointLight(0xef4444, 1.15, 5.5);
    this.cleftLight.position.set(0, 0.95, 0.45);
    this.bundleGroup.add(this.cleftLight);

    this.cleftGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#fee2e2', '#ef4444'),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.cleftGlowSprite.position.set(0, tendonArchY(0) + 0.18, 0.05);
    this.cleftGlowSprite.scale.set(2.15, 0.95, 1);
    this.bundleGroup.add(this.cleftGlowSprite);

    // Delicate curling frayed micro-fibrils along staggered stump tips
    this.frayMat = new THREE.MeshStandardMaterial({
      color: 0xeadcd4,
      roughness: 0.52,
      transparent: true,
      opacity: 0.92,
    });

    const frayedAnchors = [
      { x: -0.56, y: 0.18, z: -0.37, dir: 1 },
      { x: -0.78, y: 0.22, z: -0.26, dir: 1 },
      { x: -0.64, y: 0.25, z: -0.15, dir: 1 },
      { x: -0.88, y: 0.27, z: -0.04, dir: 1 },
      { x: -0.50, y: 0.26, z: 0.07, dir: 1 },
      { x: -0.82, y: 0.24, z: 0.18, dir: 1 },
      { x: -0.68, y: 0.20, z: 0.29, dir: 1 },
      { x: 0.62, y: 0.18, z: -0.37, dir: -1 },
      { x: 0.50, y: 0.22, z: -0.26, dir: -1 },
      { x: 0.84, y: 0.25, z: -0.15, dir: -1 },
      { x: 0.72, y: 0.27, z: -0.04, dir: -1 },
      { x: 0.88, y: 0.26, z: 0.07, dir: -1 },
      { x: 0.58, y: 0.24, z: 0.18, dir: -1 },
      { x: 0.78, y: 0.20, z: 0.29, dir: -1 },
    ];

    frayedAnchors.forEach((f, idx) => {
      const baseY = tendonArchY(f.x) + f.y;
      const pts = [
        new THREE.Vector3(f.x, baseY, f.z),
        new THREE.Vector3(f.x + f.dir * 0.11, baseY + 0.045 + (idx % 2) * 0.025, f.z + (idx % 3 - 1) * 0.04),
        new THREE.Vector3(f.x + f.dir * 0.22, baseY + 0.015, f.z + (idx % 2 === 0 ? 0.06 : -0.06)),
      ];
      const { geometry, center } = buildCenteredTube(pts, 10, 0.014, 6);
      const mesh = new THREE.Mesh(geometry, this.frayMat);
      mesh.position.copy(center);
      mesh.userData.inspectId = 'target_lesion';
      this.bundleGroup.add(mesh);
      this.frayWisps.push(mesh);
    });
  }

  private buildPlateletsLayer(): void {
    this.plateletGroup.userData.inspectId = 'activated_platelet';
    const pltMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.52,
      roughness: 0.24,
    });
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.22,
    });

    const anchors = [
      new THREE.Vector3(-0.62, 0.30, -0.22),
      new THREE.Vector3(-0.46, 0.26, 0.08),
      new THREE.Vector3(-0.74, 0.29, 0.12),
      new THREE.Vector3(-0.28, 0.20, -0.14),
      new THREE.Vector3(-0.14, 0.19, 0.21),
      new THREE.Vector3(0.02, 0.21, -0.02),
      new THREE.Vector3(0.18, 0.18, 0.14),
      new THREE.Vector3(0.32, 0.22, -0.24),
      new THREE.Vector3(0.48, 0.28, -0.16),
      new THREE.Vector3(0.56, 0.27, 0.18),
      new THREE.Vector3(0.72, 0.30, -0.05),
      new THREE.Vector3(-0.08, 0.24, 0.31),
      new THREE.Vector3(0.24, 0.23, -0.32),
      new THREE.Vector3(-0.52, 0.24, 0.29),
    ];

    anchors.forEach((pos, idx) => {
      const root = new THREE.Group();
      root.position.copy(pos);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), pltMat.clone());
      body.scale.set(1.25, 0.45, 1.25);
      body.userData.inspectId = 'activated_platelet';
      root.add(body);

      const spikes: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.11, 7), spikeMat);
        sp.position.set(Math.cos(ang) * 0.078, (s % 2 === 0 ? 1 : -1) * 0.014, Math.sin(ang) * 0.078);
        sp.rotation.z = -Math.PI / 2;
        sp.rotation.y = -ang;
        sp.userData.inspectId = 'activated_platelet';
        root.add(sp);
        spikes.push(sp);
      }

      this.plateletGroup.add(root);
      this.platelets.push({ root, body, spikes, basePos: pos.clone(), phase: idx * 0.77 });
    });

    this.bundleGroup.add(this.plateletGroup);
  }

  private buildGrowthFactorAndTenocyteLayer(): void {
    this.gfGroup.userData.inspectId = 'growth_factors_cluster';

    const gfColors = [0xfbbf24, 0x38bdf8, 0xfb7185, 0xa78bfa];
    gfColors.forEach((hex, cIdx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.78,
        roughness: 0.18,
        transparent: true,
        opacity: 0.94,
      });
      const count = 18;
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.023, 8, 8), mat, count);
      inst.userData.inspectId = 'growth_factors_cluster';
      const seeds: FloatingSeed[] = [];
      for (let i = 0; i < count; i++) {
        seeds.push({
          x: (((i * 37 + cIdx * 19) % 100) / 100 - 0.5) * 1.48,
          y: 0.14 + ((i * 53 + cIdx * 23) % 100) / 360,
          z: (((i * 71 + cIdx * 13) % 100) / 100 - 0.5) * 0.72,
          speed: 0.7 + (i % 5) * 0.16,
          phase: i * 0.5 + cIdx,
        });
      }
      this.gfInstanced.push(inst);
      this.gfSeeds.push(seeds);
      this.gfGroup.add(inst);
    });

    // Spindle-shaped migrating tenocytes (fibroblast-like tendon cells) moving along fibrin scaffold
    const tenoBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const nucleusMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = ((i / 17) - 0.5) * 0.68;
      const y = tendonArchY(0) + 0.13 + (i % 3) * 0.045;
      const startPos = new THREE.Vector3(side * (0.85 + (i % 3) * 0.18), y, z);
      const endPos = new THREE.Vector3(side * (0.08 + (i % 4) * 0.12), y - 0.02, z * 0.88);

      const root = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.13, 6, 10), tenoBodyMat);
      body.rotation.z = Math.PI / 2;
      body.scale.set(1, 1.15, 0.72);
      body.userData.inspectId = 'tenocyte';
      root.add(body);

      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), nucleusMat);
      nuc.scale.set(1.4, 0.85, 0.85);
      nuc.userData.inspectId = 'tenocyte';
      root.add(nuc);

      this.gfGroup.add(root);
      this.tenocytes.push({
        root,
        startPos,
        endPos,
        phase: i * 0.64,
        tilt: (i % 3 - 1) * 0.12,
      });
    }

    // Branching crimson VEGF neo-capillaries sprouting from deep intact bed & margins
    this.capillaryMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.38,
      roughness: 0.34,
      transparent: true,
      opacity: 0,
    });

    const capPaths = [
      [
        new THREE.Vector3(-0.78, tendonArchY(-0.78) - 0.02, -0.35),
        new THREE.Vector3(-0.44, tendonArchY(-0.44) + 0.08, -0.18),
        new THREE.Vector3(-0.12, tendonArchY(-0.12) + 0.11, -0.05),
      ],
      [
        new THREE.Vector3(-0.72, tendonArchY(-0.72) + 0.02, 0.34),
        new THREE.Vector3(-0.36, tendonArchY(-0.36) + 0.1, 0.16),
        new THREE.Vector3(-0.04, tendonArchY(-0.04) + 0.13, 0.06),
      ],
      [
        new THREE.Vector3(0.76, tendonArchY(0.76) - 0.01, -0.30),
        new THREE.Vector3(0.42, tendonArchY(0.42) + 0.09, -0.12),
        new THREE.Vector3(0.08, tendonArchY(0.08) + 0.12, -0.02),
      ],
      [
        new THREE.Vector3(0.74, tendonArchY(0.74) + 0.02, 0.32),
        new THREE.Vector3(0.38, tendonArchY(0.38) + 0.1, 0.18),
        new THREE.Vector3(0.10, tendonArchY(0.10) + 0.13, 0.08),
      ],
      [
        new THREE.Vector3(-0.18, tendonArchY(-0.18) - 0.1, 0.25),
        new THREE.Vector3(-0.06, tendonArchY(-0.06) + 0.04, 0.14),
        new THREE.Vector3(0.12, tendonArchY(0.12) + 0.08, 0.04),
      ],
      [
        new THREE.Vector3(0.22, tendonArchY(0.22) - 0.1, -0.24),
        new THREE.Vector3(0.06, tendonArchY(0.06) + 0.04, -0.14),
        new THREE.Vector3(-0.1, tendonArchY(-0.1) + 0.09, -0.04),
      ],
    ];

    capPaths.forEach((pts) => {
      const built = buildCenteredTube(pts, 14, 0.015, 7);
      const mesh = new THREE.Mesh(built.geometry, this.capillaryMat);
      mesh.position.copy(built.center);
      mesh.userData.inspectId = 'growth_factors_cluster';
      this.capillaries.push(mesh);
      this.gfGroup.add(mesh);
    });

    this.bundleGroup.add(this.gfGroup);
  }

  private buildAntiInflammatoryLayer(): void {
    this.antiInflamGroup.userData.inspectId = 'anti_inflammatory_shield';

    const badMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      roughness: 0.34,
    });
    const badCount = 16;
    this.badInflamInstanced = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.036, 0), badMat, badCount);
    for (let i = 0; i < badCount; i++) {
      this.badInflamSeeds.push({
        x: (((i * 29) % 100) / 100 - 0.5) * 1.42,
        y: 0.12 + ((i * 47) % 100) / 360,
        z: (((i * 61) % 100) / 100 - 0.5) * 0.68,
        speed: 0.85 + (i % 5) * 0.2,
        phase: i * 0.7,
      });
    }
    this.bundleGroup.add(this.badInflamInstanced);

    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.64,
      roughness: 0.22,
    });
    const shieldCount = 16;
    this.goodShieldInstanced = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.034, 0), shieldMat, shieldCount);
    this.goodShieldInstanced.userData.inspectId = 'anti_inflammatory_shield';
    for (let i = 0; i < shieldCount; i++) {
      this.goodShieldSeeds.push({
        x: (((i * 41) % 100) / 100 - 0.5) * 1.38,
        y: 0.14 + ((i * 59) % 100) / 360,
        z: (((i * 73) % 100) / 100 - 0.5) * 0.66,
        speed: 0.72 + (i % 4) * 0.18,
        phase: i * 0.8,
      });
    }
    this.antiInflamGroup.add(this.goodShieldInstanced);

    this.bundleGroup.add(this.antiInflamGroup);
  }

  private buildFibrinScaffoldLayer(): void {
    this.scaffoldGroup.userData.inspectId = 'fibrin_scaffold';

    this.fibrinMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.72,
      roughness: 0.26,
    });

    for (let i = 0; i < 22; i++) {
      const zA = ((i / 21) - 0.5) * 0.76;
      const zB = (((i + 5) % 22) / 21 - 0.5) * 0.74;
      const xStart = -0.82 + (i % 4) * 0.09;
      const xEnd = 0.82 - ((i + 2) % 4) * 0.09;
      const yA = tendonArchY(xStart) + 0.14 + (i % 3) * 0.035;
      const yB = tendonArchY(xEnd) + 0.14 + ((i + 1) % 3) * 0.035;

      const pts = [
        new THREE.Vector3(xStart, yA, zA),
        new THREE.Vector3(xStart * 0.35, tendonArchY(xStart * 0.35) + 0.18 + Math.sin(i) * 0.04, (zA * 2 + zB) / 3),
        new THREE.Vector3(xEnd * 0.35, tendonArchY(xEnd * 0.35) + 0.17 - Math.cos(i) * 0.04, (zA + zB * 2) / 3),
        new THREE.Vector3(xEnd, yB, zB),
      ];
      const built = buildCenteredTube(pts, 16, 0.011, 6);
      const strand = new THREE.Mesh(built.geometry, this.fibrinMat);
      strand.position.copy(built.center);
      strand.userData.inspectId = 'fibrin_scaffold';
      this.fibrinStrands.push(strand);
      this.scaffoldGroup.add(strand);
    }

    this.bundleGroup.add(this.scaffoldGroup);
  }

  private buildCollagenMaturationLayers(): void {
    // 1) Nascent wavy Type III collagen fibrils (W2–M3)
    this.type3Mat = new THREE.MeshStandardMaterial({
      color: 0xf4dec8,
      map: this.tendonTex,
      roughness: 0.48,
      transparent: true,
      opacity: 0,
    });

    for (let i = 0; i < 12; i++) {
      const z = ((i / 11) - 0.5) * 0.72;
      const yOff = 0.12 + (i % 2) * 0.045;
      const pts = this.makeFascicleCurvePoints(-0.96, 0.96, yOff, z, i * 0.85, 0.042);
      const built = buildCenteredTube(pts, 20, 0.02, 7);
      const mesh = new THREE.Mesh(built.geometry, this.type3Mat);
      mesh.position.copy(built.center);
      mesh.userData.inspectId = 'collagen_microfibril';
      this.type3Strands.push(mesh);
      this.type3Group.add(mesh);
    }
    this.bundleGroup.add(this.type3Group);

    // 2) Remodeled aligned crimp-patterned Type I collagen fascicles bridging staggered stumps (M2–M12)
    const repairSpecs = [
      { z: -0.37, y: 0.14, x0: -0.78, x1: 0.84, r: 0.048 },
      { z: -0.26, y: 0.19, x0: -0.96, x1: 0.72, r: 0.052 },
      { z: -0.15, y: 0.22, x0: -0.84, x1: 1.02, r: 0.046 },
      { z: -0.04, y: 0.24, x0: -1.04, x1: 0.90, r: 0.054 },
      { z: 0.07, y: 0.23, x0: -0.72, x1: 1.04, r: 0.049 },
      { z: 0.18, y: 0.21, x0: -0.98, x1: 0.76, r: 0.051 },
      { z: 0.29, y: 0.17, x0: -0.86, x1: 0.94, r: 0.047 },
      { z: 0.39, y: 0.12, x0: -0.66, x1: 0.68, r: 0.044 },
      { z: -0.31, y: 0.10, x0: -0.85, x1: 0.85, r: 0.042 },
      { z: -0.18, y: 0.08, x0: -0.72, x1: 0.76, r: 0.043 },
      { z: 0.01, y: 0.11, x0: -0.88, x1: 0.88, r: 0.044 },
      { z: 0.12, y: 0.08, x0: -0.78, x1: 0.66, r: 0.043 },
      { z: 0.24, y: 0.10, x0: -0.82, x1: 0.82, r: 0.042 },
      { z: 0.34, y: 0.09, x0: -0.70, x1: 0.74, r: 0.041 },
    ];

    repairSpecs.forEach((spec, idx) => {
      const pts = this.makeFascicleCurvePoints(spec.x0, spec.x1, spec.y, spec.z, idx * 0.85, 0.03);
      const built = buildCenteredTube(pts, 22, spec.r, 9);
      const material = new THREE.MeshStandardMaterial({
        color: 0xf5efe6,
        map: this.remodeledTex,
        bumpMap: this.remodeledTex,
        bumpScale: 0.015,
        roughness: 0.34,
        metalness: 0.04,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(built.geometry, material);
      mesh.position.copy(built.center);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.inspectId = 'collagen_microfibril';
      this.type1Group.add(mesh);
      this.type1Fibers.push({
        mesh,
        material,
        delay: (Math.abs(spec.z) / 0.42) * 0.38 + (idx % 2) * 0.05,
      });
    });

    this.bundleGroup.add(this.type1Group);
  }

  private buildSteroidLayer(): void {
    this.steroidHaze = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 24, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.24,
        roughness: 0.18,
        depthWrite: false,
      })
    );
    this.steroidHaze.scale.set(1.15, 0.38, 0.66);
    this.steroidHaze.position.set(0, tendonArchY(0) + 0.16, 0);
    this.steroidGroup.add(this.steroidHaze);
    this.bundleGroup.add(this.steroidGroup);
  }

  public update(
    day: number,
    phase: HealingPhaseId,
    layers: Record<MechanismLayerId, boolean>,
    compareMode: 'prp' | 'steroid',
    elapsed: number
  ): void {
    const isPrp = compareMode === 'prp';

    // Gentle parallax breathing tilt so the 3D bundle depth reads clearly
    this.bundleGroup.rotation.y = Math.sin(elapsed * 0.24) * 0.05;
    this.bundleGroup.rotation.x = 0.04 + Math.cos(elapsed * 0.2) * 0.015;

    this.plateletGroup.visible = isPrp && layers.platelets;
    this.gfGroup.visible = isPrp && layers.growthFactors;
    this.antiInflamGroup.visible = isPrp && layers.antiInflammatory;
    this.scaffoldGroup.visible = isPrp && layers.scaffold;
    this.type3Group.visible = isPrp;
    this.type1Group.visible = isPrp;
    this.steroidGroup.visible = !isPrp;

    // 1. Platelets (D0 -> D14 peak, fade by D32)
    const pltAppear = 0.72 + 0.28 * smoothstep(0, 3, day);
    const pltFade = 1.0 - smoothstep(10, 34, day);
    const pltActive = clamp01(pltAppear * pltFade);
    const degranSpike = smoothstep(0, 4, day);

    this.platelets.forEach((plt) => {
      plt.root.visible = this.plateletGroup.visible && pltActive > 0.03;
      if (!plt.root.visible) return;
      plt.root.position.set(
        plt.basePos.x + Math.sin(elapsed * 1.1 + plt.phase) * 0.025,
        tendonArchY(plt.basePos.x) + plt.basePos.y + Math.cos(elapsed * 1.3 + plt.phase) * 0.02,
        plt.basePos.z + Math.sin(elapsed * 0.9 + plt.phase) * 0.02
      );
      plt.root.rotation.y = elapsed * 0.4 + plt.phase;
      plt.body.scale.set((1.22 - degranSpike * 0.18) * pltActive, (0.45 + degranSpike * 0.28) * pltActive, (1.22 - degranSpike * 0.18) * pltActive);
      const bMat = plt.body.material as THREE.MeshStandardMaterial;
      bMat.emissiveIntensity = (0.3 + degranSpike * 0.7) * pltActive;
      plt.spikes.forEach((sp) => sp.scale.setScalar((0.12 + degranSpike * 0.98) * pltActive));
    });

    // 2. Growth factors, migrating tenocytes & VEGF neo-capillaries
    const gfSurge = (0.35 + 0.65 * smoothstep(0, 5, day)) * (1 - smoothstep(12, 42, day));
    const gfLevel = clamp01(gfSurge + (phase === 'activation' ? 0.1 : 0));
    this.gfInstanced.forEach((inst, cIdx) => {
      const seeds = this.gfSeeds[cIdx];
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        const t = elapsed * s.speed + s.phase;
        const spread = 0.55 + 0.55 * smoothstep(0, 10, day);
        const px = s.x * spread + Math.sin(t) * 0.04;
        this.dummy.position.set(px, tendonArchY(px) + s.y + Math.cos(t * 1.2) * 0.04, s.z + Math.sin(t * 0.8) * 0.03);
        this.dummy.scale.setScalar(gfLevel > 0.03 ? (0.45 + 0.65 * gfLevel) : 0.001);
        this.dummy.updateMatrix();
        inst.setMatrixAt(i, this.dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    });

    // Tenocytes migrate inward W1 -> M3, stay aligned while synthesizing collagen
    const tenoArrive = smoothstep(5, 32, day);
    const tenoQuiet = 1 - 0.55 * smoothstep(140, 340, day);
    const tenoScale = clamp01(tenoArrive * tenoQuiet);
    this.tenocytes.forEach((cell) => {
      cell.root.visible = this.gfGroup.visible && tenoScale > 0.03;
      if (!cell.root.visible) return;
      cell.root.position.lerpVectors(cell.startPos, cell.endPos, tenoArrive);
      cell.root.position.y += Math.sin(elapsed * 1.2 + cell.phase) * 0.015;
      cell.root.rotation.set(0, cell.tilt * (1 - tenoArrive * 0.7), 0);
      cell.root.scale.setScalar(0.55 + 0.5 * tenoScale);
    });

    // VEGF capillaries peak around W2-W6 then prune cleanly
    const capIn = smoothstep(7, 24, day);
    const capPrune = 1 - smoothstep(48, 175, day);
    const capLevel = clamp01(capIn * capPrune);
    this.capillaryMat.opacity = capLevel * 0.88;
    this.capillaries.forEach((cap) => {
      cap.visible = this.gfGroup.visible && capLevel > 0.02;
      const g = 0.25 + 0.75 * capIn;
      cap.scale.set(g, g, g);
    });

    // 3. Anti-inflammatory balance
    let inflamSuppression = 0;
    if (isPrp) {
      inflamSuppression = layers.antiInflammatory ? smoothstep(5, 42, day) : 0.1;
    } else {
      const earlyMute = smoothstep(1, 10, day);
      const rebound = smoothstep(28, 85, day);
      inflamSuppression = earlyMute * (1 - rebound * 0.85);
    }

    for (let i = 0; i < this.badInflamSeeds.length; i++) {
      const s = this.badInflamSeeds[i];
      const remain = 1 - inflamSuppression * 0.9;
      this.dummy.position.set(
        s.x + Math.sin(elapsed * s.speed + s.phase) * 0.04,
        tendonArchY(s.x) + s.y + Math.cos(elapsed * s.speed + s.phase) * 0.03,
        s.z
      );
      this.dummy.rotation.set(elapsed + s.phase, elapsed * 0.8, 0);
      this.dummy.scale.setScalar(Math.max(0.001, remain * (0.82 + 0.2 * Math.sin(elapsed * 4 + s.phase))));
      this.dummy.updateMatrix();
      this.badInflamInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.badInflamInstanced.instanceMatrix.needsUpdate = true;

    const shieldAppear = smoothstep(2, 18, day) * (1 - 0.75 * smoothstep(45, 160, day));
    for (let i = 0; i < this.goodShieldSeeds.length; i++) {
      const s = this.goodShieldSeeds[i];
      this.dummy.position.set(
        s.x + Math.cos(elapsed + s.phase) * 0.03,
        tendonArchY(s.x) + s.y + Math.sin(elapsed * 1.2 + s.phase) * 0.03,
        s.z
      );
      this.dummy.rotation.set(elapsed * 0.6, s.phase, 0);
      this.dummy.scale.setScalar(shieldAppear > 0.03 ? 0.55 + 0.45 * shieldAppear : 0.001);
      this.dummy.updateMatrix();
      this.goodShieldInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.goodShieldInstanced.instanceMatrix.needsUpdate = true;

    // 4. 3D Fibrin provisional scaffold (builds D0-D4, supports migration D4-W5, resorbs M1.5-M4)
    const fibrinGrow = 0.22 + 0.78 * smoothstep(0, 5, day);
    const fibrinResorb = 1 - smoothstep(28, 125, day);
    const fibrinFactor = clamp01(fibrinGrow * fibrinResorb);
    this.fibrinMat.opacity = fibrinFactor * 0.78;
    this.fibrinStrands.forEach((strand, idx) => {
      strand.visible = this.scaffoldGroup.visible && fibrinFactor > 0.02;
      const thick = 0.35 + 0.65 * fibrinGrow;
      strand.scale.set(0.55 + 0.45 * fibrinGrow, thick, thick);
      strand.rotation.x = Math.sin(elapsed * 0.7 + idx) * 0.015;
    });

    // 5. Collagen maturation (PRP only): Type III early wavy bridge -> Type I dense crimp fascicles
    const type3Factor = clamp01(smoothstep(10, 28, day) * (1 - smoothstep(60, 175, day)));
    this.type3Mat.opacity = isPrp ? type3Factor * 0.85 : 0;
    this.type3Strands.forEach((strand) => {
      strand.visible = isPrp && type3Factor > 0.02;
      const g = 0.4 + 0.6 * smoothstep(10, 32, day);
      strand.scale.set(1, g, g);
    });

    const remodelProgress = isPrp ? smoothstep(32, 260, day) : 0;
    const maturation = isPrp ? smoothstep(130, 365, day) : 0;
    this.type1Fibers.forEach((fiber) => {
      const localT = clamp01((remodelProgress - fiber.delay * 0.35) / Math.max(0.25, 1 - fiber.delay * 0.35));
      fiber.mesh.visible = isPrp && localT > 0.01;
      fiber.material.opacity = clamp01(localT * 1.15);
      // Scale Y & Z radially while X=1 stays anchored in the staggered stumps!
      const radScale = 0.16 + 0.84 * localT + 0.06 * maturation;
      fiber.mesh.scale.set(1, radScale, radScale);
    });

    // 6. Recessed crimson tear bed & frayed tips resolve smoothly only in PRP mode
    const healAmount = isPrp ? smoothstep(38, 225, day) : 0;
    this.tornBedMat.opacity = 0.08 + 0.88 * (1 - healAmount);
    this.tornBedMat.emissiveIntensity = 0.34 * (1 - inflamSuppression * 0.78);
    this.tornBedMesh.visible = this.tornBedMat.opacity > 0.03;

    this.frayMat.opacity = 0.92 * (1 - (isPrp ? smoothstep(24, 110, day) : 0));
    this.frayWisps.forEach((w) => {
      w.visible = this.frayMat.opacity > 0.03;
      const ws = isPrp ? 1 - 0.55 * smoothstep(24, 110, day) : 1;
      w.scale.setScalar(ws);
    });

    const badColor = new THREE.Color(0xef4444);
    const calmColor = new THREE.Color(isPrp ? 0x10b981 : 0x94a3b8);
    this.cleftLight.color.lerpColors(badColor, calmColor, inflamSuppression);
    this.cleftLight.intensity = 1.15 - inflamSuppression * 0.45;
    const spMat = this.cleftGlowSprite.material as THREE.SpriteMaterial;
    spMat.color.lerpColors(new THREE.Color(0xff7777), calmColor, inflamSuppression);
    spMat.opacity = (0.4 - inflamSuppression * 0.24) * (1 - healAmount * 0.55);

    if (!isPrp) {
      const hMat = this.steroidHaze.material as THREE.MeshPhysicalMaterial;
      hMat.opacity = 0.09 + inflamSuppression * 0.22;
      this.steroidHaze.scale.set(1.15 + Math.sin(elapsed * 1.6) * 0.03, 0.38, 0.66);
    }
  }
}
