import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { ProloLayerId } from '../../data/proloData';
import { buildCenteredTube } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
} from '../proceduralTextures';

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

interface SeedPos {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
}

/**
 * Prolotherapy Chapter 2: Real CT Chronic Ankle Instability (ATFL Laxity) Macro View
 * + Double-Click Microscopic Fibular Bone–Enthesis Osmotic Tightening View.
 */
export class ProloMechanismScene {
  public readonly group = new THREE.Group();

  // Macro Real CT Ankle ATFL
  private macroGroup = new THREE.Group();
  private ankleRoot = new THREE.Group();
  private anatomyGroup = new THREE.Group();
  private mobileFootGroup = new THREE.Group();
  private atflBaselineMeshes: THREE.Mesh[] = [];
  private atflBaselineMat!: THREE.MeshStandardMaterial;
  private atflReinforceMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; delay: number }[] = [];
  private osmoticMacroInstanced!: THREE.InstancedMesh;
  private osmoticMacroAnchors: THREE.Vector3[] = [];
  private mildInflamMacroInstanced!: THREE.InstancedMesh;
  private mildInflamMacroSeeds: SeedPos[] = [];
  private fibroblastMacroInstanced!: THREE.InstancedMesh;
  private fibroblastMacroSeeds: SeedPos[] = [];
  private enthesisStrainMat!: THREE.MeshStandardMaterial;
  private macroGlowSprite!: THREE.Sprite;
  private macroSteroidHaze!: THREE.Mesh;

  // Micro Organic Fibular Bone–Enthesis Tightening View
  private microGroup = new THREE.Group();
  private microOsmoticGroup = new THREE.Group();
  private microOsmoticCloud!: THREE.Mesh;
  private microOsmoticMat!: THREE.MeshPhysicalMaterial;
  private microOsmoticDrops!: THREE.InstancedMesh;
  private microOsmoticSeeds: SeedPos[] = [];
  private microMildInflamGroup = new THREE.Group();
  private microInflamInstanced!: THREE.InstancedMesh;
  private microInflamSeeds: SeedPos[] = [];
  private microFibroblastGroup = new THREE.Group();
  private microFibroblasts: { root: THREE.Group; start: THREE.Vector3; end: THREE.Vector3; phase: number }[] = [];
  private microCollagenGroup = new THREE.Group();
  private microNewCollagen: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; delay: number }[] = [];
  private microSteroidHaze!: THREE.Mesh;
  private microCleftLight!: THREE.PointLight;

  private boneTex: THREE.CanvasTexture;
  private ligTex: THREE.CanvasTexture;
  private dummy = new THREE.Object3D();

  constructor() {
    this.boneTex = createBoneTexture();
    this.ligTex = createFibrousTexture('#ebe4d9', '#ffffff', 54, 0.04);

    this.buildMacroAnkleAtfl();
    this.loadRealCtAnkleBones();
    this.buildMicroEnthesisTightening();
    this.microGroup.visible = false;
    this.group.add(this.microGroup);
  }

  private buildMacroAnkleAtfl(): void {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    this.ankleRoot.scale.setScalar(16.0);
    this.anatomyGroup.position.set(-lm.center[0], -lm.center[1] + 0.005, -(lm.center[2] + 0.032));
    this.anatomyGroup.add(this.mobileFootGroup);
    this.ankleRoot.add(this.anatomyGroup);
    this.macroGroup.add(this.ankleRoot);
    this.group.add(this.macroGroup);

    // Intact CFL ligament for full lateral ankle context
    const cflMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xefe9e0, roughness: 0.44 });
    const cflBuilt = buildCenteredTube([vec(lm.cflOrigin), vec(lm.cflInsert)], 14, 0.0042, 8);
    const cflMesh = new THREE.Mesh(cflBuilt.geometry, cflMat);
    cflMesh.position.copy(cflBuilt.center);
    this.anatomyGroup.add(cflMesh);

    // Lax baseline ATFL multi-fascicle band connecting distal fibula (atflOrigin) to talar neck (atflInsert)
    this.atflBaselineMat = new THREE.MeshStandardMaterial({
      map: this.ligTex,
      color: 0xe3d7ca,
      roughness: 0.48,
    });
    const p0 = vec(lm.atflOrigin);
    const p1 = vec(lm.atflInsert);
    const mid = p0.clone().lerp(p1, 0.5);

    const offsets = [
      new THREE.Vector3(0, -0.0022, -0.001),
      new THREE.Vector3(-0.0015, 0.0, 0.001),
      new THREE.Vector3(0, 0.0022, -0.0005),
      new THREE.Vector3(-0.001, -0.001, 0.002),
    ];

    offsets.forEach((off, idx) => {
      const a = p0.clone().add(off);
      const b = p1.clone().add(off);
      const mPt = mid.clone().add(off).add(new THREE.Vector3(-0.0028, (idx % 2 === 0 ? 1 : -1) * 0.0014, 0.0025));
      const built = buildCenteredTube([a, mPt, b], 16, 0.0028, 8);
      const mesh = new THREE.Mesh(built.geometry, this.atflBaselineMat);
      mesh.position.copy(built.center);
      mesh.userData.inspectId = 'prolo_atfl_lax';
      mesh.userData.proloDoubleClickTarget = true;
      this.atflBaselineMeshes.push(mesh);
      this.anatomyGroup.add(mesh);

      // Thick taut reinforcement fascicles over the lax ATFL
      const mTaut = mid.clone().add(off).add(new THREE.Vector3(-0.0008, 0, 0.0008));
      const reBuilt = buildCenteredTube([a, mTaut, b], 16, 0.0044, 9);
      const reMat = new THREE.MeshStandardMaterial({
        map: this.ligTex,
        color: 0xf6f1ea,
        roughness: 0.34,
        transparent: true,
        opacity: 0,
      });
      const reMesh = new THREE.Mesh(reBuilt.geometry, reMat);
      reMesh.position.copy(reBuilt.center);
      reMesh.userData.inspectId = 'prolo_new_collagen';
      reMesh.userData.proloDoubleClickTarget = true;
      this.atflReinforceMeshes.push({ mesh: reMesh, mat: reMat, delay: idx * 0.14 });
      this.anatomyGroup.add(reMesh);
    });

    // Enthesis strain collars at fibular origin & talar insertion
    this.enthesisStrainMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.78,
    });
    [p0, p1].forEach((pt) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 14, 12), this.enthesisStrainMat);
      dot.position.copy(pt);
      dot.userData.inspectId = 'prolo_enthesis';
      dot.userData.proloDoubleClickTarget = true;
      this.anatomyGroup.add(dot);
    });

    // Generous invisible double-click hit-proxy covering lateral ankle ATFL footprint
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 14, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitProxy.position.copy(mid);
    hitProxy.userData.proloDoubleClickTarget = true;
    this.anatomyGroup.add(hitProxy);

    // 4 Macro Biological Indicator Particle Layers anchored around ATFL & bony entheses
    const osmoticMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.85,
    });
    this.osmoticMacroAnchors = [
      p0.clone(),
      p0.clone().add(new THREE.Vector3(-0.002, 0.003, 0.002)),
      p0.clone().add(new THREE.Vector3(-0.002, -0.003, 0.001)),
      p1.clone(),
      p1.clone().add(new THREE.Vector3(0.001, 0.002, 0.003)),
      mid.clone(),
    ];
    this.osmoticMacroInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0032, 8, 8),
      osmoticMat,
      this.osmoticMacroAnchors.length
    );
    this.osmoticMacroInstanced.userData.inspectId = 'prolo_osmotic_signal';
    this.anatomyGroup.add(this.osmoticMacroInstanced);

    this.mildInflamMacroInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0024, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.85 }),
      10
    );
    for (let i = 0; i < 10; i++) {
      const pt = i < 5 ? p0 : p1;
      this.mildInflamMacroSeeds.push({
        x: pt.x + ((i % 3) - 1) * 0.0035,
        y: pt.y + ((i % 4) - 1.5) * 0.003,
        z: pt.z + 0.003,
        speed: 1.5 + (i % 3) * 0.3,
        phase: i * 0.7,
      });
    }
    this.anatomyGroup.add(this.mildInflamMacroInstanced);

    this.fibroblastMacroInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0025, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 }),
      10
    );
    for (let i = 0; i < 10; i++) {
      const pt = p0.clone().lerp(p1, i / 9);
      this.fibroblastMacroSeeds.push({
        x: pt.x - 0.002,
        y: pt.y + ((i % 3) - 1) * 0.0025,
        z: pt.z + 0.0025,
        speed: 1.2 + (i % 4) * 0.25,
        phase: i * 0.6,
      });
    }
    this.fibroblastMacroInstanced.userData.inspectId = 'prolo_fibroblast';
    this.anatomyGroup.add(this.fibroblastMacroInstanced);

    this.macroGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#ccfbf1', '#14b8a6'),
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.macroGlowSprite.position.copy(mid);
    this.macroGlowSprite.scale.set(0.045, 0.032, 1);
    this.anatomyGroup.add(this.macroGlowSprite);

    this.macroSteroidHaze = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 16, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0,
        roughness: 0.2,
        depthWrite: false,
      })
    );
    this.macroSteroidHaze.position.copy(mid);
    this.anatomyGroup.add(this.macroSteroidHaze);
  }

  private loadRealCtAnkleBones(): void {
    const boneMat = new THREE.MeshStandardMaterial({
      map: this.boneTex,
      color: 0xeae1cf,
      roughness: 0.52,
      metalness: 0.04,
    });

    const loader = new GLTFLoader();
    loader.load(
      './models/prp-anatomy.glb',
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const m = obj as THREE.Mesh;
          if (m.name === 'tibia_r' || m.name === 'fibula_r') {
            const c = m.clone();
            c.material = boneMat;
            c.castShadow = true;
            c.receiveShadow = true;
            this.anatomyGroup.add(c);
          } else if (m.name === 'talus_r' || m.name === 'calcaneus_r' || m.name === 'foot_distal_r') {
            const c = m.clone();
            c.material = boneMat;
            c.castShadow = true;
            c.receiveShadow = true;
            this.mobileFootGroup.add(c);
          }
        });
      },
      undefined,
      (err) => {
        console.error('Failed to load CT ankle bones for Prolotherapy:', err);
      }
    );
  }

  private buildMicroEnthesisTightening(): void {
    // Organic rounded sculpted fibular cortical bone enthesis mound on left (NO sharp cubes!)
    const boneGeom = new THREE.SphereGeometry(1.15, 32, 24);
    boneGeom.scale(0.68, 0.96, 0.88);
    const boneMound = new THREE.Mesh(
      boneGeom,
      new THREE.MeshStandardMaterial({ map: this.boneTex, color: 0xefe7da, roughness: 0.6 })
    );
    boneMound.position.set(-1.95, 0.02, 0);
    boneMound.castShadow = true;
    boneMound.receiveShadow = true;
    boneMound.userData.inspectId = 'prolo_enthesis';
    this.microGroup.add(boneMound);

    // Rounded fibrocartilage tidemark transition cap
    const collarGeom = new THREE.SphereGeometry(0.92, 26, 20);
    collarGeom.scale(0.26, 0.72, 0.76);
    const collar = new THREE.Mesh(
      collarGeom,
      new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xe6ddd0, roughness: 0.5 })
    );
    collar.position.set(-1.28, 0.02, 0);
    collar.userData.inspectId = 'prolo_enthesis';
    this.microGroup.add(collar);

    // Baseline lax wavy ATFL collagen fascicles extending from fibular enthesis (left) toward talus (right)
    const laxMat = new THREE.MeshStandardMaterial({
      map: this.ligTex,
      bumpMap: this.ligTex,
      bumpScale: 0.015,
      color: 0xe5dcd0,
      roughness: 0.46,
    });
    for (let i = 0; i < 16; i++) {
      const u = (i % 8) / 7 - 0.5;
      const z = u * 1.15;
      const y = (Math.floor(i / 8) - 0.5) * 0.44;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const x = THREE.MathUtils.lerp(-1.35, 2.4, t);
        const wave = Math.sin(t * Math.PI * 3.4 + i) * 0.072;
        pts.push(new THREE.Vector3(x, y + wave, z));
      }
      const built = buildCenteredTube(pts, 22, 0.035, 8);
      const m = new THREE.Mesh(built.geometry, laxMat);
      m.position.copy(built.center);
      m.castShadow = true;
      m.userData.inspectId = 'prolo_atfl_lax';
      this.microGroup.add(m);
    }

    // 1. Osmotic Gradient Layer
    this.microOsmoticMat = new THREE.MeshPhysicalMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.32,
      roughness: 0.18,
      depthWrite: false,
    });
    this.microOsmoticCloud = new THREE.Mesh(new THREE.SphereGeometry(0.92, 24, 16), this.microOsmoticMat);
    this.microOsmoticCloud.scale.set(1.22, 0.66, 0.88);
    this.microOsmoticCloud.position.set(-0.62, 0.04, 0);
    this.microOsmoticCloud.userData.inspectId = 'prolo_osmotic_signal';
    this.microOsmoticGroup.add(this.microOsmoticCloud);

    this.microOsmoticDrops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 0.85 }),
      26
    );
    this.microOsmoticDrops.userData.inspectId = 'prolo_osmotic_signal';
    for (let i = 0; i < 26; i++) {
      this.microOsmoticSeeds.push({
        x: -1.25 + ((i * 37) % 100) / 52,
        y: (((i * 53) % 100) / 100 - 0.5) * 0.78,
        z: (((i * 71) % 100) / 100 - 0.5) * 0.96,
        speed: 1.1 + (i % 4) * 0.25,
        phase: i * 0.55,
      });
    }
    this.microOsmoticGroup.add(this.microOsmoticDrops);
    this.microGroup.add(this.microOsmoticGroup);

    // 2. Mild Controlled Wake-Up Signal Layer
    this.microInflamInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.85 }),
      20
    );
    for (let i = 0; i < 20; i++) {
      this.microInflamSeeds.push({
        x: -1.2 + ((i * 41) % 100) / 50,
        y: (((i * 61) % 100) / 100 - 0.5) * 0.72,
        z: (((i * 29) % 100) / 100 - 0.5) * 0.88,
        speed: 1.2 + (i % 3) * 0.3,
        phase: i * 0.65,
      });
    }
    this.microMildInflamGroup.add(this.microInflamInstanced);
    this.microGroup.add(this.microMildInflamGroup);

    // 3. Spindle Fibroblasts migrating into enthesis & lax inter-fibrillar gaps
    const cellMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.88,
    });
    const nucMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.85,
    });
    for (let i = 0; i < 16; i++) {
      const z = ((i / 15) - 0.5) * 1.08;
      const y = ((i % 3) - 1) * 0.22;
      const start = new THREE.Vector3(0.65 + (i % 4) * 0.35, y, z);
      const end = new THREE.Vector3(-0.98 + (i % 5) * 0.32, y * 0.85, z * 0.9);
      const rg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.14, 6, 10), cellMat);
      body.rotation.z = Math.PI / 2;
      body.userData.inspectId = 'prolo_fibroblast';
      rg.add(body);
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), nucMat);
      nuc.userData.inspectId = 'prolo_fibroblast';
      rg.add(nuc);
      this.microFibroblastGroup.add(rg);
      this.microFibroblasts.push({ root: rg, start, end, phase: i * 0.5 });
    }
    this.microGroup.add(this.microFibroblastGroup);

    // 4. Dense Aligned Pearlescent Type I Collagen Reinforcement Fascicles
    for (let i = 0; i < 16; i++) {
      const u = (i % 8) / 7 - 0.5;
      const z = u * 1.12;
      const y = (Math.floor(i / 8) - 0.5) * 0.36;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const x = THREE.MathUtils.lerp(-1.35, 2.4, t);
        const crimp = Math.sin(t * Math.PI * 5.2 + i) * 0.022;
        pts.push(new THREE.Vector3(x, y + crimp, z));
      }
      const built = buildCenteredTube(pts, 22, 0.048, 9);
      const mat = new THREE.MeshStandardMaterial({
        map: this.ligTex,
        bumpMap: this.ligTex,
        bumpScale: 0.015,
        color: 0xf6f1ea,
        roughness: 0.32,
        transparent: true,
        opacity: 0,
      });
      const m = new THREE.Mesh(built.geometry, mat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_new_collagen';
      this.microCollagenGroup.add(m);
      this.microNewCollagen.push({ mesh: m, mat, delay: (i % 4) * 0.16 });
    }
    this.microGroup.add(this.microCollagenGroup);

    this.microSteroidHaze = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 24, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0,
        roughness: 0.2,
        depthWrite: false,
      })
    );
    this.microSteroidHaze.scale.set(1.25, 0.65, 0.85);
    this.microSteroidHaze.position.set(-0.35, 0, 0);
    this.microGroup.add(this.microSteroidHaze);

    this.microCleftLight = new THREE.PointLight(0x2dd4bf, 0.9, 5.0);
    this.microCleftLight.position.set(-0.6, 0.9, 0.5);
    this.microGroup.add(this.microCleftLight);
  }

  public setViewMode(viewMode: 'macro' | 'micro'): void {
    this.macroGroup.visible = viewMode === 'macro';
    this.microGroup.visible = viewMode === 'micro';
  }

  public update(
    day: number,
    layers: Record<ProloLayerId, boolean>,
    compareMode: 'prolo' | 'steroid',
    stressTest: boolean,
    viewMode: 'macro' | 'micro',
    elapsed: number
  ): void {
    this.setViewMode(viewMode);
    const isProlo = compareMode === 'prolo';

    if (viewMode === 'macro') {
      const tighten = isProlo ? smoothstep(14, 150, day) : 0;

      // Real anterior-drawer / inversion wobble on talus & calcaneus when stress testing is ON
      const wobbleAmp = stressTest ? (isProlo ? 1 - 0.84 * tighten : 1.0) : 0;
      const sway = Math.sin(elapsed * 2.4);
      this.mobileFootGroup.position.set(
        sway * 0.0022 * wobbleAmp,
        Math.abs(sway) * 0.0008 * wobbleAmp,
        Math.max(0, sway) * 0.0028 * wobbleAmp
      );

      // Baseline ATFL slightly tightens
      this.atflBaselineMeshes.forEach((m) => {
        m.scale.set(1, 0.85 + 0.15 * tighten, 0.85 + 0.15 * tighten);
      });

      // Cumulative new Type I collagen reinforcement over ATFL
      const showCollagen = isProlo && layers.collagen;
      this.atflReinforceMeshes.forEach((item) => {
        const localT = clamp01((tighten - item.delay * 0.35) / Math.max(0.25, 1 - item.delay * 0.35));
        item.mesh.visible = showCollagen && localT > 0.02;
        item.mat.opacity = showCollagen ? clamp01(localT * 1.15) : 0;
        const rad = 0.25 + 0.85 * localT;
        item.mesh.scale.set(1, rad, rad);
      });

      // Enthesis strain color shifts from red instability to calm teal stability
      const calm = isProlo ? smoothstep(10, 120, day) : smoothstep(2, 18, day) * (1 - smoothstep(28, 75, day));
      this.enthesisStrainMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x14b8a6), calm);
      this.enthesisStrainMat.emissive.lerpColors(new THREE.Color(0xb91c1c), new THREE.Color(0x0d9488), calm);

      const osmoticLevel = isProlo && layers.osmotic ? (0.4 + 0.6 * smoothstep(0, 5, day)) * (1 - smoothstep(14, 65, day)) : 0;
      this.osmoticMacroInstanced.visible = osmoticLevel > 0.03;
      for (let i = 0; i < this.osmoticMacroAnchors.length; i++) {
        this.dummy.position.copy(this.osmoticMacroAnchors[i]);
        this.dummy.scale.setScalar(osmoticLevel * (0.85 + 0.18 * Math.sin(elapsed * 2.5 + i)));
        this.dummy.updateMatrix();
        this.osmoticMacroInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.osmoticMacroInstanced.instanceMatrix.needsUpdate = true;

      const inflamLevel = isProlo && layers.mildInflam ? (0.35 + 0.65 * smoothstep(1, 5, day)) * (1 - smoothstep(12, 48, day)) : 0;
      this.mildInflamMacroInstanced.visible = inflamLevel > 0.03;
      for (let i = 0; i < this.mildInflamMacroSeeds.length; i++) {
        const s = this.mildInflamMacroSeeds[i];
        this.dummy.position.set(s.x, s.y + Math.sin(elapsed * s.speed + s.phase) * 0.001, s.z);
        this.dummy.scale.setScalar(inflamLevel);
        this.dummy.updateMatrix();
        this.mildInflamMacroInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.mildInflamMacroInstanced.instanceMatrix.needsUpdate = true;

      const fibLevel = isProlo && layers.fibroblasts ? smoothstep(5, 32, day) * (1 - 0.65 * smoothstep(120, 340, day)) : 0;
      this.fibroblastMacroInstanced.visible = fibLevel > 0.03;
      for (let i = 0; i < this.fibroblastMacroSeeds.length; i++) {
        const s = this.fibroblastMacroSeeds[i];
        this.dummy.position.set(s.x, s.y + Math.cos(elapsed * s.speed + s.phase) * 0.001, s.z);
        this.dummy.scale.setScalar(fibLevel);
        this.dummy.updateMatrix();
        this.fibroblastMacroInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.fibroblastMacroInstanced.instanceMatrix.needsUpdate = true;

      (this.macroGlowSprite.material as THREE.SpriteMaterial).opacity = isProlo ? 0.35 + 0.1 * Math.sin(elapsed * 2) : 0.08;
      this.macroSteroidHaze.visible = !isProlo;
      (this.macroSteroidHaze.material as THREE.MeshPhysicalMaterial).opacity = !isProlo ? 0.14 + calm * 0.2 : 0;
      return;
    }

    // Microscopic Organic Enthesis Tightening View
    this.microOsmoticGroup.visible = isProlo && layers.osmotic;
    this.microMildInflamGroup.visible = isProlo && layers.mildInflam;
    this.microFibroblastGroup.visible = isProlo && layers.fibroblasts;
    this.microCollagenGroup.visible = isProlo && layers.collagen;
    this.microSteroidHaze.visible = !isProlo;

    const osmoticWave = (0.35 + 0.65 * smoothstep(0, 6, day)) * (1 - smoothstep(16, 75, day));
    this.microOsmoticMat.opacity = clamp01(osmoticWave * 0.42);
    this.microOsmoticCloud.scale.set(1.22 * (0.65 + 0.4 * osmoticWave), 0.66, 0.88);
    for (let i = 0; i < this.microOsmoticSeeds.length; i++) {
      const s = this.microOsmoticSeeds[i];
      this.dummy.position.set(
        s.x + Math.sin(elapsed * s.speed + s.phase) * 0.04,
        s.y + Math.cos(elapsed * s.speed + s.phase) * 0.04,
        s.z
      );
      this.dummy.scale.setScalar(osmoticWave > 0.03 ? 0.5 + 0.55 * osmoticWave : 0.001);
      this.dummy.updateMatrix();
      this.microOsmoticDrops.setMatrixAt(i, this.dummy.matrix);
    }
    this.microOsmoticDrops.instanceMatrix.needsUpdate = true;

    const mildWave = (0.25 + 0.75 * smoothstep(1, 5, day)) * (1 - smoothstep(14, 52, day));
    for (let i = 0; i < this.microInflamSeeds.length; i++) {
      const s = this.microInflamSeeds[i];
      this.dummy.position.set(s.x, s.y + Math.sin(elapsed * s.speed + s.phase) * 0.035, s.z);
      this.dummy.scale.setScalar(mildWave > 0.03 ? 0.45 + 0.65 * mildWave : 0.001);
      this.dummy.updateMatrix();
      this.microInflamInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.microInflamInstanced.instanceMatrix.needsUpdate = true;

    const fibArrive = smoothstep(4, 34, day);
    const fibQuiet = 1 - 0.55 * smoothstep(130, 340, day);
    const fibScale = clamp01(fibArrive * fibQuiet);
    this.microFibroblasts.forEach((f) => {
      f.root.visible = fibScale > 0.03;
      if (!f.root.visible) return;
      f.root.position.lerpVectors(f.start, f.end, fibArrive);
      f.root.position.y += Math.sin(elapsed * 1.2 + f.phase) * 0.02;
      f.root.scale.setScalar(0.55 + 0.5 * fibScale);
    });

    const collagenGrow = isProlo ? smoothstep(18, 195, day) : 0;
    this.microNewCollagen.forEach((c) => {
      const localT = clamp01((collagenGrow - c.delay) / Math.max(0.25, 1 - c.delay));
      c.mesh.visible = localT > 0.01;
      c.mat.opacity = clamp01(localT * 1.15);
      const rad = 0.2 + 0.85 * localT;
      c.mesh.scale.set(1, rad, rad);
    });

    if (!isProlo) {
      const calm = smoothstep(2, 18, day) * (1 - smoothstep(28, 75, day));
      (this.microSteroidHaze.material as THREE.MeshPhysicalMaterial).opacity = 0.1 + calm * 0.22;
      this.microCleftLight.color.setHex(0x94a3b8);
    } else {
      this.microCleftLight.color.setHex(0x2dd4bf);
    }
  }
}
