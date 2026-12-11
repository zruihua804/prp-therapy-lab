import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import { evaluateSteroidMetricsAtDay, type SteroidLayerId } from '../../data/steroidData';
import { buildCenteredTube, buildFusiformLoftGeometry } from '../anatomyGeometry';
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
 * Steroid Chapter 2: Real CT Complete Foot & Ankle Posterior Tibial Tendon Tenosynovitis (胫后肌腱腱鞘炎)
 * + Double-Click Microscopic Peritendinous Synovial Sheath Inflammation Absorption & Rehab Window View.
 */
export class SteroidMechanismScene {
  public readonly group = new THREE.Group();

  // Macro Real CT Foot & Ankle + Medial PTT + Synovial Sheath
  private macroGroup = new THREE.Group();
  private footRoot = new THREE.Group();
  private anatomyGroup = new THREE.Group();
  private pttMesh!: THREE.Mesh;
  private sheathMesh!: THREE.Mesh;
  private sheathMat!: THREE.MeshPhysicalMaterial;
  private macroCrystalsInstanced!: THREE.InstancedMesh;
  private macroCrystalSeeds: THREE.Vector3[] = [];
  private macroInflamInstanced!: THREE.InstancedMesh;
  private macroInflamSeeds: SeedPos[] = [];
  private macroRehabArc!: THREE.Mesh;
  private macroRehabMat!: THREE.MeshStandardMaterial;
  private macroGlowSprite!: THREE.Sprite;

