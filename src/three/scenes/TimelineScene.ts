import * as THREE from 'three';
import type { HealingPhaseId } from '../../model/efficacyModel';
import { buildCenteredTube } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createTornBedTexture,
} from '../proceduralTextures';

interface RepairFascicle {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  delay: number;
}

interface CapillaryStrand {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  phaseOffset: number;
}

interface GrowthFactorParticle {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
  speed: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Chapter 4: Vertical anatomical Bone–Ligament–Bone partial-tear healing diorama.
 * Shows an anterior-superficial partial ligament tear with intact deep/marginal fascicles,
 * and visualizes PRP-driven fibrin scaffolding, microvascular/Type III proliferation, and
 * dense aligned Type I collagen remodeling from Day 0 to Day 365.
 */
export class TimelineScene {
  public readonly group = new THREE.Group();

  private tornBedMesh!: THREE.Mesh;
  private tornBedMat!: THREE.MeshStandardMaterial;
  private frayedWisps: THREE.Mesh[] = [];
  private frayedMat!: THREE.MeshStandardMaterial;

  private tearFillCleftMesh!: THREE.Mesh;
  private tearFillCleftMat!: THREE.MeshStandardMaterial;

  private prpGlowSprite!: THREE.Sprite;
  private prpGlowMat!: THREE.SpriteMaterial;
  private growthParticles: GrowthFactorParticle[] = [];
  private growthParticleMat!: THREE.MeshStandardMaterial;

  private fibrinStrands: THREE.Mesh[] = [];
  private fibrinMat!: THREE.MeshStandardMaterial;

  private capillaries: CapillaryStrand[] = [];
  private wavyType3Strands: THREE.Mesh[] = [];
  private wavyType3Mat!: THREE.MeshStandardMaterial;

  private repairFascicles: RepairFascicle[] = [];

  private boneTex: THREE.CanvasTexture;
  private ligamentTex: THREE.CanvasTexture;
  private remodeledTex: THREE.CanvasTexture;
  private tornBedTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;

  constructor() {
    this.boneTex = createBoneTexture();
    this.ligamentTex = createFibrousTexture('#ece5dc', '#ffffff', 44, 0.06);
    this.remodeledTex = createFibrousTexture('#f6f1ea', '#ffffff', 52, 0.04);
    this.tornBedTex = createTornBedTexture();
    this.glowTex = createGlowSpriteTexture('#fff7d6', '#fbbf24');

    this.buildBoneAttachments();
    this.buildLigamentBody();
    this.buildTearCleftAndFraying();
    this.buildActivationLayer();
    this.buildProliferationLayer();
    this.buildRemodelingLayer();
  }

  private buildBoneAttachments(): void {
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xefe7da,
      map: this.boneTex,
      roughness: 0.62,
      metalness: 0.02,
    });

    const enthesisMat = new THREE.MeshStandardMaterial({
      color: 0xe6ddd0,
      map: this.ligamentTex,
      roughness: 0.56,
      metalness: 0.02,
    });

    const createBoneEnd = (sign: 1 | -1) => {
      const boneGroup = new THREE.Group();

      // Main sculpted cortical bone block (flares near the ligament enthesis, tapers distally)
      const segsR = 24;
      const segsH = 12;
      const geom = new THREE.CylinderGeometry(0.92, 1.18, 0.96, segsR, segsH, false);
      const pos = geom.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // Compress along Z to create realistic anteroposterior bone condyle depth
        v.z *= 0.56;
        // Subtle anatomical tuberosity flare near y = -0.35 (facing ligament)
        const hNorm = (v.y + 0.48) / 0.96; // 0 at ligament side, 1 at outer end
        const flare = 1 + 0.12 * Math.exp(-Math.pow((hNorm - 0.15) * 4.2, 2));
        const ridge = 1 + 0.035 * Math.sin(Math.atan2(v.z, v.x) * 3.0);
        v.x *= flare * ridge;
        v.z *= flare;
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geom.computeVertexNormals();

      const boneMesh = new THREE.Mesh(geom, boneMat);
      boneMesh.position.y = sign * 1.98;
      if (sign < 0) {
        boneMesh.rotation.x = Math.PI;
      }
      boneMesh.castShadow = true;
      boneMesh.receiveShadow = true;
      boneGroup.add(boneMesh);

      // Fibrocartilage enthesis transition collar anchoring the ligament fibers into bone
      const collarGeom = new THREE.CylinderGeometry(0.84, 0.96, 0.24, 24, 3);
      collarGeom.scale(1.0, 1.0, 0.42);
      const collarMesh = new THREE.Mesh(collarGeom, enthesisMat);
      collarMesh.position.y = sign * 1.54;
      if (sign < 0) {
        collarMesh.rotation.x = Math.PI;
      }
      boneGroup.add(collarMesh);

      this.group.add(boneGroup);
    };

