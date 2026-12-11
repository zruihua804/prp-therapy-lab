import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { HaLayerId } from '../../data/haData';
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

interface SeedPos {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
}

/**
 * HA Chapter 2: Macro Real CT Knee Viscoelastic Cushioning + Double-Click Micro Molecular Gliding & Anti-Adhesion.
 */
export class HaMechanismScene {
  public readonly group = new THREE.Group();

  private macroGroup = new THREE.Group();
  private kneeRoot = new THREE.Group();
  private anatomyGroup = new THREE.Group();
  private femurMobileGroup = new THREE.Group();
  private macroGelCushion!: THREE.Mesh;
  private macroGelMat!: THREE.MeshPhysicalMaterial;
  private macroCartFemurMat!: THREE.MeshPhysicalMaterial;
  private macroCartTibiaMat!: THREE.MeshPhysicalMaterial;
  private macroFrictionHotspots: THREE.Mesh[] = [];
  private macroGlowSprite!: THREE.Sprite;

  // Micro Molecular Gliding Mode
  private microGroup = new THREE.Group();
  private upperTissueGroup = new THREE.Group();
  private lowerTissueGroup = new THREE.Group();
  private viscoelasticGroup = new THREE.Group();
  private polymerCoils: THREE.Mesh[] = [];
  private hydrationBeads!: THREE.InstancedMesh;
  private hydrationSeeds: SeedPos[] = [];
  private barrierUpperMat!: THREE.MeshPhysicalMaterial;
  private barrierLowerMat!: THREE.MeshPhysicalMaterial;
  private antiInflamGroup = new THREE.Group();
  private badMmpInstanced!: THREE.InstancedMesh;
  private badMmpSeeds: SeedPos[] = [];
  private goodCd44Instanced!: THREE.InstancedMesh;
  private goodCd44Seeds: SeedPos[] = [];
  private endogenousGroup = new THREE.Group();
  private endogenousInstanced!: THREE.InstancedMesh;
  private endogenousSeeds: SeedPos[] = [];
  private adhesionGroup = new THREE.Group();
  private microFrictionMat!: THREE.MeshBasicMaterial;
  private microFrictionGlow!: THREE.Sprite;

  private dummy = new THREE.Object3D();

  constructor() {
    this.buildMacroKneeCushion();
    this.loadCtKneeBones();
    this.buildMicroMolecularGliding();
    this.microGroup.visible = false;
    this.group.add(this.microGroup);
  }

