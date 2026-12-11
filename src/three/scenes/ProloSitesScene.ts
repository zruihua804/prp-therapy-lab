import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { ProloSiteId } from '../../data/proloData';
import { buildCenteredTube } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createScarTexture,
} from '../proceduralTextures';
import type { InterventionMode } from './IndicationsScene';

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

interface ProloDioramaHandle {
  group: THREE.Group;
  update: (progress: number, showNeedle: boolean, mode: InterventionMode, elapsed: number) => void;
}

/**
 * Prolotherapy Chapter 2: 6 Real CT Sports-Rehab Indications with Split-Screen Comparison
 * (Ankle Lateral Laxity, SI Ligament, Knee MCL, Lumbar Ligament, Plantar Enthesis, 5% PIT Nerve).
 */
export class ProloSitesScene {
  public readonly group = new THREE.Group();
  private dioramas: Partial<Record<ProloSiteId, ProloDioramaHandle>> = {};
  private boneMeshes: Record<string, THREE.Mesh> = {};

  private boneTex: THREE.CanvasTexture;
  private ligTex: THREE.CanvasTexture;
  private scarTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;

  private boneMat: THREE.MeshStandardMaterial;

  private lastId: ProloSiteId = 'ankle_laxity';
  private lastProgress = 0.64;
  private lastNeedle = true;
  private lastMode: InterventionMode = 'treated';

  constructor() {
    this.boneTex = createBoneTexture();
    this.ligTex = createFibrousTexture('#ebe4d8', '#ffffff', 48, 0.035);
    this.scarTex = createScarTexture();
    this.glowTex = createGlowSpriteTexture('#ccfbf1', '#14b8a6');

    this.boneMat = new THREE.MeshStandardMaterial({
      map: this.boneTex,
      color: 0xeae1cf,
      roughness: 0.52,
      metalness: 0.04,
    });

    this.loadCtAnatomy();
  }