  // Micro Microscopic Synovial Sheath & Intact PTT Gliding View
  private microGroup = new THREE.Group();
  private microTendonBundles: THREE.Mesh[] = [];
  private microCrystalsGroup = new THREE.Group();
  private microCrystals!: THREE.InstancedMesh;
  private microCrystalSeeds: SeedPos[] = [];
  private microCytokineGroup = new THREE.Group();
  private microInflamInstanced!: THREE.InstancedMesh;
  private microInflamSeeds: SeedPos[] = [];
  private microEffusionGroup = new THREE.Group();
  private microEffusionDome!: THREE.Mesh;
  private microEffusionMat!: THREE.MeshPhysicalMaterial;
  private microRehabGroup = new THREE.Group();
  private microRehabRings: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; phase: number }[] = [];
  private microPointLight!: THREE.PointLight;

  private boneTex: THREE.CanvasTexture;
  private tendonTex: THREE.CanvasTexture;
  private dummy = new THREE.Object3D();

  constructor() {
    this.boneTex = createBoneTexture();
    this.tendonTex = createFibrousTexture('#ebe4d8', '#ffffff', 54, 0.04);

    this.buildMacroFootPtt();
    this.loadRealCtFootAndAnkle();
    this.buildMicroSheathView();
    this.microGroup.visible = false;
    this.group.add(this.microGroup);
  }

  private buildMacroFootPtt(): void {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    this.footRoot.scale.setScalar(15.2);
    this.anatomyGroup.position.set(-lm.footCenter[0], -lm.footCenter[1] - 0.018, -lm.footCenter[2] + 0.012);
    this.footRoot.add(this.anatomyGroup);
    this.macroGroup.add(this.footRoot);
    this.group.add(this.macroGroup);

    const pttPts = [vec(lm.pttProx), vec(lm.pttMid), vec(lm.navicularTuberosity)];
    const pttCurve = new THREE.CatmullRomCurve3(pttPts);
    const pttBuilt = buildFusiformLoftGeometry(pttCurve, {
      baseRadius: 0.0052,
      widthScale: 1.15,
      thicknessScale: 0.85,
      profile: (t) => 0.85 + 0.25 * Math.sin(Math.PI * t),
    });
    this.pttMesh = new THREE.Mesh(
      pttBuilt.geometry,
      new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf4eee4, roughness: 0.4 })
    );
    this.pttMesh.position.copy(pttBuilt.center);
    this.pttMesh.userData.inspectId = 'steroid_ptt_tendon';
    this.pttMesh.userData.steroidDoubleClickTarget = true;
    this.anatomyGroup.add(this.pttMesh);

    // Enclosing Synovial Sheath around distal PTT retromalleolar curve -> navicular insertion
    const sheathStart = pttCurve.getPoint(0.18);
    const sheathMid1 = pttCurve.getPoint(0.45);
    const sheathMid2 = pttCurve.getPoint(0.72);
    const sheathEnd = pttCurve.getPoint(0.95);
    const sheathBuilt = buildCenteredTube([sheathStart, sheathMid1, sheathMid2, sheathEnd], 20, 0.0096, 12);
    this.sheathMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.56,
      roughness: 0.22,
      depthWrite: false,
    });
    this.sheathMesh = new THREE.Mesh(sheathBuilt.geometry, this.sheathMat);
    this.sheathMesh.position.copy(sheathBuilt.center);
    this.sheathMesh.userData.inspectId = 'steroid_sheath_inflammation';
    this.sheathMesh.userData.steroidDoubleClickTarget = true;
    this.anatomyGroup.add(this.sheathMesh);

    // Generous invisible double-click hit-proxy over medial retromalleolar PTT sheath
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 12, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitProxy.position.copy(vec(lm.pttMid));
    hitProxy.userData.steroidDoubleClickTarget = true;
    this.anatomyGroup.add(hitProxy);

    // Macro microcrystal particles along sheath (flare spark at D0–D2)
    this.macroCrystalsInstanced = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.0024, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfde047, emissiveIntensity: 0.85 }),
      12
    );
    for (let i = 0; i < 12; i++) {
      const t = 0.25 + (i / 11) * 0.68;
      const pt = pttCurve.getPoint(t);
      pt.x += 0.003 + ((i % 3) - 1) * 0.002;
      pt.y += ((i % 2) - 0.5) * 0.004;
      this.macroCrystalSeeds.push(pt);
    }
    this.macroCrystalsInstanced.userData.inspectId = 'steroid_crystal_flare';
    this.anatomyGroup.add(this.macroCrystalsInstanced);

    // Macro inflammatory cytokine dots around medial sheath
    this.macroInflamInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0024, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 0.9 }),
      12
    );
    for (let i = 0; i < 12; i++) {
      const t = 0.22 + (i / 11) * 0.72;
      const pt = pttCurve.getPoint(t);
      this.macroInflamSeeds.push({
        x: pt.x + 0.004 + ((i % 3) - 1) * 0.003,
        y: pt.y + ((i % 4) - 1.5) * 0.003,
        z: pt.z + ((i % 2) - 0.5) * 0.004,
        speed: 1.8 + (i % 3) * 0.35,
        phase: i * 0.6,
      });
    }
    this.anatomyGroup.add(this.macroInflamInstanced);

    // Pain-free rehab window emerald glide arc tracking medial PTT gliding
    const arcBuilt = buildCenteredTube([sheathStart, sheathMid1, sheathMid2, sheathEnd], 20, 0.0068, 10);
    this.macroRehabMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0,
    });
    this.macroRehabArc = new THREE.Mesh(arcBuilt.geometry, this.macroRehabMat);
    this.macroRehabArc.position.copy(arcBuilt.center);
    this.macroRehabArc.userData.inspectId = 'steroid_rehab_window';
    this.anatomyGroup.add(this.macroRehabArc);

    this.macroGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#fef3c7', '#fb7185'),
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.macroGlowSprite.position.copy(vec(lm.pttMid));
    this.macroGlowSprite.scale.set(0.052, 0.052, 1);
    this.anatomyGroup.add(this.macroGlowSprite);
  }

  private loadRealCtFootAndAnkle(): void {
    const boneMat = new THREE.MeshStandardMaterial({
      map: this.boneTex,
      color: 0xeae1cf,
      roughness: 0.52,
      metalness: 0.04,
    });
    const wanted = new Set(['tibia_r', 'fibula_r', 'talus_r', 'calcaneus_r', 'foot_distal_r']);

    const loader = new GLTFLoader();
    loader.load(
      './models/prp-anatomy.glb',
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const m = obj as THREE.Mesh;
          if (wanted.has(m.name)) {
            const c = m.clone();
            c.material = boneMat;
            c.castShadow = true;
            c.receiveShadow = true;
            this.anatomyGroup.add(c);
          }
        });
      },
      undefined,
      (err) => {
        console.error('Failed to load CT foot/ankle bones for Steroid:', err);
      }
    );
  }

  private buildMicroSheathView(): void {
    // Organic rounded cortical bone groove base at bottom (protects medial malleolar groove look)
    const boneBase = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.92, 4.1, 14, 24),
      new THREE.MeshStandardMaterial({ map: this.boneTex, color: 0xefe7da, roughness: 0.62 })
    );
    boneBase.rotation.z = Math.PI / 2;
    boneBase.scale.set(0.45, 1, 1.35);
    boneBase.position.set(0, -1.28, 0);
    boneBase.receiveShadow = true;
    this.microGroup.add(boneBase);

    // Intact Protected Posterior Tibial Tendon Collagen Fascicles (gliding cleanly below sheath space)
    const tendonMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      bumpMap: this.tendonTex,
      bumpScale: 0.015,
      color: 0xf6f1e8,
      roughness: 0.36,
    });
    for (let i = 0; i < 12; i++) {
      const col = (i % 6) / 5 - 0.5;
      const row = Math.floor(i / 6);
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const x = THREE.MathUtils.lerp(-2.5, 2.5, t);
        pts.push(new THREE.Vector3(x, -0.52 + row * 0.2 + Math.sin(t * Math.PI * 2 + i) * 0.015, col * 1.15));
      }
      const built = buildCenteredTube(pts, 20, 0.068, 10);
      const m = new THREE.Mesh(built.geometry, tendonMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'steroid_ptt_tendon';
      this.microTendonBundles.push(m);
      this.microGroup.add(m);
    }

    // Translucent Synovial Sheath Dome overarching the tendon (peritendinous cavity!)
    const outerSheathDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.16,
        roughness: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    outerSheathDome.scale.set(1.22, 0.64, 0.66);
    outerSheathDome.position.set(0, -0.25, 0);
    outerSheathDome.userData.inspectId = 'steroid_sheath_inflammation';
    this.microGroup.add(outerSheathDome);

    // Layer 3: Swollen Effusion & Inflamed Synovial Fluid Pillow above tendon (shrinks into clear gliding film)
    this.microEffusionMat = new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.48,
      roughness: 0.2,
      depthWrite: false,
    });
    this.microEffusionDome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 26, 18), this.microEffusionMat);
    this.microEffusionDome.scale.set(1.25, 0.42, 0.65);
    this.microEffusionDome.position.set(0, 0.25, 0);
    this.microEffusionDome.userData.inspectId = 'steroid_sheath_inflammation';
    this.microEffusionGroup.add(this.microEffusionDome);
    this.microGroup.add(this.microEffusionGroup);

    // Layer 1: Dual-Phase Betamethasone Microcrystals inside sheath cavity (D0–D2 flare shimmer, slow release D3–W6)
    this.microCrystals = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      }),
      28
    );
    this.microCrystals.userData.inspectId = 'steroid_crystal_flare';
    for (let i = 0; i < 28; i++) {
      this.microCrystalSeeds.push({
        x: (((i * 37) % 100) / 100 - 0.5) * 3.1,
        y: 0.02 + (((i * 53) % 100) / 100) * 0.62,
        z: (((i * 71) % 100) / 100 - 0.5) * 1.1,
        speed: 1.0 + (i % 4) * 0.25,
        phase: i * 0.52,
      });
    }
    this.microCrystalsGroup.add(this.microCrystals);
    this.microGroup.add(this.microCrystalsGroup);

    // Layer 2: Inflammatory Cytokine / Edema Spheres (rapidly absorbed under steroid)
    this.microInflamInstanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.056, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 0.8 }),
      24
    );
    this.microInflamInstanced.userData.inspectId = 'steroid_sheath_inflammation';
    for (let i = 0; i < 24; i++) {
      this.microInflamSeeds.push({
        x: (((i * 41) % 100) / 100 - 0.5) * 3.2,
        y: -0.05 + (((i * 61) % 100) / 100) * 0.72,
        z: (((i * 29) % 100) / 100 - 0.5) * 1.15,
        speed: 1.5 + (i % 3) * 0.35,
        phase: i * 0.68,
      });
    }
    this.microCytokineGroup.add(this.microInflamInstanced);
    this.microGroup.add(this.microCytokineGroup);

    // Layer 4: Pain-Free Rehab Gliding Rings encircling sheath clearance plane
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.65,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 10, 32, Math.PI * 1.1), mat);
      ring.rotation.y = Math.PI / 2;
      ring.rotation.x = Math.PI * 0.05;
      ring.position.set(-1.3 + i * 0.65, -0.35, 0);
      ring.userData.inspectId = 'steroid_rehab_window';
      this.microRehabGroup.add(ring);
      this.microRehabRings.push({ mesh: ring, mat, phase: i * 0.8 });
    }
    this.microGroup.add(this.microRehabGroup);

    this.microPointLight = new THREE.PointLight(0xfbbf24, 0.9, 6.0);
    this.microPointLight.position.set(0, 1.35, 0.6);
    this.microGroup.add(this.microPointLight);
  }

  public setViewMode(mode: 'macro' | 'micro'): void {
    this.macroGroup.visible = mode === 'macro';
    this.microGroup.visible = mode === 'micro';
  }

  public update(
    day: number,
    layers: Record<SteroidLayerId, boolean>,
    compareMode: 'steroid' | 'untreated',
    viewMode: 'macro' | 'micro',
    elapsed: number
  ): void {
    const isSteroid = compareMode === 'steroid';
    const snap = evaluateSteroidMetricsAtDay(day);
    const flare = isSteroid && day <= 2.2 ? 1 - smoothstep(0.6, 2.2, day) : 0;
    const inflamFrac = isSteroid ? clamp01(snap.inflammationLevel / 90) : 0.92;
    const windowGain = isSteroid ? smoothstep(2, 14, day) * (1 - smoothstep(45, 220, day) * 0.45) : 0;

    if (viewMode === 'macro') {
      this.sheathMat.color.setHex(isSteroid ? (windowGain > 0.45 ? 0x38bdf8 : 0xf59e0b) : 0xef4444);
      this.sheathMat.emissive.setHex(isSteroid ? (flare > 0.2 ? 0xd97706 : windowGain > 0.45 ? 0x0284c7 : 0x991b1b) : 0xb91c1c);
      this.sheathMat.emissiveIntensity = isSteroid ? 0.25 + inflamFrac * 0.45 + flare * 0.35 : 0.65 + 0.22 * Math.sin(elapsed * 3.5);
      this.sheathMat.opacity = isSteroid ? 0.22 + inflamFrac * 0.45 : 0.68;

      const swellScale = isSteroid ? 0.72 + inflamFrac * 0.48 : 1.18 + 0.06 * Math.sin(elapsed * 3.5);
      this.sheathMesh.scale.set(swellScale, 1, swellScale);

      // Gentle physiological gliding oscillation of PTT during pain-free window
      const glideAmp = isSteroid ? 0.001 + windowGain * 0.0022 : 0.0004;
      this.pttMesh.position.y += Math.sin(elapsed * 2.2) * glideAmp * 0.01;

      this.macroCrystalsInstanced.visible = isSteroid && layers.crystals && day <= 60;
      if (this.macroCrystalsInstanced.visible) {
        const cScale = 0.65 + flare * 0.85;
        this.macroCrystalSeeds.forEach((pt, i) => {
          this.dummy.position.set(
            pt.x,
            pt.y + Math.sin(elapsed * 2.4 + i) * 0.0015,
            pt.z + Math.cos(elapsed * 2.0 + i) * 0.0015
          );
          this.dummy.rotation.set(elapsed + i, elapsed * 0.8, 0);
          this.dummy.scale.setScalar(cScale);
          this.dummy.updateMatrix();
          this.macroCrystalsInstanced.setMatrixAt(i, this.dummy.matrix);
        });
        this.macroCrystalsInstanced.instanceMatrix.needsUpdate = true;
      }

      this.macroInflamInstanced.visible = !isSteroid || (layers.cytokineBlock && inflamFrac > 0.12);
      if (this.macroInflamInstanced.visible) {
        const sAmp = isSteroid ? inflamFrac : 0.95 + 0.2 * Math.sin(elapsed * 4.0);
        this.macroInflamSeeds.forEach((s, i) => {
          this.dummy.position.set(s.x, s.y + Math.sin(elapsed * s.speed + s.phase) * 0.0018, s.z);
          this.dummy.scale.setScalar(Math.max(0.001, sAmp));
          this.dummy.updateMatrix();
          this.macroInflamInstanced.setMatrixAt(i, this.dummy.matrix);
        });
        this.macroInflamInstanced.instanceMatrix.needsUpdate = true;
      }

      this.macroRehabArc.visible = isSteroid && layers.rehabWindow && windowGain > 0.1;
      this.macroRehabMat.opacity = windowGain * 0.55;

      this.macroGlowSprite.material.opacity = isSteroid ? 0.22 + flare * 0.42 + windowGain * 0.2 : 0.55;
      return;
    }

    // Microscopic Sheath View
    this.microCrystalsGroup.visible = isSteroid && layers.crystals && day <= 65;
    if (this.microCrystalsGroup.visible) {
      const crystalFade = 1 - smoothstep(14, 65, day) * 0.85;
      const crystalSize = (0.65 + flare * 0.72) * crystalFade;
      this.microCrystalSeeds.forEach((s, i) => {
        this.dummy.position.set(
          s.x + Math.sin(elapsed * 0.9 + s.phase) * 0.06,
          s.y + Math.cos(elapsed * s.speed + s.phase) * 0.04,
          s.z
        );
        this.dummy.rotation.set(elapsed + i, elapsed * 0.7 + i, 0);
        this.dummy.scale.setScalar(Math.max(0.001, crystalSize));
        this.dummy.updateMatrix();
        this.microCrystals.setMatrixAt(i, this.dummy.matrix);
      });
      this.microCrystals.instanceMatrix.needsUpdate = true;
    }

    this.microCytokineGroup.visible = !isSteroid || (layers.cytokineBlock && inflamFrac > 0.12);
    if (this.microCytokineGroup.visible) {
      const cytoScale = isSteroid ? 0.2 + 0.95 * inflamFrac : 1.08 + 0.18 * Math.sin(elapsed * 4.2);
      this.microInflamSeeds.forEach((s, i) => {
        this.dummy.position.set(
          s.x,
          s.y + Math.sin(elapsed * s.speed + s.phase) * 0.045,
          s.z + Math.cos(elapsed * 1.4 + s.phase) * 0.04
        );
        this.dummy.scale.setScalar(cytoScale);
        this.dummy.updateMatrix();
        this.microInflamInstanced.setMatrixAt(i, this.dummy.matrix);
      });
      this.microInflamInstanced.instanceMatrix.needsUpdate = true;
    }

    this.microEffusionGroup.visible = !isSteroid || layers.effusionClear;
    if (this.microEffusionGroup.visible) {
      const yScale = isSteroid ? 0.16 + inflamFrac * 0.42 : 0.62;
      this.microEffusionDome.scale.set(1.25, yScale, 0.65);
      this.microEffusionMat.color.setHex(isSteroid && windowGain > 0.45 ? 0x38bdf8 : 0xf43f5e);
      this.microEffusionMat.emissive.setHex(isSteroid && windowGain > 0.45 ? 0x0284c7 : 0xb91c1c);
      this.microEffusionMat.opacity = isSteroid ? 0.16 + inflamFrac * 0.44 : 0.56;
    }

    this.microRehabGroup.visible = isSteroid && layers.rehabWindow && windowGain > 0.08;
    if (this.microRehabGroup.visible) {
      this.microRehabRings.forEach((r, idx) => {
        const travel = ((elapsed * 0.65 + idx * 0.2) % 1) * 3.4 - 1.7;
        r.mesh.position.x = travel;
        r.mat.opacity = windowGain * 0.72 * Math.sin(Math.PI * ((travel + 1.7) / 3.4));
      });
    }

    // Smooth intact tendon gliding motion along X axis once inflammation clears
    const slideAmp = isSteroid ? windowGain * 0.14 : 0.015;
    const dx = Math.sin(elapsed * 2.0) * slideAmp;
    this.microTendonBundles.forEach((m, i) => {
      m.position.x = dx * (1 + (i % 3) * 0.05);
    });

    this.microPointLight.color.setHex(
      isSteroid ? (flare > 0.25 ? 0xfbbf24 : windowGain > 0.4 ? 0x34d399 : 0x38bdf8) : 0xf43f5e
    );
  }
}
