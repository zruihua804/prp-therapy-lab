import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { HaIndicationId } from '../../data/haData';
import { buildCenteredTube, buildFusiformLoftGeometry } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createNaturalMuscleTexture,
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

interface HaDioramaHandle {
  group: THREE.Group;
  update: (repair: number, showNeedle: boolean, mode: InterventionMode, elapsed: number) => void;
}

/**
 * HA Chapter 3: 6 Real CT-Anchored Clinical HA Injection Dioramas with Split-Screen Comparison
 * (Intra-articular Knee & Ankle, Subacromial Bursa, Greater Trochanter Bursa, Peritendinous & Periligamentous).
 */
export class HaIndicationsScene {
  public readonly group = new THREE.Group();
  private dioramas: Partial<Record<HaIndicationId, HaDioramaHandle>> = {};
  private boneMeshes: Record<string, THREE.Mesh> = {};

  private boneTex: THREE.CanvasTexture;
  private tendonTex: THREE.CanvasTexture;
  private muscleTex: THREE.CanvasTexture;
  private scarTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;

  private boneMat: THREE.MeshStandardMaterial;
  private cartilageMat: THREE.MeshPhysicalMaterial;

  private lastId: HaIndicationId = 'knee_ia';
  private lastRepair = 0.62;
  private lastNeedle = true;
  private lastMode: InterventionMode = 'treated';