  private loadCtAnatomy(): void {
    const loader = new GLTFLoader();
    loader.load(
      './models/prp-anatomy.glb',
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = true;
            m.receiveShadow = true;
            this.boneMeshes[m.name] = m;
          }
        });

        this.dioramas.ankle_laxity = this.buildAnkleLaxityDiorama();
        this.dioramas.si_ligament = this.buildSiLigamentDiorama();
        this.dioramas.knee_mcl = this.buildKneeMclDiorama();
        this.dioramas.lumbar_ligament = this.buildLumbarLigamentDiorama();
        this.dioramas.plantar_enthesis = this.buildPlantarEnthesisDiorama();
        this.dioramas.pit_nerve = this.buildPitNerveDiorama();

        Object.values(this.dioramas).forEach((d) => {
          if (d) this.group.add(d.group);
        });

        this.update(this.lastId, this.lastProgress, this.lastNeedle, this.lastMode, 0);
      },
      undefined,
      (err) => {
        console.error('Failed to load prp-anatomy.glb for Prolotherapy:', err);
      }
    );
  }

  private cloneBone(name: string, materialOverride?: THREE.Material): THREE.Mesh {
    const src = this.boneMeshes[name];
    if (!src) {
      return new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), this.boneMat);
    }
    const clone = src.clone();
    clone.material = materialOverride ?? this.boneMat;
    return clone;
  }

  private wrapCtRegion(
    center: readonly [number, number, number],
    scale: number
  ): { root: THREE.Group; anatomy: THREE.Group } {
    const root = new THREE.Group();
    const anatomy = new THREE.Group();
    anatomy.position.set(-center[0], -center[1], -center[2]);
    root.scale.setScalar(scale);
    root.add(anatomy);
    return { root, anatomy };
  }

  private createProloNeedleAssembly(scaleFactor: number, isPit5 = false): {
    root: THREE.Group;
    droplets: THREE.InstancedMesh;
    updateNeedle: (
      progress: number,
      show: boolean,
      mode: InterventionMode,
      targetLocal: THREE.Vector3,
      dirWorld: THREE.Vector3,
      elapsed: number
    ) => void;
  } {
    const inv = 1 / scaleFactor;
    const root = new THREE.Group();
    root.scale.setScalar(inv);

    const needleGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.011, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.16 })
    );
    shaft.position.y = 0.7;
    needleGroup.add(shaft);

    const accentHex = isPit5 ? 0x38bdf8 : 0x14b8a6;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.038, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.3 })
    );
    hub.position.y = 1.48;
    needleGroup.add(hub);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.68, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.4, roughness: 0.1 })
    );
    barrel.position.y = 1.9;
    needleGroup.add(barrel);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: accentHex,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(0.32, 0.32, 1);
    needleGroup.add(halo);
    root.add(needleGroup);

    const droplets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.03, 8, 8),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.8 }),
      14
    );
    root.add(droplets);

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);

    const updateNeedle = (
      progress: number,
      show: boolean,
      mode: InterventionMode,
      targetLocal: THREE.Vector3,
      dirWorld: THREE.Vector3,
      elapsed: number
    ) => {
      const active = show && mode === 'treated';
      needleGroup.visible = active;
      droplets.visible = mode === 'treated' && progress > 0.12;
      if (!active && !droplets.visible) return;

      const approach = 1 - smoothstep(0.05, 0.4, progress);
      const normDir = dirWorld.clone().normalize();
      needleGroup.quaternion.setFromUnitVectors(up, normDir);
      root.position.copy(targetLocal);
      needleGroup.position.copy(normDir).multiplyScalar(approach * 0.82);

      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + elapsed * 0.9;
        const r = 0.04 + smoothstep(0.15, 0.85, progress) * (0.14 + (i % 3) * 0.04);
        dummy.position.set(Math.cos(a) * r, Math.sin(elapsed * 2 + i) * 0.035, Math.sin(a) * r);
        dummy.scale.setScalar(mode === 'treated' && progress > 0.14 ? 0.65 + progress * 0.45 : 0.001);
        dummy.updateMatrix();
        droplets.setMatrixAt(i, dummy.matrix);
      }
      droplets.instanceMatrix.needsUpdate = true;
    };

    return { root, droplets, updateNeedle };
  }

  // =========================================================================
  // 1. ANKLE LATERAL LAXITY (慢性踝外侧松弛 ATFL / CFL)
  // =========================================================================
  private buildAnkleLaxityDiorama(): ProloDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 20.0;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('tibia_r'), this.cloneBone('fibula_r'));

    // Talus + calcaneus wobble slightly in untreated laxity vs stabilize with Prolotherapy!
    const mobileFoot = new THREE.Group();
    mobileFoot.add(this.cloneBone('talus_r'), this.cloneBone('calcaneus_r'));
    anatomy.add(mobileFoot);

    const ligMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xf4eee5, roughness: 0.42 });
    const atflBuilt = buildCenteredTube(
      [vec(lm.atflOrigin), new THREE.Vector3(-0.098, 0.055, 0.071), vec(lm.atflInsert)],
      14,
      0.0044,
      8
    );
    const atflMesh = new THREE.Mesh(atflBuilt.geometry, ligMat);
    atflMesh.position.copy(atflBuilt.center);
    atflMesh.userData.inspectId = 'prolo_lax_ligament';
    anatomy.add(atflMesh);

    const cflBuilt = buildCenteredTube([vec(lm.cflOrigin), vec(lm.cflInsert)], 12, 0.004, 8);
    const cflMesh = new THREE.Mesh(cflBuilt.geometry, ligMat);
    cflMesh.position.copy(cflBuilt.center);
    cflMesh.userData.inspectId = 'prolo_lax_ligament';
    anatomy.add(cflMesh);

    const redStrainMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
    });
    const redGlow = new THREE.Mesh(new THREE.SphereGeometry(0.006, 14, 12), redStrainMat);
    redGlow.position.copy(vec(lm.atflOrigin));
    redGlow.userData.inspectId = 'prolo_enthesis';
    anatomy.add(redGlow);

    const needle = this.createProloNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = vec(lm.atflOrigin);
    const dir = new THREE.Vector3(-0.85, 0.35, 0.39);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const tighten = isTreated ? smoothstep(0.15, 0.9, progress) : 0;

        // Visible mechanical micro-wobble in untreated lax ankle; rock-steady after 3-4 sessions
        const wobbleAmp = isTreated ? (1 - 0.85 * tighten) * 0.0012 : 0.0022;
        mobileFoot.position.x = Math.sin(elapsed * 2.6) * wobbleAmp;

        const radial = isTreated ? 0.82 + 0.42 * tighten : 0.72;
        atflMesh.scale.set(1, radial, radial);
        cflMesh.scale.set(1, radial, radial);
        ligMat.color.setHex(isTreated ? 0xf6f1ea : 0xe2d4c8);

        redGlow.visible = !isTreated || tighten < 0.75;
        redStrainMat.opacity = isTreated ? (1 - tighten) * 0.68 : 0.65 + 0.2 * Math.sin(elapsed * 3.5);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 2. SACROILIAC LIGAMENT LAXITY (骶髂与腰骶韧带加固)
  // =========================================================================
  private buildSiLigamentDiorama(): ProloDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.sacroiliac;
    const scale = 12.0;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('pelvis_r'), this.cloneBone('pelvis_l'), this.cloneBone('sacrum'));

    const ligMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xf4eee5, roughness: 0.44 });
    const ligSpecs = [
      [vec(lm.psisRight), vec(lm.sacralCrestRight)],
      [new THREE.Vector3(-0.052, 0.902, 0.022), new THREE.Vector3(-0.025, 0.896, 0.021)],
      [new THREE.Vector3(-0.051, 0.884, 0.023), vec(lm.cleftRight)],
      [new THREE.Vector3(-0.049, 0.862, 0.024), new THREE.Vector3(-0.028, 0.846, 0.022)],
    ];
    const ligMeshes = ligSpecs.map((pts) => {
      const built = buildCenteredTube(pts, 12, 0.0055, 8);
      const m = new THREE.Mesh(built.geometry, ligMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_lax_ligament';
      anatomy.add(m);
      return m;
    });

    const strainMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
    });
    const strainDot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 14, 12), strainMat);
    strainDot.position.copy(vec(lm.psisRight));
    strainDot.userData.inspectId = 'prolo_enthesis';
    anatomy.add(strainDot);

    const needle = this.createProloNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.045, 0.895, 0.016);
    const dir = new THREE.Vector3(-0.45, 0.35, -0.82);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const tighten = isTreated ? smoothstep(0.15, 0.9, progress) : 0;
        const radial = isTreated ? 0.85 + 0.45 * tighten : 0.7;
        ligMeshes.forEach((m) => m.scale.set(1, radial, radial));

        strainDot.visible = !isTreated || tighten < 0.75;
        strainMat.opacity = isTreated ? (1 - tighten) * 0.68 : 0.65 + 0.2 * Math.sin(elapsed * 3.5);
        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 3. KNEE MEDIAL COLLATERAL LIGAMENT / PES ANSERINUS (膝内侧副韧带)
  // =========================================================================
  private buildKneeMclDiorama(): ProloDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    const scale = 16.5;
    const mclCenter: readonly [number, number, number] = [-0.056, 0.405, 0.064];
    const { root, anatomy } = this.wrapCtRegion(mclCenter, scale);

    anatomy.add(this.cloneBone('femur_r'), this.cloneBone('tibia_r'), this.cloneBone('fibula_r'));

    const ligMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xf4eee5, roughness: 0.42 });
    const mclPaths = [
      [new THREE.Vector3(-0.034, 0.437, 0.062), new THREE.Vector3(-0.036, 0.408, 0.062), new THREE.Vector3(-0.042, 0.372, 0.061)],
      [new THREE.Vector3(-0.035, 0.435, 0.070), new THREE.Vector3(-0.037, 0.408, 0.070), new THREE.Vector3(-0.043, 0.374, 0.068)],
    ];
    const mclMeshes = mclPaths.map((pts) => {
      const built = buildCenteredTube(pts, 16, 0.0046, 8);
      const m = new THREE.Mesh(built.geometry, ligMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_lax_ligament';
      anatomy.add(m);
      return m;
    });

    const strainMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
    });
    const strainDot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 14, 12), strainMat);
    strainDot.position.set(-0.035, 0.436, 0.066);
    strainDot.userData.inspectId = 'prolo_enthesis';
    anatomy.add(strainDot);

    const needle = this.createProloNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.033, 0.436, 0.066);
    const dir = new THREE.Vector3(0.88, 0.32, 0.35);
    void lm;

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const tighten = isTreated ? smoothstep(0.15, 0.9, progress) : 0;
        const rad = isTreated ? 0.82 + 0.48 * tighten : 0.7;
        mclMeshes.forEach((m) => m.scale.set(rad, 1, rad));

        strainDot.visible = !isTreated || tighten < 0.75;
        strainMat.opacity = isTreated ? (1 - tighten) * 0.68 : 0.65 + 0.2 * Math.sin(elapsed * 3.5);
        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 4. LUMBAR INTERSPINOUS & FACET CAPSULE LIGAMENTS (腰椎韧带劳损)
  // =========================================================================
  private buildLumbarLigamentDiorama(): ProloDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.lumbar;
    const scale = 15.0;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('lumbar_l4'), this.cloneBone('lumbar_l5'), this.cloneBone('sacrum'));

    const ligMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xf4eee5, roughness: 0.44 });
    const ligSpecs = [
      // Posterior supraspinous / interspinous tension band along L4 -> L5 -> S1
      [new THREE.Vector3(0, 0.962, 0.033), new THREE.Vector3(0, 0.938, 0.030), new THREE.Vector3(0.005, 0.895, 0.016)],
      // Right & left facet capsule ligaments
      [new THREE.Vector3(-0.024, 0.962, 0.060), vec(lm.facetRightL4L5), new THREE.Vector3(-0.024, 0.936, 0.058)],
    ];
    const ligMeshes = ligSpecs.map((pts) => {
      const built = buildCenteredTube(pts, 14, 0.0052, 8);
      const m = new THREE.Mesh(built.geometry, ligMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_lax_ligament';
      anatomy.add(m);
      return m;
    });

    const strainMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
    });
    const strainDot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 12), strainMat);
    strainDot.position.copy(vec(lm.facetRightL4L5));
    strainDot.userData.inspectId = 'prolo_enthesis';
    anatomy.add(strainDot);

    const needle = this.createProloNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.018, 0.948, 0.048);
    const dir = new THREE.Vector3(-0.45, 0.35, -0.82);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const tighten = isTreated ? smoothstep(0.15, 0.9, progress) : 0;
        const rad = isTreated ? 0.85 + 0.45 * tighten : 0.72;
        ligMeshes.forEach((m) => m.scale.set(rad, 1, rad));

        strainDot.visible = !isTreated || tighten < 0.75;
        strainMat.opacity = isTreated ? (1 - tighten) * 0.68 : 0.65 + 0.2 * Math.sin(elapsed * 3.5);
        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 5. PLANTAR FASCIA CALCANEAL ENTHESIS (足底筋膜跟骨止点劳损)
  // =========================================================================
  private buildPlantarEnthesisDiorama(): ProloDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 17.5;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(
      this.cloneBone('tibia_r'),
      this.cloneBone('fibula_r'),
      this.cloneBone('talus_r'),
      this.cloneBone('calcaneus_r')
    );

    const fasciaMat = new THREE.MeshStandardMaterial({ map: this.ligTex, color: 0xf4eee5, roughness: 0.44 });
    const slips = [lm.plantarDistalMed, lm.plantarDistalMid, lm.plantarDistalLat].map((dist) => {
      const built = buildCenteredTube([vec(lm.calcaneusPlantarOrigin), vec(dist)], 14, 0.005, 8);
      const m = new THREE.Mesh(built.geometry, fasciaMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'prolo_lax_ligament';
      anatomy.add(m);
      return m;
    });

    const strainMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.78,
    });
    const strainDot = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 14, 12), strainMat);
    strainDot.position.copy(vec(lm.calcaneusPlantarOrigin));
    strainDot.userData.inspectId = 'prolo_enthesis';
    anatomy.add(strainDot);

    const needle = this.createProloNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(lm.calcaneusPlantarOrigin[0] + 0.004, lm.calcaneusPlantarOrigin[1] - 0.002, lm.calcaneusPlantarOrigin[2] + 0.006);
    const dir = new THREE.Vector3(0.85, -0.35, 0.38);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const tighten = isTreated ? smoothstep(0.15, 0.9, progress) : 0;
        const rad = isTreated ? 0.85 + 0.45 * tighten : 0.72;
        slips.forEach((m) => m.scale.set(rad, rad, 1));

        strainDot.visible = !isTreated || tighten < 0.75;
        strainMat.opacity = isTreated ? (1 - tighten) * 0.72 : 0.65 + 0.22 * Math.sin(elapsed * 3.5);
        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 6. SUPERFICIAL PERONEAL NERVE ENTRAPMENT — 5% PIT HYDRODISSECTION
  // =========================================================================
  private buildPitNerveDiorama(): ProloDioramaHandle {
    const scale = 15.0;
    const nerveCenter: readonly [number, number, number] = [-0.095, 0.145, 0.058];
    const { root, anatomy } = this.wrapCtRegion(nerveCenter, scale);

    anatomy.add(this.cloneBone('tibia_r'), this.cloneBone('fibula_r'), this.cloneBone('talus_r'));

    // Golden superficial peroneal nerve emerging laterally over distal third of fibula
    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      roughness: 0.28,
    });
    const nervePts = [
      new THREE.Vector3(-0.114, 0.235, 0.056),
      new THREE.Vector3(-0.118, 0.175, 0.062),
      new THREE.Vector3(-0.116, 0.125, 0.068),
      new THREE.Vector3(-0.106, 0.068, 0.078),
    ];
    const nerveBuilt = buildCenteredTube(nervePts, 20, 0.0028, 8);
    const nerveMesh = new THREE.Mesh(nerveBuilt.geometry, nerveMat);
    nerveMesh.position.copy(nerveBuilt.center);
    nerveMesh.userData.inspectId = 'pit_nerve_trunk';
    anatomy.add(nerveMesh);

    // Constricting crural fascia ring (lifts laterally off the nerve during 5% hydrodissection)
    const scarMat = new THREE.MeshStandardMaterial({
      map: this.scarTex,
      color: 0xedeae4,
      roughness: 0.88,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    const fasciaRing = new THREE.Mesh(new THREE.TorusGeometry(0.0065, 0.0018, 8, 18), scarMat);
    fasciaRing.position.set(-0.118, 0.165, 0.064);
    fasciaRing.rotation.set(Math.PI / 2, 0.2, 0);
    fasciaRing.userData.inspectId = 'pit_fascia_ring';
    anatomy.add(fasciaRing);

    // Translucent aqua 5% dextrose hydrodissection pillow lifting fascia cleanly off nerve
    const hydroMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.62,
      roughness: 0.1,
      depthWrite: false,
    });
    const hydroGel = new THREE.Mesh(new THREE.SphereGeometry(0.013, 18, 14), hydroMat);
    hydroGel.scale.set(0.45, 1.35, 0.95);
    hydroGel.position.set(-0.120, 0.165, 0.064);
    hydroGel.userData.inspectId = 'pit_hydrodissection';
    anatomy.add(hydroGel);

    // Red TRPV1 pain flare on untreated trapped nerve
    const trpvMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.78,
    });
    const trpvGlow = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 14, 12), trpvMat);
    trpvGlow.position.set(-0.118, 0.165, 0.064);
    anatomy.add(trpvGlow);

    const needle = this.createProloNeedleAssembly(scale, true);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.123, 0.165, 0.068);
    const dir = new THREE.Vector3(-0.88, 0.32, 0.36);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const hydro = isTreated ? smoothstep(0.15, 0.85, progress) : 0;

        fasciaRing.position.x = -0.118 - hydro * 0.006;
        hydroGel.visible = isTreated && hydro > 0.04;
        hydroGel.scale.set(0.45 * (0.4 + 0.6 * hydro), 1.35 * (0.4 + 0.6 * hydro), 0.95 * (0.4 + 0.6 * hydro));
        hydroMat.opacity = isTreated ? hydro * 0.62 : 0;

        trpvGlow.visible = !isTreated || hydro < 0.7;
        trpvMat.opacity = isTreated ? (1 - hydro) * 0.72 : 0.65 + 0.25 * Math.sin(elapsed * 5.0);
        nerveMat.emissive.lerpColors(new THREE.Color(0xdc2626), new THREE.Color(0x0ea5e9), hydro);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  public update(
    id: ProloSiteId,
    progress: number,
    showNeedle: boolean,
    mode: InterventionMode,
    elapsed: number
  ): void {
    this.lastId = id;
    this.lastProgress = progress;
    this.lastNeedle = showNeedle;
    this.lastMode = mode;

    (Object.keys(this.dioramas) as ProloSiteId[]).forEach((k) => {
      const handle = this.dioramas[k];
      if (!handle) return;
      const active = k === id;
      handle.group.visible = active;
      if (active) {
        handle.update(progress, showNeedle, mode, elapsed);
      }
    });
  }
}
