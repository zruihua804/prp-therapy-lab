import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { SteroidSiteId } from '../../data/steroidData';
import { buildCenteredTube, buildFusiformLoftGeometry } from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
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

interface SteroidDioramaHandle {
  group: THREE.Group;
  update: (progress: number, showNeedle: boolean, mode: InterventionMode, elapsed: number) => void;
}

/**
 * Steroid Chapter 3: 6 Clinical Anti-Inflammatory Split-Screen Dioramas
 * (PTT Tenosynovitis, De Quervain Wrist, Subacromial Bursitis, Knee Synovitis,
 *  Morton's Neuroma in full CT foot, Greater Trochanteric Bursitis).
 */
export class SteroidSitesScene {
  public readonly group = new THREE.Group();
  private dioramas: Partial<Record<SteroidSiteId, SteroidDioramaHandle>> = {};
  private boneMeshes: Record<string, THREE.Mesh> = {};

  private boneTex: THREE.CanvasTexture;
  private tendonTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;
  private boneMat: THREE.MeshStandardMaterial;

  private lastId: SteroidSiteId = 'ptt_tenosynovitis';
  private lastProgress = 0.65;
  private lastNeedle = true;
  private lastMode: InterventionMode = 'treated';

  constructor() {
    this.boneTex = createBoneTexture();
    this.tendonTex = createFibrousTexture('#ebe4d8', '#ffffff', 48, 0.035);
    this.glowTex = createGlowSpriteTexture('#fef3c7', '#fb7185');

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

        this.dioramas.ptt_tenosynovitis = this.buildPttDiorama();
        this.dioramas.de_quervain = this.buildDeQuervainDiorama();
        this.dioramas.subacromial_bursitis = this.buildSubacromialBursitisDiorama();
        this.dioramas.knee_synovitis = this.buildKneeSynovitisDiorama();
        this.dioramas.morton_neuroma = this.buildMortonNeuromaDiorama();
        this.dioramas.trochanteric_bursitis = this.buildTrochantericBursitisDiorama();

        Object.values(this.dioramas).forEach((d) => {
          if (d) this.group.add(d.group);
        });

        this.update(this.lastId, this.lastProgress, this.lastNeedle, this.lastMode, 0);
      },
      undefined,
      (err) => {
        console.error('Failed to load prp-anatomy.glb for Steroid sites:', err);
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

  private createSteroidNeedleAssembly(scaleFactor: number): {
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
      new THREE.CylinderGeometry(0.016, 0.011, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.14 })
    );
    shaft.position.y = 0.7;
    needleGroup.add(shaft);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.038, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.3 })
    );
    hub.position.y = 1.48;
    needleGroup.add(hub);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.68, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.45, roughness: 0.12 })
    );
    barrel.position.y = 1.9;
    needleGroup.add(barrel);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(0.32, 0.32, 1);
    needleGroup.add(halo);
    root.add(needleGroup);

    const droplets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.024, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.72 }),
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

      const approach = 1 - smoothstep(0.05, 0.38, progress);
      const normDir = dirWorld.clone().normalize();
      needleGroup.quaternion.setFromUnitVectors(up, normDir);
      root.position.copy(targetLocal);
      needleGroup.position.copy(normDir).multiplyScalar(approach * 0.78);

      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + elapsed * 0.9;
        const r = 0.03 + smoothstep(0.15, 0.85, progress) * (0.14 + (i % 3) * 0.04);
        dummy.position.set(Math.cos(a) * r, Math.sin(elapsed * 2 + i) * 0.03, Math.sin(a) * r);
        dummy.scale.setScalar(mode === 'treated' && progress > 0.14 ? 0.6 + progress * 0.4 : 0.001);
        dummy.updateMatrix();
        droplets.setMatrixAt(i, dummy.matrix);
      }
      droplets.instanceMatrix.needsUpdate = true;
    };

    return { root, droplets, updateNeedle };
  }

  // 1. POSTERIOR TIBIAL TENDON TENOSYNOVITIS (胫后肌腱腱鞘炎 — Full CT Foot & Ankle)
  private buildPttDiorama(): SteroidDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 14.5;
    const { root, anatomy } = this.wrapCtRegion(lm.footCenter, scale);

    anatomy.add(
      this.cloneBone('tibia_r'),
      this.cloneBone('fibula_r'),
      this.cloneBone('talus_r'),
      this.cloneBone('calcaneus_r'),
      this.cloneBone('foot_distal_r')
    );

    const pttCurve = new THREE.CatmullRomCurve3([vec(lm.pttProx), vec(lm.pttMid), vec(lm.navicularTuberosity)]);
    const pttBuilt = buildFusiformLoftGeometry(pttCurve, { baseRadius: 0.0048, widthScale: 1.15, thicknessScale: 0.85 });
    const ptt = new THREE.Mesh(
      pttBuilt.geometry,
      new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf4eee5, roughness: 0.4 })
    );
    ptt.position.copy(pttBuilt.center);
    ptt.userData.inspectId = 'steroid_ptt_tendon';
    anatomy.add(ptt);

    const sheathBuilt = buildCenteredTube(
      [pttCurve.getPoint(0.2), pttCurve.getPoint(0.48), pttCurve.getPoint(0.75), pttCurve.getPoint(0.95)],
      18,
      0.0094,
      10
    );
    const sheathMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.62,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    });
    const sheath = new THREE.Mesh(sheathBuilt.geometry, sheathMat);
    sheath.position.copy(sheathBuilt.center);
    sheath.userData.inspectId = 'steroid_sheath_inflammation';
    anatomy.add(sheath);

    const needle = this.createSteroidNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = vec(lm.pttMid).add(new THREE.Vector3(0.003, 0, -0.002));
    const dir = new THREE.Vector3(0.84, 0.36, -0.4);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const relief = isTreated ? smoothstep(0.18, 0.85, progress) : 0;

        const rScale = isTreated ? 1.05 - relief * 0.34 : 1.15 + 0.06 * Math.sin(elapsed * 3.8);
        sheath.scale.set(rScale, 1, rScale);
        sheathMat.color.setHex(isTreated && relief > 0.5 ? 0x38bdf8 : 0xef4444);
        sheathMat.emissive.setHex(isTreated && relief > 0.5 ? 0x0284c7 : 0xb91c1c);
        sheathMat.opacity = isTreated ? 0.64 - relief * 0.42 : 0.65 + 0.16 * Math.sin(elapsed * 3.8);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // 2. DE QUERVAIN TENOSYNOVITIS (桡骨茎突狭窄性腱鞘炎 — Full CT Wrist & Hand)
  private buildDeQuervainDiorama(): SteroidDioramaHandle {
    const w = PRP_ANATOMY_LANDMARKS.wrist;
    const scale = 19.5;
    const { root, anatomy } = this.wrapCtRegion(w.center, scale);

    anatomy.add(this.cloneBone('wrist_hand_r'));

    const radialDir = vec(w.radialDir);
    const pProx = vec(w.aplEpbProx).addScaledVector(radialDir, 0.002);
    const pMid = vec(w.radialStyloid).addScaledVector(radialDir, 0.0045);
    const pDist = vec(w.aplEpbDist).addScaledVector(radialDir, 0.0025);

    const tendMat = new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf4eee5, roughness: 0.42 });
    const aplBuilt = buildCenteredTube([pProx, pMid, pDist], 16, 0.0026, 8);
    const aplMesh = new THREE.Mesh(aplBuilt.geometry, tendMat);
    aplMesh.position.copy(aplBuilt.center);
    anatomy.add(aplMesh);

    const epbBuilt = buildCenteredTube(
      [
        pProx.clone().add(new THREE.Vector3(0, 0, -0.004)),
        pMid.clone().add(new THREE.Vector3(0, 0, -0.004)),
        pDist.clone().add(new THREE.Vector3(0, 0, -0.004)),
      ],
      16,
      0.0022,
      8
    );
    const epbMesh = new THREE.Mesh(epbBuilt.geometry, tendMat);
    epbMesh.position.copy(epbBuilt.center);
    anatomy.add(epbMesh);

    // First extensor compartment synovial sheath over radial styloid
    const sheathMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.62,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    });
    const sheathBuilt = buildCenteredTube([pProx.clone().lerp(pMid, 0.35), pMid, pMid.clone().lerp(pDist, 0.45)], 14, 0.0068, 10);
    const sheath = new THREE.Mesh(sheathBuilt.geometry, sheathMat);
    sheath.position.copy(sheathBuilt.center);
    sheath.userData.inspectId = 'steroid_sheath_inflammation';
    anatomy.add(sheath);

    const needle = this.createSteroidNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = pMid.clone().addScaledVector(radialDir, 0.003);
    const dir = radialDir.clone().multiplyScalar(0.86).add(new THREE.Vector3(0, 0.42, 0.28)).normalize();

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const relief = isTreated ? smoothstep(0.18, 0.85, progress) : 0;

        const rScale = isTreated ? 1.05 - relief * 0.36 : 1.15 + 0.06 * Math.sin(elapsed * 3.8);
        sheath.scale.set(rScale, 1, rScale);
        sheathMat.color.setHex(isTreated && relief > 0.5 ? 0x38bdf8 : 0xef4444);
        sheathMat.emissive.setHex(isTreated && relief > 0.5 ? 0x0284c7 : 0xb91c1c);
        sheathMat.opacity = isTreated ? 0.65 - relief * 0.45 : 0.66 + 0.16 * Math.sin(elapsed * 3.8);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // 3. SUBACROMIAL BURSITIS (肩峰下滑囊炎)
  private buildSubacromialBursitisDiorama(): SteroidDioramaHandle {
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

    const cuff = this.cloneBone(
      'supraspinatus_r_torn',
      new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf4eee6, roughness: 0.46 })
    );
    anatomy.add(cuff);

    const bursaMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const bursa = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 14), bursaMat);
    bursa.scale.set(1.22, 0.36, 1.0);
    bursa.position.set(-0.166, 1.351, 0.068);
    bursa.userData.inspectId = 'steroid_sheath_inflammation';
    anatomy.add(bursa);

    const needle = this.createSteroidNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.172, 1.352, 0.072);
    const dir = new THREE.Vector3(-0.78, 0.42, 0.45);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const relief = isTreated ? smoothstep(0.18, 0.85, progress) : 0;

        bursa.scale.set(1.22, isTreated ? 0.36 - relief * 0.2 : 0.42 + 0.04 * Math.sin(elapsed * 3.8), 1.0);
        bursaMat.color.setHex(isTreated && relief > 0.5 ? 0x38bdf8 : 0xef4444);
        bursaMat.emissive.setHex(isTreated && relief > 0.5 ? 0x0284c7 : 0xb91c1c);
        bursaMat.opacity = isTreated ? 0.72 - relief * 0.48 : 0.72 + 0.16 * Math.sin(elapsed * 3.8);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // 4. KNEE SYNOVITIS (膝关节急性滑膜炎/积液)
  private buildKneeSynovitisDiorama(): SteroidDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    const scale = 17.5;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('femur_r'), this.cloneBone('tibia_r'), this.cloneBone('fibula_r'));

    const cartMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.25, clearcoat: 0.65 });
    anatomy.add(this.cloneBone('cartilage_femur_r', cartMat), this.cloneBone('cartilage_tibia_r', cartMat));

    const synMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.62,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const synPillow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), synMat);
    synPillow.scale.set(1.18, 0.3, 0.92);
    synPillow.position.set(lm.center[0], lm.center[1] - 0.001, lm.center[2] + 0.006);
    synPillow.userData.inspectId = 'steroid_sheath_inflammation';
    anatomy.add(synPillow);

    const needle = this.createSteroidNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(lm.medPlateauCenter[0] + 0.004, lm.medPlateauCenter[1] + 0.004, lm.medPlateauCenter[2] + 0.015);
    const dir = new THREE.Vector3(0.45, 0.45, 0.77);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const relief = isTreated ? smoothstep(0.18, 0.85, progress) : 0;

        synPillow.scale.set(1.18, isTreated ? 0.3 - relief * 0.16 : 0.36 + 0.03 * Math.sin(elapsed * 3.6), 0.92);
        synMat.color.setHex(isTreated && relief > 0.5 ? 0x38bdf8 : 0xef4444);
        synMat.emissive.setHex(isTreated && relief > 0.5 ? 0x0284c7 : 0xb91c1c);
        synMat.opacity = isTreated ? 0.62 - relief * 0.44 : 0.64 + 0.16 * Math.sin(elapsed * 3.6);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // 5. MORTON'S NEUROMA (莫顿神经瘤 — Complete CT Foot 3rd–4th Webspace)
  private buildMortonNeuromaDiorama(): SteroidDioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 19.0;
    const focusCenter: readonly [number, number, number] = [lm.forefootCenter[0], lm.forefootCenter[1] + 0.005, lm.forefootCenter[2] - 0.01];
    const { root, anatomy } = this.wrapCtRegion(focusCenter, scale);

    anatomy.add(this.cloneBone('talus_r'), this.cloneBone('calcaneus_r'), this.cloneBone('foot_distal_r'));

    const webCenter = vec(lm.mortonWeb34);
    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const nerveTrunk = buildCenteredTube(
      [
        webCenter.clone().add(new THREE.Vector3(0.006, 0.001, -0.055)),
        webCenter.clone().add(new THREE.Vector3(0.002, 0.0, -0.025)),
        webCenter,
      ],
      14,
      0.0016,
      7
    );
    const nMesh = new THREE.Mesh(nerveTrunk.geometry, nerveMat);
    nMesh.position.copy(nerveTrunk.center);
    anatomy.add(nMesh);

    [vec(lm.metatarsal3Head), vec(lm.metatarsal4Head)].forEach((mh) => {
      const br = buildCenteredTube([webCenter, mh.clone().add(new THREE.Vector3(0, -0.003, 0.024))], 10, 0.0012, 6);
      const bm = new THREE.Mesh(br.geometry, nerveMat);
      bm.position.copy(br.center);
      anatomy.add(bm);
    });

    // Inflamed fusiform Morton's Neuroma swollen nodule in 3rd–4th intermetatarsal webspace
    const neuromaMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.88,
      roughness: 0.25,
    });
    const neuroma = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 18, 14), neuromaMat);
    neuroma.scale.set(0.85, 0.68, 1.55);
    neuroma.position.copy(webCenter);
    neuroma.userData.inspectId = 'steroid_morton_neuroma';
    anatomy.add(neuroma);

    const needle = this.createSteroidNeedleAssembly(scale);
    anatomy.add(needle.root);

    // Dorsal 3rd webspace ultrasound-guided approach
    const targetPt = webCenter.clone().add(new THREE.Vector3(0, 0.004, 0));
    const dir = new THREE.Vector3(-0.18, 0.94, 0.28);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const relief = isTreated ? smoothstep(0.18, 0.85, progress) : 0;

        const sw = isTreated ? 1.0 - relief * 0.42 : 1.05 + 0.08 * Math.sin(elapsed * 4.0);
        neuroma.scale.set(0.85 * sw, 0.68 * sw, 1.55 * (isTreated ? 1 - relief * 0.22 : 1.04));
        neuromaMat.color.setHex(isTreated && relief > 0.5 ? 0xfbbf24 : 0xef4444);
        neuromaMat.emissive.setHex(isTreated && relief > 0.5 ? 0xd97706 : 0xdc2626);
        neuromaMat.opacity = isTreated ? 0.88 - relief * 0.35 : 0.85 + 0.14 * Math.sin(elapsed * 4.0);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  // 6. GREATER TROCHANTERIC BURSITIS (股骨大转子滑囊炎)
  private buildTrochantericBursitisDiorama(): SteroidDioramaHandle {
    const gtCenter: readonly [number, number, number] = [-0.128, 0.795, 0.086];
    const scale = 11.5;
    const { root, anatomy } = this.wrapCtRegion(gtCenter, scale);

    anatomy.add(this.cloneBone('pelvis_r'), this.cloneBone('femur_r'));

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
    const itMesh = new THREE.Mesh(
      itGeom.geometry,
      new THREE.MeshStandardMaterial({
        map: this.tendonTex,
        color: 0xf1ebe2,
        roughness: 0.44,
        transparent: true,
        opacity: 0.74,
      })
    );
    itMesh.position.copy(itGeom.center);
    anatomy.add(itMesh);

    const bursaMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });
    const bursa = new THREE.Mesh(new THREE.SphereGeometry(0.023, 20, 14), bursaMat);
    bursa.scale.set(0.32, 1.35, 1.12);
    bursa.position.set(-0.151, 0.795, 0.086);
    bursa.userData.inspectId = 'steroid_sheath_inflammation';
    anatomy.add(bursa);

    const needle = this.createSteroidNeedleAssembly(scale);
    anatomy.add(needle.root);

    const targetPt = new THREE.Vector3(-0.154, 0.8, 0.094);
    const dir = new THREE.Vector3(-0.84, 0.3, 0.45);

    return {
      group: root,
      update: (progress, showNeedle, mode, elapsed) => {
        const isTreated = mode === 'treated';
        const relief = isTreated ? smoothstep(0.18, 0.85, progress) : 0;

        bursa.scale.set(isTreated ? 0.32 - relief * 0.17 : 0.36 + 0.03 * Math.sin(elapsed * 3.8), 1.35, 1.12);
        bursaMat.color.setHex(isTreated && relief > 0.5 ? 0x38bdf8 : 0xef4444);
        bursaMat.emissive.setHex(isTreated && relief > 0.5 ? 0x0284c7 : 0xb91c1c);
        bursaMat.opacity = isTreated ? 0.74 - relief * 0.48 : 0.74 + 0.16 * Math.sin(elapsed * 3.8);

        needle.updateNeedle(progress, showNeedle, mode, targetPt, dir, elapsed);
      },
    };
  }

  public update(
    id: SteroidSiteId,
    progress: number,
    showNeedle: boolean,
    mode: InterventionMode,
    elapsed: number
  ): void {
    this.lastId = id;
    this.lastProgress = progress;
    this.lastNeedle = showNeedle;
    this.lastMode = mode;

    (Object.keys(this.dioramas) as SteroidSiteId[]).forEach((k) => {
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
