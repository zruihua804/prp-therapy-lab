import * as THREE from 'three';
import type { ProloMode } from '../../data/proloData';
import { buildCenteredTube } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createScarTexture,
} from '../proceduralTextures';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface MicroCellSeed {
  start: THREE.Vector3;
  end: THREE.Vector3;
  phase: number;
}

/**
 * Prolotherapy Chapter 1: Interactive Osmotic Tightening Lab (12.5%–25% Macro & Micro)
 * + 5% Dextrose Perineural Hydrodissection (PIT).
 */
export class ProloLabScene {
  public readonly group = new THREE.Group();

  // Mode A1: Hypertonic Macro Stress-Test Rig
  private hypertonicMacroGroup = new THREE.Group();
  private upperBoneGroup = new THREE.Group();
  private lowerBoneGroup = new THREE.Group();
  private slackLigamentGroup = new THREE.Group();
  private reinforceGroup = new THREE.Group();
  private reinforceMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; threshold: number }[] = [];
  private enthesisStrainUpperMat!: THREE.MeshStandardMaterial;
  private enthesisStrainLowerMat!: THREE.MeshStandardMaterial;
  private pepperNeedlesGroup = new THREE.Group();
  private osmoticBolusInstanced!: THREE.InstancedMesh;
  private bolusPositions: THREE.Vector3[] = [];
  private macroOsmoticHalo!: THREE.Sprite;
  private stressArrowGroup = new THREE.Group();

  // Mode A2: Hypertonic Micro Osmotic Signal Zoom
  private hypertonicMicroGroup = new THREE.Group();
  private microOsmoticCloud!: THREE.Mesh;
  private microOsmoticMat!: THREE.MeshPhysicalMaterial;
  private microDroplets!: THREE.InstancedMesh;
  private microDropletSeeds: { x: number; y: number; z: number; phase: number }[] = [];
  private microFibroblasts: { group: THREE.Group; seed: MicroCellSeed }[] = [];
  private microNewCollagen: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; delay: number }[] = [];

  // Mode B: 5% Perineural Hydrodissection (PIT)
  private pitGroup = new THREE.Group();
  private pitFasciaRoofGroup = new THREE.Group();
  private pitHydroCushion!: THREE.Mesh;
  private pitHydroMat!: THREE.MeshPhysicalMaterial;
  private pitNeedleGroup = new THREE.Group();
  private pitDroplets!: THREE.InstancedMesh;
  private pitSparksInstanced!: THREE.InstancedMesh;
  private pitNerveMat!: THREE.MeshStandardMaterial;
  private pitGlowSprite!: THREE.Sprite;

  private boneTex: THREE.CanvasTexture;
  private ligTex: THREE.CanvasTexture;
  private scarTex: THREE.CanvasTexture;
  private dummy = new THREE.Object3D();

  constructor() {
    this.boneTex = createBoneTexture();
    this.ligTex = createFibrousTexture('#ebe4d9', '#ffffff', 52, 0.04);
    this.scarTex = createScarTexture();

    this.buildHypertonicMacro();
    this.buildHypertonicMicro();
    this.buildPit5Hydrodissection();

    this.hypertonicMicroGroup.visible = false;
    this.pitGroup.visible = false;
    this.group.add(this.hypertonicMacroGroup, this.hypertonicMicroGroup, this.pitGroup);
  }

  private buildHypertonicMacro(): void {
    const boneMat = new THREE.MeshStandardMaterial({
      map: this.boneTex,
      color: 0xefe7da,
      roughness: 0.58,
      metalness: 0.03,
    });

    const createBoneBlock = (sign: 1 | -1) => {
      const g = new THREE.Group();
      const geom = new THREE.CylinderGeometry(0.88, 1.12, 0.82, 24, 8);
      const pos = geom.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        v.z *= 0.56;
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geom.computeVertexNormals();
      const mesh = new THREE.Mesh(geom, boneMat);
      if (sign < 0) mesh.rotation.x = Math.PI;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.proloDoubleClickTarget = true;
      g.add(mesh);

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 0.9, 0.22, 24),
        new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xe6ddd0, roughness: 0.52 })
      );
      collar.scale.set(1, 1, 0.44);
      collar.position.y = sign * -0.42;
      collar.userData.inspectId = 'prolo_enthesis';
      collar.userData.proloDoubleClickTarget = true;
      g.add(collar);
      return g;
    };

    this.upperBoneGroup = createBoneBlock(1);
    this.upperBoneGroup.position.y = 1.72;
    this.lowerBoneGroup = createBoneBlock(-1);
    this.lowerBoneGroup.position.y = -1.72;
    this.hypertonicMacroGroup.add(this.upperBoneGroup, this.lowerBoneGroup);

    // Enthesis strain / osmotic halos at top & bottom junctions
    this.enthesisStrainUpperMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.65,
      roughness: 0.4,
    });
    this.enthesisStrainLowerMat = this.enthesisStrainUpperMat.clone();

    const upperRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 28), this.enthesisStrainUpperMat);
    upperRing.rotation.x = Math.PI / 2;
    upperRing.scale.set(1.1, 0.45, 1);
    upperRing.position.y = -0.45;
    upperRing.userData.inspectId = 'prolo_enthesis';
    this.upperBoneGroup.add(upperRing);

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 28), this.enthesisStrainLowerMat);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.scale.set(1.1, 0.45, 1);
    lowerRing.position.y = 0.45;
    lowerRing.userData.inspectId = 'prolo_enthesis';
    this.lowerBoneGroup.add(lowerRing);

    // Invisible double-click hit-proxy covering both entheses & ligament body
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 3.3, 14),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitProxy.scale.set(1.1, 1, 0.65);
    hitProxy.userData.proloDoubleClickTarget = true;
    this.hypertonicMacroGroup.add(hitProxy);

    // Slack baseline ligament fascicles (thinner & gently bowed outward at baseline)
    const slackMat = new THREE.MeshStandardMaterial({
      map: this.ligTex,
      color: 0xe6ddd2,
      roughness: 0.48,
      metalness: 0.03,
    });
    for (let i = 0; i < 14; i++) {
      const u = i / 13 - 0.5;
      const x = u * 1.24;
      const z = ((i % 3) - 1) * 0.14;
      const bowX = u * 0.14;
      const bowZ = z >= 0 ? 0.11 : -0.09;
      const pts = [
        new THREE.Vector3(x, 1.32, z),
        new THREE.Vector3(x + bowX, 0.45, z + bowZ),
        new THREE.Vector3(x + bowX * 1.15, -0.45, z + bowZ),
        new THREE.Vector3(x, -1.32, z),
      ];
      const built = buildCenteredTube(pts, 18, 0.044, 8);
      const m = new THREE.Mesh(built.geometry, slackMat);
      m.position.copy(built.center);
      m.castShadow = true;
      m.userData.inspectId = 'prolo_lax_ligament';
      m.userData.proloDoubleClickTarget = true;
      this.slackLigamentGroup.add(m);
    }
    this.hypertonicMacroGroup.add(this.slackLigamentGroup);

    // Cumulative newly reinforced taut collagen fascicles (Sessions 1 -> 4)
    for (let i = 0; i < 12; i++) {
      const u = i / 11 - 0.5;
      const x = u * 1.18;
      const z = (i % 2 === 0 ? 0.16 : -0.14) + ((i % 3) - 1) * 0.03;
      const pts = [
        new THREE.Vector3(x, 1.34, z * 0.9),
        new THREE.Vector3(x * 0.96, 0.44, z),
        new THREE.Vector3(x * 0.96, -0.44, z),
        new THREE.Vector3(x, -1.34, z * 0.9),
      ];
      const built = buildCenteredTube(pts, 18, 0.062, 9);
      const mat = new THREE.MeshStandardMaterial({
        map: this.ligTex,
        color: 0xf6f1ea,
        roughness: 0.34,
        metalness: 0.05,
        transparent: true,
        opacity: 0,
      });
      const m = new THREE.Mesh(built.geometry, mat);
      m.position.copy(built.center);
      m.castShadow = true;
      m.userData.inspectId = 'prolo_lax_ligament';
      m.userData.proloDoubleClickTarget = true;
      this.reinforceGroup.add(m);
      this.reinforceMeshes.push({ mesh: m, mat, threshold: (i % 4) * 0.18 });
    }
    this.hypertonicMacroGroup.add(this.reinforceGroup);

    // Enthesis peppering needle + teal hypertonic micro-boluses
    const needleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.9, roughness: 0.16 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.3 });
    [
      { pos: new THREE.Vector3(-0.62, 1.28, 0.36), rotZ: 0.72, rotX: -0.35 },
      { pos: new THREE.Vector3(0.62, -1.28, 0.36), rotZ: -0.78, rotX: -0.35 },
    ].forEach((spec) => {
      const ng = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.011, 1.1, 10), needleMat);
      shaft.position.y = 0.55;
      ng.add(shaft);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.16, 12), hubMat);
      hub.position.y = 1.15;
      ng.add(hub);
      ng.position.copy(spec.pos);
      ng.rotation.set(spec.rotX, 0, spec.rotZ);
      this.pepperNeedlesGroup.add(ng);
    });
    this.hypertonicMacroGroup.add(this.pepperNeedlesGroup);

    const bolusMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const pepperTargets = [
      [-0.52, 1.26, 0.24], [-0.26, 1.28, 0.28], [0.0, 1.27, 0.29], [0.28, 1.28, 0.27], [0.52, 1.25, 0.23],
      [-0.52, -1.26, 0.24], [-0.24, -1.28, 0.28], [0.02, -1.27, 0.29], [0.28, -1.28, 0.27], [0.52, -1.25, 0.23],
    ];
    this.bolusPositions = pepperTargets.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    this.osmoticBolusInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.052, 10, 10),
      bolusMat,
      this.bolusPositions.length
    );
    this.osmoticBolusInstanced.userData.inspectId = 'prolo_osmotic_signal';
    this.hypertonicMacroGroup.add(this.osmoticBolusInstanced);

    this.macroOsmoticHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#ccfbf1', '#14b8a6'),
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.macroOsmoticHalo.position.set(0, 1.22, 0.24);
    this.macroOsmoticHalo.scale.set(1.6, 0.75, 1);
    this.hypertonicMacroGroup.add(this.macroOsmoticHalo);

    // Subtle lateral stress-test indicator chevrons around upper bone
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.7 });
    [-1, 1].forEach((s) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 10), arrowMat);
      cone.position.set(s * 1.32, 0.0, 0);
      cone.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.stressArrowGroup.add(cone);
    });
    this.upperBoneGroup.add(this.stressArrowGroup);
  }

  private buildHypertonicMicro(): void {
    // Bone attachment block on left (x in [-2.6, -1.45])
    const boneWall = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.55, 1.65),
      new THREE.MeshStandardMaterial({ map: this.boneTex, color: 0xefe7da, roughness: 0.6 })
    );
    boneWall.position.set(-2.05, 0, 0);
    boneWall.userData.inspectId = 'prolo_enthesis';
    this.hypertonicMicroGroup.add(boneWall);

    // Fibrocartilage enthesis bridge collar
    const enthesisCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.85, 0.42, 24),
      new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xe6ddd0, roughness: 0.5 })
    );
    enthesisCollar.rotation.z = Math.PI / 2;
    enthesisCollar.scale.set(0.75, 1, 0.95);
    enthesisCollar.position.set(-1.35, 0, 0);
    enthesisCollar.userData.inspectId = 'prolo_enthesis';
    this.hypertonicMicroGroup.add(enthesisCollar);

    // Baseline lax wavy fibrils extending from left bone anchor toward right
    const laxMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xe5dcd0, roughness: 0.48 });
    for (let i = 0; i < 12; i++) {
      const u = (i % 6) / 5 - 0.5;
      const z = u * 1.1;
      const y = (Math.floor(i / 6) - 0.5) * 0.42;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const x = THREE.MathUtils.lerp(-1.45, 2.35, t);
        const wave = Math.sin(t * Math.PI * 3.2 + i) * 0.065;
        pts.push(new THREE.Vector3(x, y + wave, z));
      }
      const built = buildCenteredTube(pts, 20, 0.034, 8);
      const m = new THREE.Mesh(built.geometry, laxMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_lax_ligament';
      this.hypertonicMicroGroup.add(m);
    }

    // Hyperosmolar dextrose cloud & osmotic signal droplets at enthesis
    this.microOsmoticMat = new THREE.MeshPhysicalMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.35,
      roughness: 0.2,
      depthWrite: false,
    });
    this.microOsmoticCloud = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 16), this.microOsmoticMat);
    this.microOsmoticCloud.scale.set(1.25, 0.65, 0.85);
    this.microOsmoticCloud.position.set(-0.65, 0.05, 0);
    this.microOsmoticCloud.userData.inspectId = 'prolo_osmotic_signal';
    this.hypertonicMicroGroup.add(this.microOsmoticCloud);

    this.microDroplets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.034, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 0.85 }),
      28
    );
    this.microDroplets.userData.inspectId = 'prolo_osmotic_signal';
    for (let i = 0; i < 28; i++) {
      this.microDropletSeeds.push({
        x: -1.3 + ((i * 37) % 100) / 55,
        y: (((i * 53) % 100) / 100 - 0.5) * 0.78,
        z: (((i * 71) % 100) / 100 - 0.5) * 0.95,
        phase: i * 0.6,
      });
    }
    this.hypertonicMicroGroup.add(this.microDroplets);

    // Fibroblasts waking up & spinning dense collagen into the enthesis
    const cellMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.88,
    });
    const nucMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.85,
    });

    for (let i = 0; i < 14; i++) {
      const z = ((i / 13) - 0.5) * 1.05;
      const y = ((i % 3) - 1) * 0.24;
      const start = new THREE.Vector3(0.6 + (i % 4) * 0.35, y, z);
      const end = new THREE.Vector3(-0.95 + (i % 5) * 0.28, y * 0.85, z * 0.9);
      const rg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 10), cellMat);
      body.rotation.z = Math.PI / 2;
      body.userData.inspectId = 'prolo_fibroblast';
      rg.add(body);
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), nucMat);
      nuc.userData.inspectId = 'prolo_fibroblast';
      rg.add(nuc);
      this.hypertonicMicroGroup.add(rg);
      this.microFibroblasts.push({ group: rg, seed: { start, end, phase: i * 0.55 } });
    }

    // Newly synthesized dense Type I reinforcement collagen braiding out of enthesis
    for (let i = 0; i < 12; i++) {
      const u = (i % 6) / 5 - 0.5;
      const z = u * 1.05;
      const y = (Math.floor(i / 6) - 0.5) * 0.34;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const x = THREE.MathUtils.lerp(-1.45, 2.35, t);
        const crimp = Math.sin(t * Math.PI * 5 + i) * 0.022;
        pts.push(new THREE.Vector3(x, y + crimp, z));
      }
      const built = buildCenteredTube(pts, 20, 0.048, 9);
      const mat = new THREE.MeshStandardMaterial({
        map: this.ligTex,
        color: 0xf7f2eb,
        roughness: 0.32,
        transparent: true,
        opacity: 0,
      });
      const m = new THREE.Mesh(built.geometry, mat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_lax_ligament';
      this.hypertonicMicroGroup.add(m);
      this.microNewCollagen.push({ mesh: m, mat, delay: (i % 4) * 0.15 });
    }
  }

  private buildPit5Hydrodissection(): void {
    // Subtle deep tissue bed beneath the nerve
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 1.9, 0.32, 32),
      new THREE.MeshStandardMaterial({ map: this.boneTex, color: 0xe6ddd0, roughness: 0.65 })
    );
    floor.scale.set(1.35, 1, 0.9);
    floor.position.set(0, -0.55, 0);
    this.pitGroup.add(floor);

    // Golden superficial cutaneous sensory nerve trunk running along X
    this.pitNerveMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xca8a04,
      emissiveIntensity: 0.42,
      roughness: 0.3,
    });
    const nervePts = [
      new THREE.Vector3(-2.45, -0.15, 0),
      new THREE.Vector3(-1.0, -0.1, 0.03),
      new THREE.Vector3(0, -0.08, 0),
      new THREE.Vector3(1.0, -0.1, -0.02),
      new THREE.Vector3(2.45, -0.16, 0),
    ];
    const nerveBuilt = buildCenteredTube(nervePts, 32, 0.125, 14);
    const nerveMesh = new THREE.Mesh(nerveBuilt.geometry, this.pitNerveMat);
    nerveMesh.position.copy(nerveBuilt.center);
    nerveMesh.userData.inspectId = 'pit_nerve_trunk';
    this.pitGroup.add(nerveMesh);

    // Constricting fibrous fascial tunnel roof over central segment (lifts up during hydrodissection!)
    const fasciaMat = new THREE.MeshStandardMaterial({
      map: this.scarTex,
      color: 0xe8e5df,
      roughness: 0.88,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const archGeom = new THREE.CylinderGeometry(0.42, 0.42, 1.65, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
    archGeom.rotateZ(Math.PI / 2);
    archGeom.rotateX(Math.PI / 2);
    const fasciaArch = new THREE.Mesh(archGeom, fasciaMat);
    fasciaArch.scale.set(1, 0.62, 1.15);
    fasciaArch.userData.inspectId = 'pit_fascia_ring';
    this.pitFasciaRoofGroup.add(fasciaArch);
    this.pitGroup.add(this.pitFasciaRoofGroup);

    // Crystal-aqua 5% dextrose hydrodissection cushion separating fascia from nerve
    this.pitHydroMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.56,
      roughness: 0.1,
      clearcoat: 0.9,
      depthWrite: false,
    });
    this.pitHydroCushion = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 16), this.pitHydroMat);
    this.pitHydroCushion.scale.set(1.85, 0.38, 1.1);
    this.pitHydroCushion.position.set(0, 0.12, 0);
    this.pitHydroCushion.userData.inspectId = 'pit_hydrodissection';
    this.pitGroup.add(this.pitHydroCushion);

    this.pitDroplets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.8 }),
      18
    );
    this.pitDroplets.userData.inspectId = 'pit_hydrodissection';
    this.pitGroup.add(this.pitDroplets);

    // Fine ultrasound-guided needle staying STRICTLY ABOVE the nerve inside the fascial plane
    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.011, 2.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.16 })
    );
    needle.rotation.z = Math.PI / 2 - 0.38;
    needle.position.set(-1.05, 0.38, 0);
    this.pitNeedleGroup.add(needle);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.55, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    hub.rotation.z = Math.PI / 2 - 0.38;
    hub.position.set(-2.22, 0.85, 0);
    this.pitNeedleGroup.add(hub);
    this.pitNeedleGroup.position.set(-0.22, 0.14, 0.06);
    this.pitGroup.add(this.pitNeedleGroup);

    // Red TRPV1 neurogenic firing sparks fading away as 5% dextrose bathes nerve
    this.pitSparksInstanced = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.044, 0),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 }),
      14
    );
    this.pitGroup.add(this.pitSparksInstanced);

    this.pitGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#e0f2fe', '#38bdf8'),
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.pitGlowSprite.position.set(0, 0.1, 0);
    this.pitGlowSprite.scale.set(2.2, 0.9, 1);
    this.pitGroup.add(this.pitGlowSprite);
  }

  public setViewMode(viewMode: 'macro' | 'micro'): void {
    // View mode applies to hypertonic mode; pit5 has its single dedicated view
    this.hypertonicMicroGroup.visible = viewMode === 'micro';
  }

  public update(
    mode: ProloMode,
    sessionProgress: number,
    stressTest: boolean,
    viewMode: 'macro' | 'micro',
    elapsed: number
  ): void {
    const p = clamp01(sessionProgress);

    if (mode === 'pit5') {
      this.hypertonicMacroGroup.visible = false;
      this.hypertonicMicroGroup.visible = false;
      this.pitGroup.visible = true;

      const hydro = smoothstep(0.12, 0.88, p);
      // Lift fascia roof up away from compressed nerve!
      this.pitFasciaRoofGroup.position.y = -0.02 + hydro * 0.36;
      this.pitHydroCushion.visible = hydro > 0.03;
      this.pitHydroCushion.scale.set(0.45 + 1.45 * hydro, 0.08 + 0.32 * hydro, 0.6 + 0.5 * hydro);
      this.pitHydroMat.opacity = hydro * 0.58;

      const needleAdvance = smoothstep(0.04, 0.4, p);
      this.pitNeedleGroup.position.set(
        THREE.MathUtils.lerp(-0.95, 0.02, needleAdvance),
        THREE.MathUtils.lerp(0.45, 0.14, needleAdvance) + hydro * 0.12,
        0.06
      );

      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + elapsed * 0.9;
        const rx = Math.cos(ang) * (0.25 + hydro * 0.62);
        const rz = Math.sin(ang) * (0.14 + hydro * 0.25);
        this.dummy.position.set(rx, 0.1 + hydro * 0.08 + Math.sin(elapsed * 2 + i) * 0.025, rz);
        this.dummy.scale.setScalar(hydro > 0.08 ? hydro * 0.95 : 0.001);
        this.dummy.updateMatrix();
        this.pitDroplets.setMatrixAt(i, this.dummy.matrix);
      }
      this.pitDroplets.instanceMatrix.needsUpdate = true;

      const trpvRemain = 1 - smoothstep(0.25, 0.92, p);
      for (let i = 0; i < 14; i++) {
        const x = ((i / 13) - 0.5) * 1.45;
        this.dummy.position.set(
          x + Math.sin(elapsed * 5 + i) * 0.03,
          -0.06 + Math.cos(elapsed * 6 + i) * 0.05,
          Math.sin(i * 1.7) * 0.14
        );
        this.dummy.rotation.set(elapsed * 4 + i, elapsed * 3, 0);
        this.dummy.scale.setScalar(trpvRemain > 0.05 ? trpvRemain * (0.8 + 0.3 * Math.sin(elapsed * 8 + i)) : 0.001);
        this.dummy.updateMatrix();
        this.pitSparksInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.pitSparksInstanced.instanceMatrix.needsUpdate = true;

      this.pitNerveMat.emissive.lerpColors(new THREE.Color(0xdc2626), new THREE.Color(0x10b981), hydro);
      this.pitNerveMat.emissiveIntensity = 0.28 + (1 - hydro) * 0.35;
      (this.pitGlowSprite.material as THREE.SpriteMaterial).opacity = hydro * 0.45;
      return;
    }

    // Hypertonic Mode (12.5%-25%)
    this.pitGroup.visible = false;
    this.hypertonicMacroGroup.visible = viewMode === 'macro';
    this.hypertonicMicroGroup.visible = viewMode === 'micro';

    if (viewMode === 'macro') {
      // Cyclical Stress Testing: large wobble at 0 sessions -> rock-solid minimal wobble by session 3-4!
      const wobbleScale = stressTest ? 1 - 0.84 * smoothstep(0.05, 0.88, p) : 0;
      const sway = Math.sin(elapsed * 2.5);
      this.upperBoneGroup.rotation.z = sway * 0.13 * wobbleScale;
      this.upperBoneGroup.position.x = sway * 0.22 * wobbleScale;
      this.upperBoneGroup.position.y = 1.72 + Math.abs(sway) * 0.09 * wobbleScale;
      this.stressArrowGroup.visible = stressTest;

      // Slack baseline fascicles subtly tighten as reinforcement builds
      const bowTighten = 1 - 0.55 * smoothstep(0.15, 0.95, p);
      this.slackLigamentGroup.scale.set(1, 1, 0.72 + 0.28 * bowTighten);

      // Cumulative reinforcement fascicles across sessions 1 -> 4
      this.reinforceMeshes.forEach((item) => {
        const localT = clamp01((p - item.threshold) / Math.max(0.25, 1 - item.threshold));
        item.mesh.visible = localT > 0.02;
        item.mat.opacity = clamp01(localT * 1.15);
        const thick = 0.25 + 0.85 * localT;
        item.mesh.scale.set(thick, 1, thick);
      });

      // Enthesis peppering needles & hypertonic micro-boluses
      this.pepperNeedlesGroup.visible = p > 0.04;
      for (let i = 0; i < this.bolusPositions.length; i++) {
        this.dummy.position.copy(this.bolusPositions[i]);
        const s = p > 0.05 ? 0.55 + 0.55 * smoothstep(0.05, 0.75, p) : 0.001;
        this.dummy.scale.setScalar(s * (0.92 + 0.1 * Math.sin(elapsed * 2.5 + i)));
        this.dummy.updateMatrix();
        this.osmoticBolusInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.osmoticBolusInstanced.instanceMatrix.needsUpdate = true;

      // Strain colors calm from red instability to calm emerald stabilization
      const calm = smoothstep(0.08, 0.85, p);
      const redC = new THREE.Color(0xef4444);
      const tealC = new THREE.Color(0x14b8a6);
      this.enthesisStrainUpperMat.color.lerpColors(redC, tealC, calm);
      this.enthesisStrainUpperMat.emissive.lerpColors(new THREE.Color(0xb91c1c), tealC, calm);
      this.enthesisStrainLowerMat.color.copy(this.enthesisStrainUpperMat.color);
      this.enthesisStrainLowerMat.emissive.copy(this.enthesisStrainUpperMat.emissive);
      (this.macroOsmoticHalo.material as THREE.SpriteMaterial).opacity = p > 0.05 ? 0.35 + 0.15 * Math.sin(elapsed * 2) : 0;
      return;
    }

    // Microscopic Osmotic Signal Zoom
    const signalWave = smoothstep(0.05, 0.35, p);
    this.microOsmoticMat.opacity = 0.12 + 0.38 * signalWave;
    this.microOsmoticCloud.scale.set(1.25 * (0.6 + 0.5 * signalWave), 0.65, 0.85);

    for (let i = 0; i < this.microDropletSeeds.length; i++) {
      const s = this.microDropletSeeds[i];
      this.dummy.position.set(
        s.x + Math.sin(elapsed * 1.5 + s.phase) * 0.05,
        s.y + Math.cos(elapsed * 1.4 + s.phase) * 0.05,
        s.z
      );
      this.dummy.scale.setScalar(p > 0.04 ? 0.5 + 0.6 * signalWave : 0.001);
      this.dummy.updateMatrix();
      this.microDroplets.setMatrixAt(i, this.dummy.matrix);
    }
    this.microDroplets.instanceMatrix.needsUpdate = true;

    const fibArrive = smoothstep(0.1, 0.7, p);
    this.microFibroblasts.forEach((f) => {
      f.group.position.lerpVectors(f.seed.start, f.seed.end, fibArrive);
      f.group.position.y += Math.sin(elapsed * 1.3 + f.seed.phase) * 0.02;
      f.group.scale.setScalar(0.65 + 0.45 * fibArrive);
    });

    const collagenGrow = smoothstep(0.22, 0.98, p);
    this.microNewCollagen.forEach((c) => {
      const localT = clamp01((collagenGrow - c.delay) / Math.max(0.25, 1 - c.delay));
      c.mesh.visible = localT > 0.01;
      c.mat.opacity = clamp01(localT * 1.15);
      const rad = 0.2 + 0.85 * localT;
      c.mesh.scale.set(1, rad, rad);
    });
  }
}