    createBoneEnd(1);
    createBoneEnd(-1);
  }

  private buildLigamentBody(): void {
    const intactMat = new THREE.MeshStandardMaterial({
      color: 0xf1ebe2,
      map: this.ligamentTex,
      roughness: 0.4,
      metalness: 0.04,
      bumpMap: this.ligamentTex,
      bumpScale: 0.015,
    });

    const addFascicle = (
      xTop: number,
      zTop: number,
      yStart: number,
      yEnd: number,
      curveBiasX: number,
      curveBiasZ: number,
      radius: number,
      endCurlZ = 0,
      endCurlX = 0
    ) => {
      const pts: THREE.Vector3[] = [];
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = THREE.MathUtils.lerp(yStart, yEnd, t);
        // Natural gentle ligament hourglass waist toward y = 0
        const waist = 1 - 0.12 * Math.sin(Math.PI * ((y + 1.58) / 3.16));
        const x = xTop * waist + Math.sin(t * Math.PI) * curveBiasX + (t > 0.78 ? endCurlX * Math.pow((t - 0.78) / 0.22, 2) : 0);
        const z = zTop + Math.sin(t * Math.PI) * curveBiasZ + (t > 0.75 ? endCurlZ * Math.pow((t - 0.75) / 0.25, 2) : 0);
        pts.push(new THREE.Vector3(x, y, z));
      }
      const { geometry, center } = buildCenteredTube(pts, 20, radius, 9);
      const mesh = new THREE.Mesh(geometry, intactMat);
      mesh.position.copy(center);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };

    // 1) Deep posterior intact layer (9 longitudinal fascicles across full width)
    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5;
      const x = u * 1.46;
      const z = -0.18 + 0.05 * Math.cos(u * Math.PI);
      addFascicle(x, z, 1.58, -1.58, -u * 0.04, -0.02, 0.072);
    }

    // 2) Mid-substance intact layer (posterior-central & lateral borders: ~9 continuous fascicles)
    const midXs = [-0.72, -0.58, -0.45, -0.34, 0.0, 0.34, 0.45, 0.58, 0.72];
    midXs.forEach((x, idx) => {
      const isCentral = Math.abs(x) < 0.36;
      const z = isCentral ? -0.045 : 0.03 + (idx % 2) * 0.025;
      addFascicle(x, z, 1.58, -1.58, -x * 0.04, -0.015, 0.068);
    });

    // 3) Anterior-superficial lateral intact borders (outer flanks of the anterior face)
    const anteriorFlankXs = [-0.66, -0.52, -0.40, 0.40, 0.52, 0.66];
    anteriorFlankXs.forEach((x) => {
      const z = 0.145 - Math.abs(x) * 0.05;
      addFascicle(x, z, 1.58, -1.58, -x * 0.03, 0.01, 0.064);
    });

    // 4) Anterior-superficial central TORN stumps (~40% anterior partial tear at y in [-0.46, +0.46])
    const tornSpecs = [
      { x: -0.28, topEnd: 0.43, botEnd: -0.44, z: 0.165, curlX: -0.04 },
      { x: -0.15, topEnd: 0.50, botEnd: -0.46, z: 0.185, curlX: -0.02 },
      { x: -0.02, topEnd: 0.45, botEnd: -0.51, z: 0.195, curlX: 0.02 },
      { x: 0.12, topEnd: 0.49, botEnd: -0.42, z: 0.185, curlX: 0.03 },
      { x: 0.26, topEnd: 0.41, botEnd: -0.48, z: 0.165, curlX: 0.05 },
    ];

    tornSpecs.forEach((spec, i) => {
      // Upper retracted stump: bone (1.58) -> torn cleft rim (spec.topEnd)
      addFascicle(
        spec.x,
        spec.z,
        1.58,
        spec.topEnd,
        0,
        0.02,
        0.058,
        0.045 + (i % 2) * 0.018,
        spec.curlX
      );
      // Lower retracted stump: bone (-1.58) -> torn cleft rim (spec.botEnd)
      addFascicle(
        spec.x,
        spec.z,
        -1.58,
        spec.botEnd,
        0,
        0.02,
        0.058,
        0.042 + ((i + 1) % 2) * 0.018,
        spec.curlX * 0.85
      );
    });
  }

  private buildTearCleftAndFraying(): void {
    // Recessed hemorrhagic partial-thickness defect bed visible inside the anterior cleft
    const bedGeom = new THREE.SphereGeometry(0.46, 28, 24);
    bedGeom.scale(0.84, 1.08, 0.24);
    this.tornBedMat = new THREE.MeshStandardMaterial({
      color: 0xa1262c,
      map: this.tornBedTex,
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0.96,
      emissive: 0x3b070c,
      emissiveIntensity: 0.28,
    });
    this.tornBedMesh = new THREE.Mesh(bedGeom, this.tornBedMat);
    this.tornBedMesh.position.set(0, 0.0, 0.075);
    this.tornBedMesh.userData.inspectId = 'target_lesion';
    this.group.add(this.tornBedMesh);

    // Subtle tissue leveling sleeve that fills the recessed defect depth during late remodeling
    const fillGeom = new THREE.SphereGeometry(0.45, 24, 20);
    fillGeom.scale(0.82, 1.06, 0.22);
    this.tearFillCleftMat = new THREE.MeshStandardMaterial({
      color: 0xebe3d8,
      map: this.remodeledTex,
      roughness: 0.42,
      metalness: 0.03,
      transparent: true,
      opacity: 0,
    });
    this.tearFillCleftMesh = new THREE.Mesh(fillGeom, this.tearFillCleftMat);
    this.tearFillCleftMesh.position.set(0, 0, 0.095);
    this.group.add(this.tearFillCleftMesh);

    // Delicate frayed fibril tips along upper & lower torn edges
    this.frayedMat = new THREE.MeshStandardMaterial({
      color: 0xe6d4ca,
      roughness: 0.55,
      transparent: true,
      opacity: 0.9,
    });

    const wispSeeds = [
      { x: -0.26, y: 0.42, dir: -1, tiltX: -0.06, tiltZ: 0.09 },
      { x: -0.14, y: 0.48, dir: -1, tiltX: 0.04, tiltZ: 0.11 },
      { x: 0.01, y: 0.44, dir: -1, tiltX: -0.03, tiltZ: 0.12 },
      { x: 0.14, y: 0.47, dir: -1, tiltX: 0.05, tiltZ: 0.09 },
      { x: 0.24, y: 0.40, dir: -1, tiltX: 0.07, tiltZ: 0.08 },
      { x: -0.25, y: -0.43, dir: 1, tiltX: -0.05, tiltZ: 0.08 },
      { x: -0.12, y: -0.45, dir: 1, tiltX: 0.03, tiltZ: 0.11 },
      { x: 0.02, y: -0.49, dir: 1, tiltX: -0.04, tiltZ: 0.1 },
      { x: 0.15, y: -0.41, dir: 1, tiltX: 0.05, tiltZ: 0.09 },
      { x: 0.25, y: -0.46, dir: 1, tiltX: 0.06, tiltZ: 0.08 },
    ];

    wispSeeds.forEach((w) => {
      const pts = [
        new THREE.Vector3(w.x, w.y, 0.17),
        new THREE.Vector3(w.x + w.tiltX * 0.5, w.y + w.dir * 0.08, 0.19 + w.tiltZ * 0.4),
        new THREE.Vector3(w.x + w.tiltX, w.y + w.dir * 0.15, 0.18 + w.tiltZ),
      ];
      const { geometry, center } = buildCenteredTube(pts, 8, 0.018, 6);
      const mesh = new THREE.Mesh(geometry, this.frayedMat);
      mesh.position.copy(center);
      mesh.userData.inspectId = 'target_lesion';
      this.group.add(mesh);
      this.frayedWisps.push(mesh);
    });
  }

  private buildActivationLayer(): void {
    // Golden PRP glow centered on the partial defect
    this.prpGlowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.prpGlowSprite = new THREE.Sprite(this.prpGlowMat);
    this.prpGlowSprite.position.set(0, 0.02, 0.24);
    this.prpGlowSprite.scale.set(1.35, 1.55, 1);
    this.prpGlowSprite.userData.inspectId = 'growth_factors_cluster';
    this.group.add(this.prpGlowSprite);

    // Platelet & growth factor signaling spheres clustered inside the partial tear
    this.growthParticleMat = new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.28,
      transparent: true,
      opacity: 0.95,
    });

    const pGeom = new THREE.SphereGeometry(0.032, 10, 10);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rx = ((i * 7) % 11) / 11 - 0.5;
      const ry = ((i * 13) % 13) / 13 - 0.5;
      const basePos = new THREE.Vector3(
        rx * 0.58 + Math.cos(a) * 0.06,
        ry * 0.82,
        0.15 + ((i % 4) / 3) * 0.14
      );
      const mesh = new THREE.Mesh(pGeom, this.growthParticleMat);
      mesh.position.copy(basePos);
      mesh.userData.inspectId = 'growth_factors_cluster';
      this.group.add(mesh);
      this.growthParticles.push({
        mesh,
        basePos,
        phase: i * 0.61,
        speed: 1.4 + (i % 5) * 0.28,
      });
    }

    // 3D Vertical & oblique cross-linked Fibrin Scaffold meshwork bridging upper and lower torn stumps
    this.fibrinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.26,
      roughness: 0.38,
      transparent: true,
      opacity: 0.88,
    });

    for (let i = 0; i < 16; i++) {
      const u = i / 15 - 0.5;
      const x1 = u * 0.62;
      const x2 = (i % 2 === 0 ? u + 0.12 : u - 0.12) * 0.56;
      const zMid = 0.14 + (i % 3) * 0.035;
      const pts = [
        new THREE.Vector3(x1, 0.54 - (i % 3) * 0.04, 0.15),
        new THREE.Vector3((x1 + x2) * 0.5 + (i % 2 === 0 ? 0.04 : -0.04), 0.16, zMid + 0.03),
        new THREE.Vector3((x1 + x2) * 0.5 - (i % 2 === 0 ? 0.03 : -0.03), -0.16, zMid),
        new THREE.Vector3(x2, -0.54 + (i % 3) * 0.04, 0.15),
      ];
      const { geometry, center } = buildCenteredTube(pts, 14, 0.015, 7);
      const mesh = new THREE.Mesh(geometry, this.fibrinMat);
      mesh.position.copy(center);
      mesh.userData.inspectId = 'fibrin_scaffold';
      this.group.add(mesh);
      this.fibrinStrands.push(mesh);
    }
  }

  private buildProliferationLayer(): void {
    // Sprouting microvascular neo-capillaries from lateral intact margins into the partial cleft
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const yAnchor = ((Math.floor(i / 2) / 4) - 0.5) * 0.72;
      const pts = [
        new THREE.Vector3(side * 0.44, yAnchor + 0.06 * side, 0.11),
        new THREE.Vector3(side * 0.24, yAnchor + 0.02, 0.15),
        new THREE.Vector3(side * 0.06, yAnchor - 0.05 * side, 0.165),
      ];
      const { geometry, center } = buildCenteredTube(pts, 12, 0.013, 6);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.22,
        roughness: 0.42,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.copy(center);
      this.group.add(mesh);
      this.capillaries.push({ mesh, material: mat, phaseOffset: i * 0.55 });
    }

    // Early wavy Type III collagen bridging fibrils
    this.wavyType3Mat = new THREE.MeshStandardMaterial({
      color: 0xf4dec6,
      map: this.ligamentTex,
      roughness: 0.52,
      transparent: true,
      opacity: 0,
    });

    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5;
      const baseX = u * 0.58;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const y = THREE.MathUtils.lerp(0.62, -0.62, t);
        const wave = Math.sin(t * Math.PI * 3 + i) * 0.032;
        pts.push(new THREE.Vector3(baseX + wave, y, 0.145 + (i % 2) * 0.025));
      }
      const { geometry, center } = buildCenteredTube(pts, 16, 0.022, 7);
      const mesh = new THREE.Mesh(geometry, this.wavyType3Mat);
      mesh.position.copy(center);
      this.group.add(mesh);
      this.wavyType3Strands.push(mesh);
    }
  }

  private buildRemodelingLayer(): void {
    // 10 dense aligned pearlescent Type I vertical replacement fascicles spanning across the anterior defect
    const xOffsets = [-0.31, -0.24, -0.17, -0.10, -0.03, 0.04, 0.11, 0.18, 0.25, 0.31];
    xOffsets.forEach((x, idx) => {
      const z = 0.175 + (1 - Math.abs(x) / 0.36) * 0.03;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const y = THREE.MathUtils.lerp(0.68, -0.68, t);
        const slightArch = Math.sin(t * Math.PI) * 0.015;
        pts.push(new THREE.Vector3(x, y, z + slightArch));
      }
      const { geometry, center } = buildCenteredTube(pts, 18, 0.056, 9);
      const material = new THREE.MeshStandardMaterial({
        color: 0xf4eee5,
        map: this.remodeledTex,
        bumpMap: this.remodeledTex,
        bumpScale: 0.014,
        roughness: 0.34,
        metalness: 0.05,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(center);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);

      this.repairFascicles.push({
        mesh,
        material,
        delay: Math.abs(x) * 0.45 + (idx % 2) * 0.06,
      });
    });
  }

  public update(day: number, phase: HealingPhaseId, elapsed: number): void {
    // Subtle biological micro-motion of the entire vertical ligament unit
    this.group.rotation.y = Math.sin(elapsed * 0.28) * 0.06;

    // 1. Activation / Growth Factors (peak Day 0–10, fade by Day 24)
    const activationWave =
      day <= 7
        ? 0.72 + 0.28 * smoothstep(0, 4, day)
        : 1.0 - smoothstep(7, 24, day);
    const phaseBoost = phase === 'activation' ? 1.12 : 1.0;

    this.prpGlowMat.opacity = clamp01(activationWave * 0.72 * phaseBoost) * (0.9 + 0.1 * Math.sin(elapsed * 2.8));
    const glowScale = 1.15 + 0.35 * activationWave + 0.06 * Math.sin(elapsed * 2.2);
    this.prpGlowSprite.scale.set(glowScale * 0.9, glowScale * 1.15, 1);
    this.prpGlowSprite.visible = this.prpGlowMat.opacity > 0.02;

    this.growthParticleMat.opacity = clamp01(activationWave * 0.95);
    this.growthParticles.forEach((p) => {
      p.mesh.visible = activationWave > 0.02;
      if (!p.mesh.visible) return;
      p.mesh.position.set(
        p.basePos.x + Math.sin(elapsed * p.speed + p.phase) * 0.025,
        p.basePos.y + Math.cos(elapsed * (p.speed * 0.8) + p.phase) * 0.032,
        p.basePos.z + Math.sin(elapsed * 1.3 + p.phase) * 0.018
      );
      const s = 0.65 + 0.45 * activationWave;
      p.mesh.scale.setScalar(s);
    });

    // 2. 3D Fibrin Scaffold (builds Day 0–4, spans cleft Day 4–30, resorbs Day 30–140)
    const fibrinGrow = 0.25 + 0.75 * smoothstep(0, 4, day);
    const fibrinResorb = 1.0 - smoothstep(28, 145, day);
    const fibrinFactor = clamp01(fibrinGrow * fibrinResorb);
    this.fibrinMat.opacity = fibrinFactor * 0.88;
    const fibrinThickness = 0.3 + 0.7 * fibrinGrow;
    this.fibrinStrands.forEach((strand, idx) => {
      strand.visible = fibrinFactor > 0.02;
      strand.scale.set(fibrinThickness, 0.55 + 0.45 * fibrinGrow, fibrinThickness);
      strand.rotation.z = Math.sin(elapsed * 0.8 + idx) * 0.018;
    });

    // 3. Proliferation: Neo-capillaries & Wavy Type III Bridging Fibrils (Day 7–90)
    const prolifIn = smoothstep(6, 21, day);
    const prolifCalm = 1.0 - smoothstep(42, 165, day);
    const capLevel = clamp01(prolifIn * prolifCalm);
    this.capillaries.forEach((cap) => {
      cap.mesh.visible = capLevel > 0.02;
      cap.material.opacity = capLevel * (0.76 + 0.14 * Math.sin(elapsed * 2.2 + cap.phaseOffset));
      const grow = 0.25 + 0.75 * prolifIn;
      cap.mesh.scale.set(grow, 0.7 + 0.3 * grow, grow);
    });

    const type3In = smoothstep(8, 26, day);
    const type3Replace = 1.0 - smoothstep(65, 195, day);
    const type3Level = clamp01(type3In * type3Replace);
    this.wavyType3Mat.opacity = type3Level * 0.85;
    this.wavyType3Strands.forEach((strand) => {
      strand.visible = type3Level > 0.02;
      strand.scale.set(0.35 + 0.65 * type3In, 0.45 + 0.55 * type3In, 0.35 + 0.65 * type3In);
    });

    // 4. Remodeling: Dense aligned Type I replacement fascicles (Day 35 -> Day 365)
    const remodelProgress = smoothstep(32, 270, day);
    const maturationBoost = smoothstep(150, 365, day);

    this.repairFascicles.forEach((fascicle) => {
      const localT = clamp01((remodelProgress - fascicle.delay * 0.32) / Math.max(0.25, 1 - fascicle.delay * 0.32));
      fascicle.mesh.visible = localT > 0.01;
      fascicle.material.opacity = clamp01(localT * 1.15);
      // Gradually thicken diameter while anchored cleanly around buildCenteredTube center
      const thickness = 0.18 + 0.82 * localT + 0.08 * maturationBoost;
      fascicle.mesh.scale.set(thickness, 0.6 + 0.4 * localT, thickness);
      // Color evolves from slightly warmer nascent collagen to bright pearlescent healthy Type I
      fascicle.material.color.setRGB(
        THREE.MathUtils.lerp(0.95, 0.96, maturationBoost),
        THREE.MathUtils.lerp(0.89, 0.94, maturationBoost),
        THREE.MathUtils.lerp(0.82, 0.90, maturationBoost)
      );
    });

    // 5. Partial-tear cleft bed & frayed rim wisps recede as healthy Type I fascicles level the surface
    const defectVisibleRatio = clamp01(1.0 - smoothstep(45, 220, day));
    this.tornBedMat.opacity = 0.12 + 0.84 * defectVisibleRatio;
    this.tornBedMat.emissiveIntensity = 0.04 + 0.24 * defectVisibleRatio;
    this.tornBedMesh.scale.set(
      0.72 + 0.28 * defectVisibleRatio,
      0.78 + 0.22 * defectVisibleRatio,
      1
    );

    this.tearFillCleftMat.opacity = clamp01(smoothstep(45, 210, day) * 0.92);
    this.tearFillCleftMesh.visible = this.tearFillCleftMat.opacity > 0.02;

    this.frayedMat.opacity = clamp01(1.0 - smoothstep(18, 95, day)) * 0.88;
    this.frayedWisps.forEach((w) => {
      w.visible = this.frayedMat.opacity > 0.02;
      const wispShrink = 0.4 + 0.6 * clamp01(1.0 - smoothstep(14, 95, day));
      w.scale.setScalar(wispShrink);
    });
  }
}