  constructor() {
    this.boneTex = createBoneTexture();
    this.tendonTex = createFibrousTexture('#ebe4d8', '#ffffff', 46, 0.035);
    this.muscleTex = createNaturalMuscleTexture();
    this.scarTex = createScarTexture();
    this.glowTex = createGlowSpriteTexture('#e0e7ff', '#8b5cf6');

    this.boneMat = new THREE.MeshStandardMaterial({
      map: this.boneTex,
      color: 0xeae1cf,
      roughness: 0.52,
      metalness: 0.04,
    });
    this.cartilageMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.14,
      roughness: 0.14,
      clearcoat: 0.72,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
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

        this.dioramas.knee_ia = this.buildKneeIaDiorama();
        this.dioramas.ankle_ia = this.buildAnkleIaDiorama();
        this.dioramas.subacromial_bursa = this.buildSubacromialBursaDiorama();
        this.dioramas.trochanteric_bursa = this.buildTrochantericBursaDiorama();
        this.dioramas.peritendinous = this.buildPeritendinousDiorama();
        this.dioramas.periligamentous = this.buildPeriligamentousDiorama();

        Object.values(this.dioramas).forEach((d) => {
          if (d) this.group.add(d.group);
        });

        this.update(this.lastId, this.lastRepair, this.lastNeedle, this.lastMode, 0);
      },
      undefined,
      (err) => {
        console.error('Failed to load prp-anatomy.glb for HA indications:', err);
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

  private createScarMaterial(): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map: this.scarTex,
      color: 0xeceae4,
      roughness: 0.96,
      metalness: 0.0,
    });
  }

  private createHaGelMaterial(): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      color: 0xa78bfa,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.65,
      roughness: 0.1,
      clearcoat: 0.9,
      depthWrite: false,
    });
  }

  private createHaNeedleAssembly(scaleFactor: number): {
    root: THREE.Group;
    droplets: THREE.InstancedMesh;
    updateNeedle: (
      repair: number,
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
      new THREE.CylinderGeometry(0.016, 0.011, 1.45, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.15 })
    );
    shaft.position.y = 0.725;
    needleGroup.add(shaft);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.04, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.3 })
    );
    hub.position.y = 1.52;
    needleGroup.add(hub);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.72, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xe0e7ff, transparent: true, opacity: 0.4, roughness: 0.1 })
    );
    barrel.position.y = 1.97;
    needleGroup.add(barrel);

    const gelFluid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.56, 14),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x6d28d9, emissiveIntensity: 0.5 })
    );
    gelFluid.position.y = 1.92;
    needleGroup.add(gelFluid);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xa78bfa,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(0.32, 0.32, 1);
    needleGroup.add(halo);
    root.add(needleGroup);

    const droplets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x7c3aed, emissiveIntensity: 0.75 }),
      14
    );
    root.add(droplets);

    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);

    const updateNeedle = (
      repair: number,
      show: boolean,
      mode: InterventionMode,
      targetLocal: THREE.Vector3,
      dirWorld: THREE.Vector3,
      elapsed: number
    ) => {
      const active = show && mode === 'treated';
      needleGroup.visible = active;
      droplets.visible = mode === 'treated' && repair > 0.25;
      if (!active && !droplets.visible) return;

      const approach = 1 - smoothstep(0.1, 0.45, repair);
      const normDir = dirWorld.clone().normalize();
      needleGroup.quaternion.setFromUnitVectors(up, normDir);
      root.position.copy(targetLocal);
      needleGroup.position.copy(normDir).multiplyScalar(approach * 0.85);

      const injectWindow = smoothstep(0.28, 0.65, repair) * (1 - 0.35 * smoothstep(0.8, 1.0, repair));
      (halo.material as THREE.SpriteMaterial).opacity = injectWindow * 0.75;

      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + elapsed * 0.9;
        const r = 0.05 + smoothstep(0.3, 0.9, repair) * (0.14 + (i % 3) * 0.05);
        dummy.position.set(
          Math.cos(a) * r,
          Math.sin(elapsed * 2 + i) * 0.04,
          Math.sin(a) * r
        );
        dummy.scale.setScalar(mode === 'treated' && repair > 0.28 ? 0.65 + smoothstep(0.3, 0.7, repair) * 0.45 : 0.001);
        dummy.updateMatrix();
        droplets.setMatrixAt(i, dummy.matrix);
      }
      droplets.instanceMatrix.needsUpdate = true;
    };

    return { root, droplets, updateNeedle };
  }

  // =========================================================================
  // 1. KNEE INTRA-ARTICULAR HA (膝关节腔内注射)
  // =========================================================================
  private buildKneeIaDiorama(): HaDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    const scale = 17.5;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('femur_r'));
    anatomy.add(this.cloneBone('tibia_r'));
    anatomy.add(this.cloneBone('fibula_r'));

    const femCartMat = this.cartilageMat.clone();
    const tibCartMat = this.cartilageMat.clone();
    const femCart = this.cloneBone('cartilage_femur_r', femCartMat);
    femCart.userData.inspectId = 'ha_cartilage_film';
    const tibCart = this.cloneBone('cartilage_tibia_r', tibCartMat);
    tibCart.userData.inspectId = 'ha_cartilage_film';
    anatomy.add(femCart, tibCart);

    const gelMat = this.createHaGelMaterial();
    const gelCushion = new THREE.Mesh(new THREE.SphereGeometry(0.031, 24, 16), gelMat);
    gelCushion.scale.set(1.16, 0.22, 0.88);
    gelCushion.position.set(lm.center[0], lm.center[1] - 0.002, lm.center[2] + 0.005);
    gelCushion.userData.inspectId = 'ha_gel_cushion';
    anatomy.add(gelCushion);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0,
    });
    const hotspots = [lm.medPlateauCenter, lm.latPlateauCenter].map((pt) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.011, 14, 12), redMat.clone());
      m.scale.set(1.2, 0.32, 1.2);
      m.position.set(pt[0], pt[1] + 0.002, pt[2] + 0.004);
      m.userData.inspectId = 'target_lesion';
      anatomy.add(m);
      return m;
    });

    const needle = this.createHaNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(lm.medPlateauCenter[0] + 0.004, lm.medPlateauCenter[1] + 0.004, lm.medPlateauCenter[2] + 0.014);
    const dir = new THREE.Vector3(0.42, 0.45, 0.78);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const isHa = mode === 'treated';
        const spread = smoothstep(0.28, 0.88, repair);
        gelCushion.visible = isHa && spread > 0.03;
        gelCushion.scale.set(1.16 * (0.4 + 0.6 * spread), 0.22 * (0.5 + 0.5 * spread), 0.88 * (0.4 + 0.6 * spread));
        gelMat.opacity = isHa ? spread * 0.64 : 0;

        femCartMat.emissive.setHex(isHa ? 0x38bdf8 : 0xdc2626);
        femCartMat.emissiveIntensity = isHa ? 0.14 + spread * 0.22 : 0.28 + repair * 0.25;
        tibCartMat.emissive.copy(femCartMat.emissive);
        tibCartMat.emissiveIntensity = femCartMat.emissiveIntensity;

        hotspots.forEach((h, i) => {
          h.visible = !isHa || spread < 0.7;
          const m = h.material as THREE.MeshStandardMaterial;
          m.opacity = isHa ? (1 - spread) * 0.75 : 0.55 + 0.35 * Math.sin(elapsed * 3.8 + i);
        });

        needle.updateNeedle(repair, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 2. ANKLE INTRA-ARTICULAR HA (踝关节腔内注射)
  // =========================================================================
  private buildAnkleIaDiorama(): HaDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 20.0;
    const ankleCenter: readonly [number, number, number] = [-0.0754, 0.0642, 0.0648];
    const { root, anatomy } = this.wrapCtRegion(ankleCenter, scale);

    anatomy.add(
      this.cloneBone('tibia_r'),
      this.cloneBone('fibula_r'),
      this.cloneBone('talus_r'),
      this.cloneBone('calcaneus_r')
    );

    // Cushion sitting inside the anterior tibiotalar dome joint cleft
    const gelMat = this.createHaGelMaterial();
    const talarGel = new THREE.Mesh(new THREE.SphereGeometry(0.017, 20, 14), gelMat);
    talarGel.scale.set(1.05, 0.28, 1.15);
    talarGel.position.set(-0.0754, 0.0655, 0.0695);
    talarGel.userData.inspectId = 'ha_gel_cushion';
    anatomy.add(talarGel);

    const synovitisMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.75,
    });
    const synovitis = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), synovitisMat);
    synovitis.scale.set(0.95, 0.32, 0.8);
    synovitis.position.set(-0.0754, 0.066, 0.074);
    synovitis.userData.inspectId = 'target_lesion';
    anatomy.add(synovitis);

    const needle = this.createHaNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.072, 0.066, 0.078);
    const dir = new THREE.Vector3(0.25, 0.32, 0.91);
    void lm;

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const isHa = mode === 'treated';
        const spread = smoothstep(0.28, 0.88, repair);
        talarGel.visible = isHa && spread > 0.04;
        talarGel.scale.set(1.05 * (0.4 + 0.6 * spread), 0.28 * (0.5 + 0.5 * spread), 1.15 * (0.4 + 0.6 * spread));
        gelMat.opacity = isHa ? spread * 0.68 : 0;

        synovitis.visible = !isHa || spread < 0.75;
        synovitisMat.opacity = isHa ? (1 - spread) * 0.72 : 0.65 + 0.25 * Math.sin(elapsed * 3.5);

        needle.updateNeedle(repair, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 3. SUBACROMIAL BURSA HA (肩峰下滑囊注射)
  // =========================================================================
  private buildSubacromialBursaDiorama(): HaDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.shoulder;
    const scale = 15.0;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('scapula_r'), this.cloneBone('humerus_r'));

    const ghostClavMat = new THREE.MeshPhysicalMaterial({
      color: 0xeae1cf,
      transparent: true,
      opacity: 0.22,
      roughness: 0.45,
      depthWrite: false,
    });
    anatomy.add(this.cloneBone('clavicle_r', ghostClavMat));

    const cuffMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      color: 0xf4eee6,
      roughness: 0.46,
    });
    const cuff = this.cloneBone('supraspinatus_r_torn', cuffMat);
    cuff.userData.inspectId = 'ha_bursa_plane';
    anatomy.add(cuff);

    // Subacromial Bursa situated cleanly between acromion undersurface & supraspinatus tendon roof
    const gelMat = this.createHaGelMaterial();
    const bursaGel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 22, 16), gelMat);
    bursaGel.scale.set(1.25, 0.34, 1.05);
    bursaGel.position.set(-0.166, 1.351, 0.068);
    bursaGel.userData.inspectId = 'ha_gel_cushion';
    anatomy.add(bursaGel);

    // Untreated inflamed bursitis + chalky-white fibrous adhesion cords under acromion
    const redBursaMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.62,
      transparent: true,
      opacity: 0.82,
    });
    const redBursa = new THREE.Mesh(new THREE.SphereGeometry(0.017, 18, 12), redBursaMat);
    redBursa.scale.set(1.15, 0.28, 0.95);
    redBursa.position.set(-0.166, 1.351, 0.068);
    redBursa.userData.inspectId = 'target_lesion';
    anatomy.add(redBursa);

    const scarMat = this.createScarMaterial();
    const adhesionGroup = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * 0.0055;
      const pts = [
        new THREE.Vector3(-0.168 + dx, 1.344, 0.062 + (i % 2) * 0.008),
        new THREE.Vector3(-0.165 + dx, 1.351, 0.066),
        new THREE.Vector3(-0.162 + dx, 1.358, 0.060 + (i % 2) * 0.008),
      ];
      const built = buildCenteredTube(pts, 10, 0.0014, 6);
      const m = new THREE.Mesh(built.geometry, scarMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'ha_adhesion_band';
      adhesionGroup.add(m);
    }
    anatomy.add(adhesionGroup);

    const needle = this.createHaNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.172, 1.352, 0.072);
    const dir = new THREE.Vector3(-0.78, 0.42, 0.45);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const isHa = mode === 'treated';
        const spread = smoothstep(0.25, 0.85, repair);
        bursaGel.visible = isHa && spread > 0.03;
        bursaGel.scale.set(1.25 * (0.4 + 0.6 * spread), 0.34 * (0.45 + 0.55 * spread), 1.05 * (0.4 + 0.6 * spread));
        gelMat.opacity = isHa ? spread * 0.68 : 0;

        redBursa.visible = !isHa || spread < 0.72;
        redBursaMat.opacity = isHa ? (1 - spread) * 0.78 : 0.65 + 0.25 * Math.sin(elapsed * 3.5);

        adhesionGroup.visible = !isHa;
        if (!isHa) {
          const s = 0.25 + 0.75 * smoothstep(0.25, 0.9, repair);
          adhesionGroup.scale.setScalar(1);
          adhesionGroup.children.forEach((c) => c.scale.setScalar(s));
        }

        needle.updateNeedle(repair, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 4. TROCHANTERIC / PERIPHERAL BURSA HA (大转子 / 外周滑囊注射)
  // =========================================================================
  private buildTrochantericBursaDiorama(): HaDioramaHandle {
    const gtCenter: readonly [number, number, number] = [-0.128, 0.795, 0.086];
    const scale = 11.5;
    const { root, anatomy } = this.wrapCtRegion(gtCenter, scale);

    anatomy.add(this.cloneBone('pelvis_r'), this.cloneBone('femur_r'));

    // Iliotibial band sweeping vertically over the greater trochanter lateral facet
    const itCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.138, 0.935, 0.086),
      new THREE.Vector3(-0.153, 0.855, 0.087),
      new THREE.Vector3(-0.157, 0.795, 0.086),
      new THREE.Vector3(-0.151, 0.695, 0.084),
    ]);
    const itGeom = buildFusiformLoftGeometry(itCurve, {
      baseRadius: 0.009,
      widthScale: 0.48,
      thicknessScale: 2.1,
      profile: (t) => 0.75 + 0.28 * Math.sin(Math.PI * t),
    });
    const itMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      color: 0xf1ebe2,
      roughness: 0.44,
      transparent: true,
      opacity: 0.78,
    });
    const itMesh = new THREE.Mesh(itGeom.geometry, itMat);
    itMesh.position.copy(itGeom.center);
    anatomy.add(itMesh);

    // Greater Trochanteric Bursa sitting between lateral cortex (-0.1445) & IT band (-0.157)
    const gelMat = this.createHaGelMaterial();
    const troBursa = new THREE.Mesh(new THREE.SphereGeometry(0.021, 22, 16), gelMat);
    troBursa.scale.set(0.32, 1.35, 1.15);
    troBursa.position.set(-0.150, 0.795, 0.086);
    troBursa.userData.inspectId = 'ha_gel_cushion';
    anatomy.add(troBursa);

    const redBursaMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.82,
    });
    const redBursa = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 12), redBursaMat);
    redBursa.scale.set(0.28, 1.15, 0.95);
    redBursa.position.set(-0.150, 0.795, 0.086);
    redBursa.userData.inspectId = 'target_lesion';
    anatomy.add(redBursa);

    const scarMat = this.createScarMaterial();
    const adhesionGroup = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const dy = (i - 2) * 0.008;
      const pts = [
        new THREE.Vector3(-0.145, 0.795 + dy, 0.082 + (i % 2) * 0.008),
        new THREE.Vector3(-0.150, 0.795 + dy, 0.086),
        new THREE.Vector3(-0.155, 0.795 + dy, 0.084 + (i % 2) * 0.008),
      ];
      const built = buildCenteredTube(pts, 10, 0.0016, 6);
      const m = new THREE.Mesh(built.geometry, scarMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'ha_adhesion_band';
      adhesionGroup.add(m);
    }
    anatomy.add(adhesionGroup);

    const needle = this.createHaNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.152, 0.795, 0.09);
    const dir = new THREE.Vector3(-0.82, 0.32, 0.48);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const isHa = mode === 'treated';
        const spread = smoothstep(0.25, 0.86, repair);

        troBursa.visible = isHa && spread > 0.03;
        troBursa.scale.set(0.32 * (0.45 + 0.55 * spread), 1.35 * (0.4 + 0.6 * spread), 1.15 * (0.4 + 0.6 * spread));
        gelMat.opacity = isHa ? spread * 0.66 : 0;

        redBursa.visible = !isHa || spread < 0.7;
        redBursaMat.opacity = isHa ? (1 - spread) * 0.78 : 0.65 + 0.25 * Math.sin(elapsed * 3.5);

        adhesionGroup.visible = !isHa;
        if (!isHa) {
          const s = 0.25 + 0.75 * smoothstep(0.25, 0.9, repair);
          adhesionGroup.children.forEach((c) => c.scale.setScalar(s));
        }

        needle.updateNeedle(repair, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 5. PERITENDINOUS HA GLIDING SLEEVE (肌腱周围润滑防粘连)
  // =========================================================================
  private buildPeritendinousDiorama(): HaDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 12.0;
    const tendCenter: readonly [number, number, number] = [-0.076, 0.145, 0.025];
    const { root, anatomy } = this.wrapCtRegion(tendCenter, scale);

    anatomy.add(this.cloneBone('tibia_r'), this.cloneBone('fibula_r'), this.cloneBone('talus_r'), this.cloneBone('calcaneus_r'));

    // Intact gastrocnemius & Achilles tendon
    const muscleMat = new THREE.MeshStandardMaterial({ map: this.muscleTex, roughness: 0.56 });
    [lm.gastrocMedOrigin, lm.gastrocLatOrigin].forEach((orig) => {
      const mCurve = new THREE.CatmullRomCurve3([vec(orig), vec(lm.achillesProx)]);
      const belly = buildFusiformLoftGeometry(mCurve, { baseRadius: 0.017, widthScale: 1.35, thicknessScale: 0.85 });
      const m = new THREE.Mesh(belly.geometry, muscleMat);
      m.position.copy(belly.center);
      anatomy.add(m);
    });

    const achCurve = new THREE.CatmullRomCurve3([
      vec(lm.achillesProx),
      new THREE.Vector3(-0.077, 0.125, 0.021),
      vec(lm.achillesInsert),
    ]);
    const achLoft = buildFusiformLoftGeometry(achCurve, {
      baseRadius: 0.0095,
      widthScale: 1.25,
      thicknessScale: 0.78,
      profile: (t) => 1.15 - 0.32 * t,
    });
    const tendonMesh = new THREE.Mesh(
      achLoft.geometry,
      new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf4eee5, roughness: 0.4 })
    );
    tendonMesh.position.copy(achLoft.center);
    anatomy.add(tendonMesh);

    // Translucent sapphire-violet Peritendinous Paratenon Gliding Sleeve WRAPPING AROUND the tendon!
    const sleeveMat = this.createHaGelMaterial();
    const sleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.079, 0.168, 0.026),
      new THREE.Vector3(-0.077, 0.118, 0.021),
      new THREE.Vector3(-0.075, 0.068, 0.015),
    ]);
    const sleeveBuilt = buildCenteredTube(sleeveCurve.getPoints(10), 20, 0.0145, 16);
    const sleeveMesh = new THREE.Mesh(sleeveBuilt.geometry, sleeveMat);
    sleeveMesh.position.copy(sleeveBuilt.center);
    sleeveMesh.userData.inspectId = 'ha_gel_cushion';
    anatomy.add(sleeveMesh);

    // Untreated paratenon hyperemia + chalky-white fibrous adhesion bands wrapping/tethering exterior
    const redSheathMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const redSheath = new THREE.Mesh(sleeveBuilt.geometry.clone(), redSheathMat);
    redSheath.position.copy(sleeveBuilt.center);
    redSheath.userData.inspectId = 'target_lesion';
    anatomy.add(redSheath);

    const scarMat = this.createScarMaterial();
    const adhesionGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const y = 0.075 + i * 0.016;
      const pts = [
        new THREE.Vector3(-0.089, y, 0.016 + (i % 2) * 0.006),
        new THREE.Vector3(-0.077, y + 0.004, 0.008),
        new THREE.Vector3(-0.065, y - 0.003, 0.016 + ((i + 1) % 2) * 0.006),
      ];
      const built = buildCenteredTube(pts, 10, 0.0018, 6);
      const m = new THREE.Mesh(built.geometry, scarMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'ha_adhesion_band';
      adhesionGroup.add(m);
    }
    anatomy.add(adhesionGroup);

    const needle = this.createHaNeedleAssembly(scale);
    anatomy.add(needle.root);

    // Needle tip rests clearly in posterior peritendinous plane OUTSIDE tendon core!
    const targetPt = new THREE.Vector3(-0.088, 0.118, 0.012);
    const dir = new THREE.Vector3(-0.78, 0.25, -0.57);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const isHa = mode === 'treated';
        const spread = smoothstep(0.25, 0.85, repair);
        sleeveMesh.visible = isHa && spread > 0.03;
        const radial = 0.65 + 0.45 * spread;
        sleeveMesh.scale.set(radial, 0.4 + 0.6 * spread, radial);
        sleeveMat.opacity = isHa ? spread * 0.62 : 0;

        redSheath.visible = !isHa || spread < 0.72;
        redSheathMat.opacity = isHa ? (1 - spread) * 0.48 : 0.45 + 0.2 * Math.sin(elapsed * 3.5);

        adhesionGroup.visible = !isHa;
        if (!isHa) {
          const s = 0.25 + 0.75 * smoothstep(0.25, 0.9, repair);
          adhesionGroup.children.forEach((c) => c.scale.setScalar(s));
        }

        needle.updateNeedle(repair, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // =========================================================================
  // 6. PERILIGAMENTOUS HA ANTI-ADHESION (韧带周围润滑防粘连)
  // =========================================================================
  private buildPeriligamentousDiorama(): HaDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 20.0;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(
      this.cloneBone('tibia_r'),
      this.cloneBone('fibula_r'),
      this.cloneBone('talus_r'),
      this.cloneBone('calcaneus_r')
    );

    // Intact ATFL & CFL lateral ligaments
    const ligMat = new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf1ebe2, roughness: 0.42 });
    const atflPts = [vec(lm.atflOrigin), new THREE.Vector3(-0.098, 0.055, 0.071), vec(lm.atflInsert)];
    const atflBuilt = buildCenteredTube(atflPts, 14, 0.0048, 8);
    const atflMesh = new THREE.Mesh(atflBuilt.geometry, ligMat);
    atflMesh.position.copy(atflBuilt.center);
    anatomy.add(atflMesh);

    const cflPts = [vec(lm.cflOrigin), vec(lm.cflInsert)];
    const cflBuilt = buildCenteredTube(cflPts, 12, 0.0044, 8);
    const cflMesh = new THREE.Mesh(cflBuilt.geometry, ligMat);
    cflMesh.position.copy(cflBuilt.center);
    anatomy.add(cflMesh);

    // Superficial peri-ligamentous gliding HA gel film coating the ATFL/CFL fascial plane
    const gelMat = this.createHaGelMaterial();
    const periGel = new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 14), gelMat);
    periGel.scale.set(0.55, 0.85, 1.35);
    periGel.position.set(-0.102, 0.051, 0.066);
    periGel.userData.inspectId = 'ha_gel_cushion';
    anatomy.add(periGel);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.72,
    });
    const redPlane = new THREE.Mesh(new THREE.SphereGeometry(0.015, 16, 12), redMat);
    redPlane.scale.set(0.45, 0.75, 1.1);
    redPlane.position.set(-0.101, 0.051, 0.066);
    redPlane.userData.inspectId = 'target_lesion';
    anatomy.add(redPlane);

    const scarMat = this.createScarMaterial();
    const adhesionGroup = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const z = 0.058 + i * 0.0045;
      const pts = [
        new THREE.Vector3(-0.104, 0.060, z),
        new THREE.Vector3(-0.102, 0.052, z + 0.003),
        new THREE.Vector3(-0.098, 0.043, z),
      ];
      const built = buildCenteredTube(pts, 10, 0.0014, 6);
      const m = new THREE.Mesh(built.geometry, scarMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'ha_adhesion_band';
      adhesionGroup.add(m);
    }
    anatomy.add(adhesionGroup);

    const needle = this.createHaNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.104, 0.054, 0.072);
    const dir = new THREE.Vector3(-0.85, 0.35, 0.39);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const isHa = mode === 'treated';
        const spread = smoothstep(0.25, 0.85, repair);
        periGel.visible = isHa && spread > 0.03;
        periGel.scale.set(0.55 * (0.45 + 0.55 * spread), 0.85 * (0.4 + 0.6 * spread), 1.35 * (0.4 + 0.6 * spread));
        gelMat.opacity = isHa ? spread * 0.62 : 0;

        redPlane.visible = !isHa || spread < 0.72;
        redMat.opacity = isHa ? (1 - spread) * 0.68 : 0.6 + 0.25 * Math.sin(elapsed * 3.5);

        adhesionGroup.visible = !isHa;
        if (!isHa) {
          const s = 0.25 + 0.75 * smoothstep(0.25, 0.9, repair);
          adhesionGroup.children.forEach((c) => c.scale.setScalar(s));
        }

        needle.updateNeedle(repair, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  public update(
    id: HaIndicationId,
    repair: number,
    showNeedle: boolean,
    mode: InterventionMode,
    elapsed: number
  ): void {
    this.lastId = id;
    this.lastRepair = repair;
    this.lastNeedle = showNeedle;
    this.lastMode = mode;

    (Object.keys(this.dioramas) as HaIndicationId[]).forEach((k) => {
      const handle = this.dioramas[k];
      if (!handle) return;
      const active = k === id;
      handle.group.visible = active;
      if (active) {
        handle.update(repair, showNeedle, mode, elapsed);
      }
    });
  }
}