  private buildMacroKneeCushion(): void {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    this.kneeRoot.scale.setScalar(18.0);
    this.anatomyGroup.position.set(-lm.center[0], -lm.center[1], -lm.center[2]);
    this.anatomyGroup.add(this.femurMobileGroup);
    this.kneeRoot.add(this.anatomyGroup);
    this.macroGroup.add(this.kneeRoot);
    this.group.add(this.macroGroup);

    this.macroCartFemurMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.16,
      roughness: 0.14,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    });
    this.macroCartTibiaMat = this.macroCartFemurMat.clone();

    // Generous invisible double-click hit-proxy covering tibiofemoral joint space
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 16, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitProxy.position.set(lm.center[0], lm.center[1] - 0.002, lm.center[2] + 0.01);
    hitProxy.userData.haDoubleClickTarget = true;
    this.anatomyGroup.add(hitProxy);

    // Viscoelastic HA Gel Cushion across the medial/lateral tibiofemoral joint line
    this.macroGelMat = new THREE.MeshPhysicalMaterial({
      color: 0xa78bfa,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.62,
      roughness: 0.1,
      clearcoat: 0.9,
      depthWrite: false,
    });
    const cushionGeom = new THREE.SphereGeometry(0.032, 26, 18);
    cushionGeom.scale(1.18, 0.24, 0.92);
    this.macroGelCushion = new THREE.Mesh(cushionGeom, this.macroGelMat);
    this.macroGelCushion.position.set(lm.center[0], lm.center[1] - 0.002, lm.center[2] + 0.006);
    this.macroGelCushion.userData.inspectId = 'ha_gel_cushion';
    this.macroGelCushion.userData.haDoubleClickTarget = true;
    this.anatomyGroup.add(this.macroGelCushion);

    this.macroGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#e0e7ff', '#8b5cf6'),
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.macroGlowSprite.position.copy(this.macroGelCushion.position);
    this.macroGlowSprite.scale.set(0.095, 0.045, 1);
    this.anatomyGroup.add(this.macroGlowSprite);

    // Red friction hotspot indicators (visible only in untreated dry friction comparison)
    const hotMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0,
      roughness: 0.3,
    });
    [lm.medPlateauCenter, lm.latPlateauCenter].forEach((pt) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), hotMat.clone());
      m.scale.set(1.2, 0.32, 1.2);
      m.position.set(pt[0], pt[1] + 0.002, pt[2] + 0.004);
      m.userData.haDoubleClickTarget = true;
      this.macroFrictionHotspots.push(m);
      this.anatomyGroup.add(m);
    });
  }

  private loadCtKneeBones(): void {
    const boneMat = new THREE.MeshStandardMaterial({
      map: createBoneTexture(),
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
          if (m.name === 'femur_r') {
            const c = m.clone();
            c.material = boneMat;
            c.castShadow = true;
            c.receiveShadow = true;
            this.femurMobileGroup.add(c);
          } else if (m.name === 'cartilage_femur_r') {
            const c = m.clone();
            c.material = this.macroCartFemurMat;
            c.userData.inspectId = 'ha_cartilage_film';
            c.userData.haDoubleClickTarget = true;
            this.femurMobileGroup.add(c);
          } else if (m.name === 'tibia_r' || m.name === 'fibula_r') {
            const c = m.clone();
            c.material = boneMat;
            c.castShadow = true;
            c.receiveShadow = true;
            this.anatomyGroup.add(c);
          } else if (m.name === 'cartilage_tibia_r') {
            const c = m.clone();
            c.material = this.macroCartTibiaMat;
            c.userData.inspectId = 'ha_cartilage_film';
            c.userData.haDoubleClickTarget = true;
            this.anatomyGroup.add(c);
          }
        });
      },
      undefined,
      (err) => {
        console.error('Failed to load CT knee for HA MechanismScene:', err);
      }
    );
  }

  private buildMicroMolecularGliding(): void {
    const fibrousTex = createFibrousTexture('#ebe3d7', '#ffffff', 52, 0.04);
    fibrousTex.repeat.set(2.5, 1);

    // 1. Upper & Lower Opposing Gliding Surfaces (e.g. articular cartilage / tendon-bursa surfaces)
    const surfMat = new THREE.MeshStandardMaterial({
      map: fibrousTex,
      bumpMap: fibrousTex,
      bumpScale: 0.012,
      color: 0xece5da,
      roughness: 0.42,
      metalness: 0.03,
    });
    const upperSlabGeom = new THREE.CylinderGeometry(1.75, 1.75, 0.46, 36, 4);
    upperSlabGeom.scale(1.45, 1, 0.85);
    const upperMesh = new THREE.Mesh(upperSlabGeom, surfMat);
    upperMesh.position.y = 0.25;
    this.upperTissueGroup.add(upperMesh);

    const lowerSlabGeom = new THREE.CylinderGeometry(1.8, 1.8, 0.48, 36, 4);
    lowerSlabGeom.scale(1.48, 1, 0.88);
    const lowerMesh = new THREE.Mesh(lowerSlabGeom, surfMat);
    lowerMesh.position.y = -0.25;
    this.lowerTissueGroup.add(lowerMesh);

    this.upperTissueGroup.position.y = 0.62;
    this.lowerTissueGroup.position.y = -0.62;
    this.microGroup.add(this.upperTissueGroup);
    this.microGroup.add(this.lowerTissueGroup);

    // 2. Barrier Hydrophilic Water-Film Coating both opposing surfaces
    this.barrierUpperMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.barrierLowerMat = this.barrierUpperMat.clone();

    const filmGeom = new THREE.CylinderGeometry(1.72, 1.72, 0.07, 36);
    filmGeom.scale(1.44, 1, 0.84);
    const upperFilm = new THREE.Mesh(filmGeom, this.barrierUpperMat);
    upperFilm.position.y = 0.01;
    upperFilm.userData.inspectId = 'ha_cartilage_film';
    this.upperTissueGroup.add(upperFilm);

    const lowerFilm = new THREE.Mesh(filmGeom.clone(), this.barrierLowerMat);
    lowerFilm.position.y = 0.0;
    lowerFilm.userData.inspectId = 'ha_cartilage_film';
    this.lowerTissueGroup.add(lowerFilm);

    // 3. Viscoelastic HA Polymer Coils & Hydration Beads acting as molecular springs
    this.viscoelasticGroup.userData.inspectId = 'ha_polymer_chain';
    const coilMat = new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      transparent: true,
      opacity: 0.92,
    });
    for (let i = 0; i < 16; i++) {
      const u = (i % 8) / 7 - 0.5;
      const z = (Math.floor(i / 8) - 0.5) * 1.15;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const y = THREE.MathUtils.lerp(-0.48, 0.48, t);
        const r = 0.14 * Math.sin(t * Math.PI);
        pts.push(
          new THREE.Vector3(
            u * 3.1 + Math.cos(t * Math.PI * 3 + i) * r,
            y,
            z + Math.sin(t * Math.PI * 3 + i) * r
          )
        );
      }
      const built = buildCenteredTube(pts, 18, 0.025, 7);
      const mesh = new THREE.Mesh(built.geometry, coilMat);
      mesh.position.copy(built.center);
      mesh.userData.inspectId = 'ha_polymer_chain';
      this.polymerCoils.push(mesh);
      this.viscoelasticGroup.add(mesh);
    }

    const beadMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.72,
      roughness: 0.12,
    });
    this.hydrationBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 10, 10), beadMat, 36);
    this.hydrationBeads.userData.inspectId = 'ha_gel_cushion';
    for (let i = 0; i < 36; i++) {
      this.hydrationSeeds.push({
        x: (((i * 37) % 100) / 100 - 0.5) * 3.4,
        y: (((i * 53) % 100) / 100 - 0.5) * 0.72,
        z: (((i * 71) % 100) / 100 - 0.5) * 1.7,
        phase: i * 0.48,
        speed: 0.9 + (i % 4) * 0.25,
      });
    }
    this.viscoelasticGroup.add(this.hydrationBeads);
    this.microGroup.add(this.viscoelasticGroup);

    // 4. CD44 Anti-Inflammatory Regulation
    const mmpMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.75,
      roughness: 0.35,
    });
    this.badMmpInstanced = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.055, 0), mmpMat, 16);
    for (let i = 0; i < 16; i++) {
      this.badMmpSeeds.push({
        x: (((i * 29) % 100) / 100 - 0.5) * 3.1,
        y: (((i * 47) % 100) / 100 - 0.5) * 0.52,
        z: (((i * 61) % 100) / 100 - 0.5) * 1.4,
        phase: i * 0.7,
        speed: 0.8 + (i % 5) * 0.2,
      });
    }
    this.microGroup.add(this.badMmpInstanced);

    const cd44Mat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      roughness: 0.22,
    });
    this.goodCd44Instanced = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.052, 0), cd44Mat, 16);
    this.goodCd44Instanced.userData.inspectId = 'ha_cd44_signal';
    for (let i = 0; i < 16; i++) {
      this.goodCd44Seeds.push({
        x: (((i * 41) % 100) / 100 - 0.5) * 3.0,
        y: (((i * 59) % 100) / 100 - 0.5) * 0.5,
        z: (((i * 73) % 100) / 100 - 0.5) * 1.4,
        phase: i * 0.8,
        speed: 0.75 + (i % 4) * 0.18,
      });
    }
    this.antiInflamGroup.add(this.goodCd44Instanced);
    this.microGroup.add(this.antiInflamGroup);

    // 5. Endogenous HA Synthesis Pulses rising from synovial borders
    const endoMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.22,
    });
    this.endogenousInstanced = new THREE.InstancedMesh(new THREE.SphereGeometry(0.038, 10, 10), endoMat, 18);
    this.endogenousInstanced.userData.inspectId = 'ha_polymer_chain';
    for (let i = 0; i < 18; i++) {
      this.endogenousSeeds.push({
        x: (((i * 19) % 100) / 100 - 0.5) * 3.2,
        y: -0.45 + ((i * 31) % 10) * 0.05,
        z: (((i * 43) % 100) / 100 - 0.5) * 1.3,
        phase: i * 0.65,
        speed: 0.65 + (i % 3) * 0.2,
      });
    }
    this.endogenousGroup.add(this.endogenousInstanced);
    this.microGroup.add(this.endogenousGroup);

    // 6. Untreated Adhesion Bands & Dry Friction Sparks
    const scarMat = new THREE.MeshStandardMaterial({
      map: createScarTexture(),
      color: 0xeceae4,
      roughness: 0.96,
      metalness: 0,
    });
    for (let i = 0; i < 10; i++) {
      const u = (i / 9 - 0.5) * 2.5;
      const z = (i % 2 === 0 ? 1 : -1) * (0.2 + (i % 3) * 0.25);
      const pts = [
        new THREE.Vector3(u - 0.08, -0.42, z),
        new THREE.Vector3(u + 0.04, 0, z * 0.8),
        new THREE.Vector3(u + 0.12, 0.42, z),
      ];
      const built = buildCenteredTube(pts, 12, 0.036, 7);
      const mesh = new THREE.Mesh(built.geometry, scarMat);
      mesh.position.copy(built.center);
      mesh.userData.inspectId = 'ha_adhesion_band';
      this.adhesionGroup.add(mesh);
    }
    this.microGroup.add(this.adhesionGroup);

    this.microFrictionMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0 });
    this.microFrictionGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#fee2e2', '#ef4444'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.microFrictionGlow.scale.set(3.4, 0.75, 1);
    this.microGroup.add(this.microFrictionGlow);
  }

  public setViewMode(mode: 'macro' | 'micro'): void {
    this.macroGroup.visible = mode === 'macro';
    this.microGroup.visible = mode === 'micro';
  }

  public update(
    day: number,
    layers: Record<HaLayerId, boolean>,
    compareMode: 'ha' | 'untreated',
    viewMode: 'macro' | 'micro',
    elapsed: number
  ): void {
    this.setViewMode(viewMode);
    const isHa = compareMode === 'ha';

    // Biological longevity curve across 0..365 days: peaks D7..W8, slowly tapers over M3..M12
    const gelRamp = 0.55 + 0.45 * smoothstep(0, 7, day);
    const gelSustain = 1 - 0.35 * smoothstep(90, 365, day);
    const haStrength = isHa ? clamp01(gelRamp * gelSustain) : 0;

    if (viewMode === 'macro') {
      // Cyclical physiological joint loading (walking / stair compression)
      const loadCycle = Math.sin(elapsed * 2.1);
      const compressionDip = isHa ? loadCycle * 0.0009 : -0.0028 + loadCycle * 0.0014;
      this.femurMobileGroup.position.y = compressionDip;

      this.macroGelCushion.visible = isHa && (layers.viscoelastic || layers.barrier);
      this.macroGelCushion.scale.set(1, 0.85 + 0.18 * haStrength - loadCycle * 0.08, 1);
      this.macroGelMat.opacity = haStrength * 0.68;

      const glowMat = this.macroGlowSprite.material as THREE.SpriteMaterial;
      glowMat.opacity = haStrength * 0.48;

      this.macroCartFemurMat.emissive.setHex(isHa && layers.barrier ? 0x38bdf8 : 0xdc2626);
      this.macroCartFemurMat.emissiveIntensity = isHa && layers.barrier ? 0.28 * haStrength : 0.38;
      this.macroCartTibiaMat.emissive.copy(this.macroCartFemurMat.emissive);
      this.macroCartTibiaMat.emissiveIntensity = this.macroCartFemurMat.emissiveIntensity;

      this.macroFrictionHotspots.forEach((h, i) => {
        h.visible = !isHa;
        const m = h.material as THREE.MeshStandardMaterial;
        m.opacity = !isHa ? 0.55 + 0.35 * Math.sin(elapsed * 4.2 + i) : 0;
      });
      return;
    }

    // Microscopic Molecular Gliding View
    this.viscoelasticGroup.visible = isHa && layers.viscoelastic;
    this.antiInflamGroup.visible = isHa && layers.antiInflam;
    this.endogenousGroup.visible = isHa && layers.endogenous && day >= 7;
    this.adhesionGroup.visible = !isHa;

    // Gentle reciprocal gliding motion along X + spring compression bounce along Y
    const slideX = Math.sin(elapsed * 1.4) * 0.24;
    const compressY = Math.cos(elapsed * 2.1) * (isHa ? 0.05 : 0.03);
    const gapHalf = isHa ? 0.62 + compressY * 0.8 : 0.36 + compressY * 0.6;
    this.upperTissueGroup.position.set(slideX, gapHalf, 0);
    this.lowerTissueGroup.position.set(-slideX, -gapHalf, 0);

    // Barrier coating film
    const barrierOn = isHa && layers.barrier ? haStrength : 0;
    this.barrierUpperMat.opacity = barrierOn * 0.68;
    this.barrierLowerMat.opacity = barrierOn * 0.68;

    // Polymer springs compress & stretch synchronously with opposing surfaces!
    this.polymerCoils.forEach((coil, idx) => {
      const ySquash = gapHalf / 0.62;
      coil.scale.set(1, ySquash, 1 + (1 - ySquash) * 0.35);
      coil.rotation.z = Math.sin(elapsed * 1.4) * 0.14 * (idx % 2 === 0 ? 1 : -1);
    });

    for (let i = 0; i < this.hydrationSeeds.length; i++) {
      const s = this.hydrationSeeds[i];
      this.dummy.position.set(
        s.x + Math.sin(elapsed * s.speed + s.phase) * 0.08,
        s.y * (gapHalf / 0.62) + Math.cos(elapsed * s.speed + s.phase) * 0.04,
        s.z
      );
      this.dummy.scale.setScalar(haStrength * (0.75 + 0.25 * Math.sin(elapsed * 2 + s.phase)));
      this.dummy.updateMatrix();
      this.hydrationBeads.setMatrixAt(i, this.dummy.matrix);
    }
    this.hydrationBeads.instanceMatrix.needsUpdate = true;

    // CD44 Suppression vs Untreated MMP irritation
    const cd44Suppress = isHa && layers.antiInflam ? smoothstep(2, 30, day) * haStrength : 0;
    for (let i = 0; i < this.badMmpSeeds.length; i++) {
      const s = this.badMmpSeeds[i];
      const remain = 1 - cd44Suppress * 0.85;
      this.dummy.position.set(
        s.x + Math.sin(elapsed * s.speed + s.phase) * 0.06,
        s.y * (gapHalf / 0.62),
        s.z
      );
      this.dummy.rotation.set(elapsed + s.phase, elapsed * 0.7, 0);
      this.dummy.scale.setScalar(Math.max(0.001, remain * (isHa ? 0.8 : 1.1)));
      this.dummy.updateMatrix();
      this.badMmpInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.badMmpInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.goodCd44Seeds.length; i++) {
      const s = this.goodCd44Seeds[i];
      this.dummy.position.set(
        s.x + Math.cos(elapsed + s.phase) * 0.05,
        s.y * (gapHalf / 0.62),
        s.z
      );
      this.dummy.rotation.set(elapsed * 0.5, s.phase, 0);
      this.dummy.scale.setScalar(isHa ? 0.5 + 0.5 * cd44Suppress : 0.001);
      this.dummy.updateMatrix();
      this.goodCd44Instanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.goodCd44Instanced.instanceMatrix.needsUpdate = true;

    // Endogenous HA synthesis rising
    const endoAmt = isHa && layers.endogenous ? smoothstep(7, 45, day) * (1 - 0.25 * smoothstep(180, 365, day)) : 0;
    for (let i = 0; i < this.endogenousSeeds.length; i++) {
      const s = this.endogenousSeeds[i];
      const rise = ((elapsed * s.speed * 0.35 + s.phase) % 1) * 0.88 - 0.44;
      this.dummy.position.set(s.x, rise, s.z);
      this.dummy.scale.setScalar(endoAmt > 0.03 ? endoAmt : 0.001);
      this.dummy.updateMatrix();
      this.endogenousInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.endogenousInstanced.instanceMatrix.needsUpdate = true;

    // Untreated fibrous adhesions stretch tightly between upper/lower surfaces
    if (!isHa) {
      this.adhesionGroup.scale.set(1, gapHalf / 0.42, 1);
    }
    const microGlowMat = this.microFrictionGlow.material as THREE.SpriteMaterial;
    microGlowMat.opacity = !isHa ? 0.42 + 0.22 * Math.sin(elapsed * 4.5) : 0;
    this.microFrictionMat.opacity = !isHa ? 0.5 : 0;
  }
}
