import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRP_ANATOMY_LANDMARKS } from '../../anatomy/prpLandmarks';
import type { IndicationId } from '../../data/prpData';
import {
  buildCenteredTube,
  buildFusiformLoftGeometry,
  buildWedgeMeniscusGeometry,
} from '../anatomyGeometry';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createNaturalMuscleTexture,
  createScarTexture,
} from '../proceduralTextures';

export type InterventionMode = 'treated' | 'untreated';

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

interface DioramaHandle {
  group: THREE.Group;
  update: (repair: number, showNeedle: boolean, mode: InterventionMode, elapsed: number) => void;
}

export class IndicationsScene {
  public readonly group = new THREE.Group();
  private dioramas: Partial<Record<IndicationId, DioramaHandle>> = {};
  private boneMeshes: Record<string, THREE.Mesh> = {};

  private boneTex: THREE.CanvasTexture;
  private tendonTex: THREE.CanvasTexture;
  private naturalMuscleTex: THREE.CanvasTexture;
  private scarTex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;

  private boneMat: THREE.MeshStandardMaterial;
  private cartilageMat: THREE.MeshPhysicalMaterial;

  private lastId: IndicationId = 'ligament';
  private lastRepair = 0.5;
  private lastNeedle = true;
  private lastMode: InterventionMode = 'treated';

  constructor() {
    this.boneTex = createBoneTexture();
    this.tendonTex = createFibrousTexture('#ebe4d8', '#ffffff', 46, 0.035);
    this.naturalMuscleTex = createNaturalMuscleTexture();
    this.scarTex = createScarTexture();
    this.glowTex = createGlowSpriteTexture();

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
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.64,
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

        this.dioramas.ligament = this.buildLigamentDiorama();
        this.dioramas.tendon = this.buildTendonDiorama();
        this.dioramas.muscle = this.buildMuscleDiorama();
        this.dioramas.cartilage = this.buildCartilageDiorama();
        this.dioramas.meniscus = this.buildMeniscusDiorama();
        this.dioramas.plantar_fascia = this.buildPlantarFasciaDiorama();
        this.dioramas.patellar_tendon = this.buildPatellarTendonDiorama();
        this.dioramas.facet = this.buildFacetDiorama();
        this.dioramas.si_joint = this.buildSiJointDiorama();

        Object.values(this.dioramas).forEach((d) => {
          if (d) this.group.add(d.group);
        });

        this.update(this.lastId, this.lastRepair, this.lastNeedle, this.lastMode, 0);
      },
      undefined,
      (err) => {
        console.error('Failed to load prp-anatomy.glb:', err);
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

  private createNaturalMuscleMaterial(): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map: this.naturalMuscleTex,
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.02,
    });
  }

  private createScarMaterial(): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map: this.scarTex,
      color: 0xeceae4,
      roughness: 0.96,
      metalness: 0.0,
    });
  }

  private createNeedleAssembly(scaleFactor: number): {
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

    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.009, 1.0, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.16 })
    );
    needle.position.y = 0.5;
    root.add(needle);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.048, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
    );
    hub.position.y = 1.08;
    root.add(hub);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.58, 20),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.36, roughness: 0.1 })
    );
    barrel.position.y = 1.44;
    root.add(barrel);

    const prpFluid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.42, 18),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.5 })
    );
    prpFluid.position.y = 1.36;
    root.add(prpFluid);

    const dropCount = 16;
    const droplets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.018 * inv, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.85 }),
      dropCount
    );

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
      const isTreated = mode === 'treated';
      const injectWindow = smoothstep(0.05, 0.22, repair) * (1 - smoothstep(0.55, 0.78, repair));
      root.visible = isTreated && show && injectWindow > 0.02;
      droplets.visible = isTreated && show && repair > 0.08 && repair < 0.82;

      if (root.visible) {
        const approach = smoothstep(0.05, 0.28, repair);
        const offset = dirWorld.clone().normalize().multiplyScalar(THREE.MathUtils.lerp(0.68 * inv, 0.02 * inv, approach));
        root.position.copy(targetLocal).add(offset);
        root.quaternion.setFromUnitVectors(up, dirWorld.clone().normalize());
        const fluidRem = Math.max(0.08, 1 - smoothstep(0.2, 0.65, repair) * 0.85);
        prpFluid.scale.set(1, fluidRem, 1);
      }

      if (droplets.visible) {
        const intensity = smoothstep(0.14, 0.45, repair) * (1 - smoothstep(0.58, 0.82, repair));
        for (let i = 0; i < dropCount; i++) {
          const phase = (i / dropCount) * Math.PI * 2;
          const radial = (0.05 + ((i * 17) % 10) * 0.022) * inv * (0.45 + 0.45 * intensity);
          dummy.position.set(
            targetLocal.x + Math.cos(phase + elapsed * 0.8) * radial,
            targetLocal.y + Math.sin(phase * 1.4) * radial * 0.55,
            targetLocal.z + Math.sin(phase + elapsed * 0.8) * radial
          );
          dummy.scale.setScalar(intensity * 0.95);
          dummy.updateMatrix();
          droplets.setMatrixAt(i, dummy.matrix);
        }
        droplets.instanceMatrix.needsUpdate = true;
      }
    };

    return { root, droplets, updateNeedle };
  }

  /** 1. 韧带损伤：ATFL 部分撕裂 vs 未干预紊乱瘢痕 */
  private buildLigamentDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const scale = 15.5;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    ['tibia_r', 'fibula_r', 'talus_r', 'calcaneus_r'].forEach((n) => anatomy.add(this.cloneBone(n)));

    const ligMat = new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xede7dc, roughness: 0.4 });
    const cfl = buildCenteredTube(
      [
        vec(lm.cflOrigin).add(new THREE.Vector3(-0.002, 0, 0)),
        vec(lm.cflOrigin).lerp(vec(lm.cflInsert), 0.5).add(new THREE.Vector3(-0.004, 0, 0)),
        vec(lm.cflInsert).add(new THREE.Vector3(-0.002, 0, 0)),
      ],
      16,
      0.003,
      10
    );
    const cflMesh = new THREE.Mesh(cfl.geometry, ligMat);
    cflMesh.position.copy(cfl.center);
    anatomy.add(cflMesh);

    const pA = vec(lm.atflOrigin).add(new THREE.Vector3(-0.002, 0, 0.001));
    const pB = vec(lm.atflInsert).add(new THREE.Vector3(-0.003, 0, 0.002));
    const pMid = pA.clone().lerp(pB, 0.5).add(new THREE.Vector3(-0.003, 0.001, 0.002));

    const infBand = buildCenteredTube(
      [
        pA.clone().add(new THREE.Vector3(0, -0.004, 0)),
        pMid.clone().add(new THREE.Vector3(0, -0.004, 0)),
        pB.clone().add(new THREE.Vector3(0, -0.004, 0)),
      ],
      16,
      0.0028,
      8
    );
    const infMesh = new THREE.Mesh(infBand.geometry, ligMat);
    infMesh.position.copy(infBand.center);
    anatomy.add(infMesh);

    const supA = pA.clone().add(new THREE.Vector3(0, 0.0018, 0));
    const supB = pB.clone().add(new THREE.Vector3(0, 0.0018, 0));
    const stumpL = buildCenteredTube([supA, supA.clone().lerp(supB, 0.34)], 10, 0.0032, 8);
    const stumpLMesh = new THREE.Mesh(stumpL.geometry, ligMat);
    stumpLMesh.position.copy(stumpL.center);
    stumpLMesh.userData.inspectId = 'target_lesion';

    const stumpR = buildCenteredTube([supA.clone().lerp(supB, 0.66), supB], 10, 0.0032, 8);
    const stumpRMesh = new THREE.Mesh(stumpR.geometry, ligMat);
    stumpRMesh.position.copy(stumpR.center);
    stumpRMesh.userData.inspectId = 'target_lesion';
    anatomy.add(stumpLMesh, stumpRMesh);

    const tearMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.85,
    });
    const tearCleft = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 14), tearMat);
    tearCleft.position.copy(pMid).add(new THREE.Vector3(0, 0.0018, 0));
    tearCleft.userData.inspectId = 'target_lesion';
    anatomy.add(tearCleft);

    const bridgeMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.2,
      roughness: 0.36,
    });
    const bridge = buildCenteredTube(
      [supA.clone().lerp(supB, 0.3), pMid.clone().add(new THREE.Vector3(0, 0.0018, 0)), supA.clone().lerp(supB, 0.7)],
      14,
      0.0032,
      8
    );
    const healBridge = new THREE.Mesh(bridge.geometry, bridgeMat);
    healBridge.position.copy(bridge.center);
    healBridge.userData.inspectId = 'fibrin_scaffold';
    anatomy.add(healBridge);

    // Untreated irregular thickened fibrotic scar bridge
    const scarBridge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.0052, 1), this.createScarMaterial());
    scarBridge.scale.set(1.4, 0.95, 1.15);
    scarBridge.position.copy(pMid).add(new THREE.Vector3(0, 0.0018, 0));
    anatomy.add(scarBridge);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const target = pMid.clone().add(new THREE.Vector3(-0.001, 0.002, 0.001));
    const dir = new THREE.Vector3(-0.75, 0.42, 0.55);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        const isTreated = mode === 'treated';
        if (isTreated) {
          const heal = smoothstep(0.32, 0.96, r);
          const inflam = 1 - smoothstep(0.25, 0.85, r);
          tearMat.opacity = inflam * (0.76 + Math.sin(elapsed * 4) * 0.12);
          tearCleft.visible = inflam > 0.04;
          healBridge.visible = heal > 0.03;
          healBridge.scale.setScalar(0.5 + heal * 0.5);
          bridgeMat.color.lerpColors(new THREE.Color(0xfbbf24), new THREE.Color(0xf5f5f0), smoothstep(0.55, 0.96, r));
          bridgeMat.emissiveIntensity = (1 - smoothstep(0.5, 0.95, r)) * 0.38;
          scarBridge.visible = false;
        } else {
          const scarGrow = smoothstep(0.25, 0.92, r);
          tearCleft.visible = true;
          tearMat.opacity = 0.72 - scarGrow * 0.25;
          healBridge.visible = false;
          scarBridge.visible = scarGrow > 0.05;
          scarBridge.scale.set(1.4 * scarGrow, 0.95 * scarGrow, 1.15 * scarGrow);
        }
        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  /** 2. 肌腱损伤：解剖级腓肠肌双头+比目鱼肌+跟腱 vs 未干预跟腱瘢痕结节 */
  private buildTendonDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const prox = vec(lm.achillesProx).add(new THREE.Vector3(0, 0.015, -0.012));
    const ins = vec(lm.achillesInsert);
    const gMed = vec(lm.gastrocMedOrigin).add(new THREE.Vector3(0, -0.04, -0.018));
    const gLat = vec(lm.gastrocLatOrigin).add(new THREE.Vector3(0, -0.04, -0.018));
    const center: readonly [number, number, number] = [
      (prox.x + ins.x) * 0.5,
      ins.y + (prox.y - ins.y) * 0.56,
      (prox.z + ins.z) * 0.5 + 0.01,
    ];
    const scale = 8.8;
    const { root, anatomy } = this.wrapCtRegion(center, scale);

    ['tibia_r', 'fibula_r', 'talus_r', 'calcaneus_r'].forEach((n) => anatomy.add(this.cloneBone(n)));

    const muscleMat = this.createNaturalMuscleMaterial();
    // Medial & Lateral Gastrocnemius heads converging smoothly into proximal Achilles aponeurosis
    [gMed, gLat].forEach((orig, idx) => {
      const mid = orig.clone().lerp(prox, 0.48).add(new THREE.Vector3(idx === 0 ? 0.008 : -0.008, 0, -0.014));
      const headCurve = new THREE.CatmullRomCurve3([orig, mid, prox]);
      const loft = buildFusiformLoftGeometry(headCurve, {
        baseRadius: 0.019,
        widthScale: 1.35,
        thicknessScale: 0.85,
        profile: (t) => 0.32 + 0.78 * Math.sin(Math.PI * Math.pow(t, 0.85)),
      });
      const headMesh = new THREE.Mesh(loft.geometry, muscleMat);
      headMesh.position.copy(loft.center);
      anatomy.add(headMesh);
    });

    // Deeper Soleus muscle belly feeding into mid-Achilles
    const solOrig = gMed.clone().lerp(gLat, 0.5).add(new THREE.Vector3(0, -0.075, 0.008));
    const solIns = prox.clone().lerp(ins, 0.32);
    const solCurve = new THREE.CatmullRomCurve3([solOrig, solOrig.clone().lerp(solIns, 0.5).add(new THREE.Vector3(0, 0, -0.006)), solIns]);
    const solLoft = buildFusiformLoftGeometry(solCurve, {
      baseRadius: 0.02,
      widthScale: 1.55,
      thicknessScale: 0.72,
    });
    const solMesh = new THREE.Mesh(solLoft.geometry, muscleMat);
    solMesh.position.copy(solLoft.center);
    anatomy.add(solMesh);

    // Flattened oval Achilles tendon tapering cleanly to calcaneal tuberosity insertion
    const achMat = new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf0ebe2, roughness: 0.38 });
    const midAch = prox.clone().lerp(ins, 0.55).add(new THREE.Vector3(0, 0, -0.008));
    const achCurve = new THREE.CatmullRomCurve3([prox, midAch, ins]);
    const achLoft = buildFusiformLoftGeometry(achCurve, {
      baseRadius: 0.0075,
      widthScale: 1.45,
      thicknessScale: 0.78,
      profile: (t) => 1.25 - 0.35 * Math.sin(Math.PI * t * 0.8) + (t > 0.85 ? (t - 0.85) * 2.2 : 0),
    });
    const achMesh = new THREE.Mesh(achLoft.geometry, achMat);
    achMesh.position.copy(achLoft.center);
    anatomy.add(achMesh);

    const lesionPos = achCurve.getPoint(0.7);
    const lesionMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.85,
    });
    const lesion = new THREE.Mesh(new THREE.SphereGeometry(0.009, 20, 16), lesionMat);
    lesion.scale.set(1.0, 1.7, 0.85);
    lesion.position.copy(lesionPos);
    lesion.userData.inspectId = 'target_lesion';
    anatomy.add(lesion);

    const regenMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      color: 0xfaf8f4,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.34,
    });
    const regenSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.036, 18), regenMat);
    regenSleeve.scale.set(1.2, 1, 0.8);
    regenSleeve.position.copy(lesionPos);
    anatomy.add(regenSleeve);

    const scarNodule = new THREE.Mesh(new THREE.DodecahedronGeometry(0.0115, 1), this.createScarMaterial());
    scarNodule.scale.set(1.25, 1.8, 1.1);
    scarNodule.position.copy(lesionPos);
    anatomy.add(scarNodule);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const dir = new THREE.Vector3(-0.68, 0.32, -0.75);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        const isTreated = mode === 'treated';
        if (isTreated) {
          const swell = 1 - smoothstep(0.25, 0.88, r);
          lesionMat.opacity = swell * (0.76 + Math.sin(elapsed * 3.8) * 0.1);
          lesion.visible = swell > 0.04;
          const rebuild = smoothstep(0.3, 0.96, r);
          regenSleeve.visible = rebuild > 0.03;
          regenSleeve.scale.set(1.2, rebuild, 0.8);
          regenMat.emissiveIntensity = (1 - smoothstep(0.55, 0.95, r)) * 0.38;
          scarNodule.visible = false;
        } else {
          const scarGrow = smoothstep(0.22, 0.92, r);
          lesion.visible = true;
          lesionMat.opacity = 0.65 - scarGrow * 0.2;
          regenSleeve.visible = false;
          scarNodule.visible = scarGrow > 0.05;
          scarNodule.scale.set(1.25 * scarGrow, 1.8 * scarGrow, 1.1 * scarGrow);
        }
        needle.updateNeedle(r, showNeedle, mode, lesionPos, dir, elapsed);
      },
    };
  }

  /** 3. 肌肉拉伤：解剖级浅珊瑚粉扁平纺锤股直肌 vs 未干预灰白纤维瘢痕 */
  private buildMuscleDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.thigh;
    const scale = 4.6;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('pelvis_r'));
    anatomy.add(this.cloneBone('femur_r'));
    anatomy.add(this.cloneBone('patella_r'));

    const aiis = vec(lm.aiisOrigin);
    const patTop = vec(lm.patellaInsert).add(new THREE.Vector3(0, 0, 0.01));
    const mid = aiis.clone().lerp(patTop, 0.48).add(new THREE.Vector3(0, 0, 0.044));

    const rfCurve = new THREE.CatmullRomCurve3([aiis, mid, patTop]);
    const rfLoft = buildFusiformLoftGeometry(rfCurve, {
      tubularSegments: 36,
      radialSegments: 22,
      baseRadius: 0.029,
      widthScale: 1.65,
      thicknessScale: 0.78,
      profile: (t) => {
        // Proximal tendon -> broad flattened pennate Rectus Femoris belly -> flat distal quad tendon
        const bell = Math.sin(Math.PI * Math.pow(t, 0.82));
        return 0.24 + 0.88 * Math.pow(Math.max(0, bell), 0.75);
      },
    });
    const rfMesh = new THREE.Mesh(rfLoft.geometry, this.createNaturalMuscleMaterial());
    rfMesh.position.copy(rfLoft.center);
    anatomy.add(rfMesh);

    const lesionPos = rfCurve.getPoint(0.38).add(new THREE.Vector3(-0.002, 0, 0.014));
    const clotMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.68,
      transparent: true,
      opacity: 0.88,
    });
    const clot = new THREE.Mesh(new THREE.SphereGeometry(0.015, 18, 14), clotMat);
    clot.scale.set(1.15, 1.85, 0.65);
    clot.position.copy(lesionPos);
    clot.userData.inspectId = 'target_lesion';
    anatomy.add(clot);

    const healPatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xe28875, emissive: 0xd97706, emissiveIntensity: 0.18, roughness: 0.52 })
    );
    healPatch.scale.set(1.1, 1.7, 0.55);
    healPatch.position.copy(lesionPos);
    anatomy.add(healPatch);

    // Untreated stiff intramuscular fibrotic scar band
    const scarBand = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.048, 0.014), this.createScarMaterial());
    scarBand.position.copy(lesionPos);
    anatomy.add(scarBand);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const dir = new THREE.Vector3(-0.55, 0.35, 0.82);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        const isTreated = mode === 'treated';
        if (isTreated) {
          const clotRemain = 1 - smoothstep(0.18, 0.82, r);
          clot.visible = clotRemain > 0.04;
          clotMat.opacity = clotRemain * 0.88;
          clot.scale.set(1.15 * clotRemain, 1.85 * clotRemain, 0.65 * clotRemain);
          const regen = smoothstep(0.3, 0.96, r);
          healPatch.visible = regen > 0.03;
          healPatch.scale.set(1.1 * regen, 1.7 * regen, 0.55 * regen);
          scarBand.visible = false;
        } else {
          const scarGrow = smoothstep(0.22, 0.9, r);
          clot.visible = scarGrow < 0.7;
          clotMat.opacity = (1 - scarGrow) * 0.78;
          healPatch.visible = false;
          scarBand.visible = scarGrow > 0.05;
          scarBand.scale.set(0.6 + scarGrow * 0.65, scarGrow, 0.7 + scarGrow * 0.45);
        }
        needle.updateNeedle(r, showNeedle, mode, lesionPos, dir, elapsed);
      },
    };
  }

  /** 4. 关节软骨/骨关节炎：无髌骨、无半月板、无漂浮垫片，屈膝暴露真实贴合关节面的软骨缺损与修复 */
  private buildCartilageDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    const scale = 15.8;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('femur_r'));
    anatomy.add(this.cloneBone('cartilage_femur_r', this.cartilageMat));

    // Flex tibia/fibula + tibial cartilage ~26° posteriorly around knee.center to expose femoral condyle cartilage cleanly!
    const tibiaPivot = new THREE.Group();
    tibiaPivot.position.copy(vec(lm.center));
    const tibiaHolder = new THREE.Group();
    tibiaHolder.position.copy(vec(lm.center)).multiplyScalar(-1);
    tibiaHolder.add(this.cloneBone('tibia_r'));
    tibiaHolder.add(this.cloneBone('fibula_r'));
    tibiaHolder.add(this.cloneBone('cartilage_tibia_r', this.cartilageMat));
    tibiaPivot.add(tibiaHolder);
    tibiaPivot.rotation.x = 0.46;
    anatomy.add(tibiaPivot);

    // Surface-adherent focal cartilage lesion directly hugging the medial femoral condyle surface (NO floating disc!)
    const lesionPos = vec(lm.medCondyleLesion).add(new THREE.Vector3(0.002, -0.001, 0.008));
    const defectMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.9,
      roughness: 0.48,
      polygonOffset: true,
      polygonOffsetFactor: -8,
    });
    const defect = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 20, 14), defectMat);
    defect.scale.set(1.25, 0.35, 1.35);
    defect.rotation.x = 0.25;
    defect.position.copy(lesionPos);
    defect.userData.inspectId = 'target_lesion';
    anatomy.add(defect);

    // Thin surface-hugging biological glaze strictly over the treated lesion patch
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde68a,
      emissive: 0xd97706,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.0,
      roughness: 0.14,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -9,
    });
    const glazeCap = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 20, 14), glazeMat);
    glazeCap.scale.set(1.3, 0.38, 1.4);
    glazeCap.rotation.x = 0.25;
    glazeCap.position.copy(lesionPos);
    anatomy.add(glazeCap);

    const synGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xef4444,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    synGlow.position.copy(lesionPos).add(new THREE.Vector3(0, 0.003, 0.01));
    synGlow.scale.set(0.05, 0.032, 1);
    anatomy.add(synGlow);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const target = lesionPos.clone().add(new THREE.Vector3(0.005, -0.003, 0.01));
    const dir = new THREE.Vector3(0.7, 0.18, 0.72);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        const isTreated = mode === 'treated';
        if (isTreated) {
          const inflam = 1 - smoothstep(0.22, 0.85, r);
          defectMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0xbae6fd), smoothstep(0.35, 0.95, r));
          defectMat.emissive.lerpColors(new THREE.Color(0xb91c1c), new THREE.Color(0x38bdf8), smoothstep(0.35, 0.95, r));
          defectMat.emissiveIntensity = 0.2 + inflam * 0.5;
          defect.scale.set(1.25, 0.35, 1.35);

          const gIn = smoothstep(0.2, 0.55, r);
          const gOut = 1 - smoothstep(0.7, 1.0, r) * 0.7;
          glazeMat.opacity = gIn * gOut * 0.65;
          glazeCap.visible = glazeMat.opacity > 0.02;

          const sgMat = synGlow.material as THREE.SpriteMaterial;
          sgMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x10b981), 1 - inflam);
          sgMat.opacity = 0.14 + inflam * 0.28;
        } else {
          // Untreated cartilage lacks self-healing: defect persists, darkens & slightly widens
          const prog = smoothstep(0.15, 0.95, r);
          defectMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x991b1b), prog);
          defectMat.emissive.setHex(0x991b1b);
          defectMat.emissiveIntensity = 0.62 + Math.sin(elapsed * 3.5) * 0.12;
          defect.scale.set(1.25 + prog * 0.35, 0.36, 1.35 + prog * 0.35);
          glazeCap.visible = false;
          const sgMat = synGlow.material as THREE.SpriteMaterial;
          sgMat.color.setHex(0xef4444);
          sgMat.opacity = 0.36 + prog * 0.12;
        }
        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  /** 5. 半月板损伤（楔形 C 形内外半月板紧贴胫骨平台 + 红白交界区裂隙 vs 未干预裂隙不愈合） */
  private buildMeniscusDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    const scale = 16.5;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('femur_r'));
    // Flex tibia ~20° cleanly around knee.center so the seated menisci on the tibial plateau are clearly visible
    const tibiaPivot = new THREE.Group();
    tibiaPivot.position.copy(vec(lm.center));
    const tibiaHolder = new THREE.Group();
    tibiaHolder.position.copy(vec(lm.center)).multiplyScalar(-1);
    tibiaHolder.add(this.cloneBone('tibia_r'));
    tibiaHolder.add(this.cloneBone('fibula_r'));
    tibiaHolder.add(this.cloneBone('cartilage_tibia_r', this.cartilageMat));

    const menMat = new THREE.MeshStandardMaterial({ color: 0xf1ece3, roughness: 0.34 });
    const medCenter = vec(lm.medPlateauCenter).add(new THREE.Vector3(0.001, 0.0012, 0));
    const latCenter = vec(lm.latPlateauCenter).add(new THREE.Vector3(-0.001, 0.0012, 0));

    const medGeo = buildWedgeMeniscusGeometry(
      lm.medRx * 0.94,
      lm.medRz * 0.92,
      0.0056,
      lm.medRx * 0.54,
      Math.PI * 1.44,
      -Math.PI * 0.72
    );
    const medMen = new THREE.Mesh(medGeo, menMat);
    medMen.position.copy(medCenter);
    tibiaHolder.add(medMen);

    const latGeo = buildWedgeMeniscusGeometry(
      lm.latRx * 0.94,
      lm.latRz * 0.92,
      0.0056,
      lm.latRx * 0.56,
      Math.PI * 1.54,
      Math.PI * 0.23
    );
    const latMen = new THREE.Mesh(latGeo, menMat);
    latMen.position.copy(latCenter);
    tibiaHolder.add(latMen);

    // Subtle anterior/posterior horn root ligaments anchoring horns flush into the central tibial plateau
    const spineMid = medCenter.clone().lerp(latCenter, 0.5);
    [
      [medCenter.clone().add(new THREE.Vector3(-0.004, -0.001, lm.medRz * 0.78)), spineMid.clone().add(new THREE.Vector3(0.004, -0.0015, 0.012))],
      [medCenter.clone().add(new THREE.Vector3(-0.004, -0.001, -lm.medRz * 0.78)), spineMid.clone().add(new THREE.Vector3(0.004, -0.0015, -0.012))],
    ].forEach(([a, b]) => {
      const rootLig = buildCenteredTube([a, b], 8, 0.0016, 6);
      const rm = new THREE.Mesh(rootLig.geometry, menMat);
      rm.position.copy(rootLig.center);
      tibiaHolder.add(rm);
    });

    // Medial meniscus red-white zone partial tear cleft anchored directly inside tibiaHolder
    const tearPos = medCenter.clone().add(new THREE.Vector3(lm.medRx * 0.68, 0.0012, -0.003));
    const tearMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.9,
    });
    const tearCleft = new THREE.Mesh(new THREE.BoxGeometry(0.0028, 0.004, 0.014), tearMat);
    tearCleft.position.copy(tearPos);
    tearCleft.rotation.y = -0.25;
    tearCleft.userData.inspectId = 'target_lesion';
    tibiaHolder.add(tearCleft);

    const healMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.24,
      roughness: 0.34,
    });
    const healFill = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.0042, 0.0145), healMat);
    healFill.position.copy(tearPos);
    healFill.rotation.y = -0.25;
    tibiaHolder.add(healFill);

    const scarEdge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0046, 0.0155), this.createScarMaterial());
    scarEdge.position.copy(tearPos);
    scarEdge.rotation.y = -0.25;
    tibiaHolder.add(scarEdge);

    const needle = this.createNeedleAssembly(scale);
    tibiaHolder.add(needle.root, needle.droplets);
    const target = tearPos.clone().add(new THREE.Vector3(0.003, 0.001, 0.002));
    const dir = new THREE.Vector3(0.84, 0.22, 0.5);

    tibiaPivot.add(tibiaHolder);
    tibiaPivot.rotation.x = 0.34;
    anatomy.add(tibiaPivot);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        if (mode === 'treated') {
          const heal = smoothstep(0.32, 0.96, r);
          const inflam = 1 - smoothstep(0.25, 0.85, r);
          tearCleft.visible = inflam > 0.05;
          tearMat.opacity = inflam * 0.85;
          healFill.visible = heal > 0.04;
          healFill.scale.set(1, 1, heal);
          healMat.color.lerpColors(new THREE.Color(0xfbbf24), new THREE.Color(0xf1ece3), smoothstep(0.6, 0.95, r));
          scarEdge.visible = false;
        } else {
          const prog = smoothstep(0.2, 0.92, r);
          tearCleft.visible = true;
          tearMat.opacity = 0.78;
          healFill.visible = false;
          scarEdge.visible = prog > 0.08;
          scarEdge.scale.set(1 + prog * 0.3, 1, 1 + prog * 0.15);
        }
        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  /** 6. ★新增：足底筋膜炎（跟骨内侧结节止点退变 vs 未干预瘢痕钙化） */
  private buildPlantarFasciaDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.ankle;
    const orig = vec(lm.calcaneusPlantarOrigin);
    const center: readonly [number, number, number] = [
      orig.x,
      orig.y + 0.028,
      orig.z + 0.042,
    ];
    const scale = 15.0;
    const { root, anatomy } = this.wrapCtRegion(center, scale);

    ['calcaneus_r', 'talus_r', 'tibia_r', 'fibula_r'].forEach((n) => anatomy.add(this.cloneBone(n)));

    const fasciaMat = new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf0ebe2, roughness: 0.42 });
    const distTargets = [vec(lm.plantarDistalMed), vec(lm.plantarDistalMid), vec(lm.plantarDistalLat)];
    distTargets.forEach((dst) => {
      const mid = orig.clone().lerp(dst, 0.5).add(new THREE.Vector3(0, -0.002, 0));
      const band = buildCenteredTube([orig, mid, dst], 14, 0.0032, 8);
      const mesh = new THREE.Mesh(band.geometry, fasciaMat);
      mesh.position.copy(band.center);
      anatomy.add(mesh);
    });

    const lesionPos = orig.clone().add(new THREE.Vector3(0.002, -0.001, 0.012));
    const lesionMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.86,
    });
    const lesion = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 16, 14), lesionMat);
    lesion.scale.set(1.2, 0.75, 1.5);
    lesion.position.copy(lesionPos);
    lesion.userData.inspectId = 'target_lesion';
    anatomy.add(lesion);

    const scarLump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.0085, 1), this.createScarMaterial());
    scarLump.scale.set(1.25, 0.85, 1.6);
    scarLump.position.copy(lesionPos);
    anatomy.add(scarLump);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const target = lesionPos.clone();
    const dir = new THREE.Vector3(0.86, -0.32, 0.35);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        if (mode === 'treated') {
          const inflam = 1 - smoothstep(0.24, 0.86, r);
          lesion.visible = inflam > 0.04;
          lesionMat.opacity = inflam * (0.76 + Math.sin(elapsed * 4) * 0.1);
          scarLump.visible = false;
        } else {
          const scar = smoothstep(0.22, 0.9, r);
          lesion.visible = true;
          lesionMat.opacity = 0.65 - scar * 0.2;
          scarLump.visible = scar > 0.06;
          scarLump.scale.set(1.25 * scar, 0.85 * scar, 1.6 * scar);
        }
        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  /** 7. ★新增：髌腱末端病/跳跃膝（扁宽髌腱 + 髌骨下极深层止点病变） */
  private buildPatellarTendonDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.knee;
    const patInf = vec(lm.patellaInferiorPole);
    const tibTub = vec(lm.tibialTuberosity);
    const center: readonly [number, number, number] = [
      lm.center[0],
      0.5 * (patInf.y + tibTub.y) + 0.008,
      lm.center[2] + 0.018,
    ];
    const scale = 15.8;
    const { root, anatomy } = this.wrapCtRegion(center, scale);

    ['femur_r', 'patella_r', 'tibia_r', 'fibula_r'].forEach((n) => anatomy.add(this.cloneBone(n)));

    const ptCurve = new THREE.CatmullRomCurve3([
      patInf,
      patInf.clone().lerp(tibTub, 0.5).add(new THREE.Vector3(0, 0, 0.002)),
      tibTub,
    ]);
    const ptLoft = buildFusiformLoftGeometry(ptCurve, {
      baseRadius: 0.0068,
      widthScale: 2.15,
      thicknessScale: 0.48,
      profile: () => 1.0,
    });
    const ptMesh = new THREE.Mesh(
      ptLoft.geometry,
      new THREE.MeshStandardMaterial({ map: this.tendonTex, color: 0xf0ebe2, roughness: 0.36 })
    );
    ptMesh.position.copy(ptLoft.center);
    anatomy.add(ptMesh);

    const lesionPos = patInf.clone().lerp(tibTub, 0.22).add(new THREE.Vector3(0, 0, 0.001));
    const lesionMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.86,
    });
    const lesion = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 16, 14), lesionMat);
    lesion.scale.set(1.5, 1.15, 0.7);
    lesion.position.copy(lesionPos);
    lesion.userData.inspectId = 'target_lesion';
    anatomy.add(lesion);

    const scarMat = this.createScarMaterial();
    const scarPad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.0074, 1), scarMat);
    scarPad.scale.set(1.55, 1.2, 0.85);
    scarPad.position.copy(lesionPos);
    anatomy.add(scarPad);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const target = lesionPos.clone().add(new THREE.Vector3(0, 0, 0.003));
    const dir = new THREE.Vector3(-0.78, 0.18, 0.62);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        if (mode === 'treated') {
          const inflam = 1 - smoothstep(0.24, 0.86, r);
          lesion.visible = inflam > 0.04;
          lesionMat.opacity = inflam * (0.78 + Math.sin(elapsed * 4) * 0.1);
          scarPad.visible = false;
        } else {
          const scar = smoothstep(0.22, 0.9, r);
          lesion.visible = true;
          lesionMat.opacity = 0.68 - scar * 0.2;
          scarPad.visible = scar > 0.06;
          scarPad.scale.set(1.55 * scar, 1.2 * scar, 0.85 * scar);
        }
        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  /** 8. 脊柱小关节疼痛 */
  private buildFacetDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.lumbar;
    const scale = 16.5;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('lumbar_l4'));
    anatomy.add(this.cloneBone('lumbar_l5'));
    anatomy.add(this.cloneBone('sacrum'));

    const discMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.42, transparent: true, opacity: 0.82 });
    const disc45 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.011, 22), discMat);
    disc45.position.copy(vec(lm.discL4L5));
    anatomy.add(disc45);

    const disc51 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 22), discMat);
    disc51.position.copy(vec(lm.discL5S1));
    disc51.rotation.x = 0.18;
    anatomy.add(disc51);

    const facetPos = vec(lm.facetRightL4L5);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.86,
      roughness: 0.3,
    });
    const capsule = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 18, 16), capMat);
    capsule.scale.set(0.9, 1.2, 0.95);
    capsule.position.copy(facetPos);
    capsule.userData.inspectId = 'target_lesion';
    anatomy.add(capsule);

    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xef4444,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    });
    const nerveBuild = buildCenteredTube(
      [
        facetPos.clone().add(new THREE.Vector3(-0.006, 0.012, 0.006)),
        facetPos.clone().add(new THREE.Vector3(-0.008, 0.002, 0.001)),
        facetPos.clone().add(new THREE.Vector3(-0.007, -0.008, -0.003)),
      ],
      16,
      0.0011,
      8
    );
    const nerve = new THREE.Mesh(nerveBuild.geometry, nerveMat);
    nerve.position.copy(nerveBuild.center);
    nerve.userData.inspectId = 'nerve_branch';
    anatomy.add(nerve);

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const target = facetPos.clone().add(new THREE.Vector3(-0.002, 0, -0.005));
    const dir = new THREE.Vector3(-0.55, 0.38, -0.74);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        const inflam = mode === 'treated' ? 1 - smoothstep(0.25, 0.88, r) : 0.85;
        capMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x10b981), 1 - inflam);
        capMat.emissive.lerpColors(new THREE.Color(0xdc2626), new THREE.Color(0x059669), 1 - inflam);
        capMat.emissiveIntensity = 0.25 + inflam * (0.48 + Math.sin(elapsed * 4.5) * 0.14);
        nerveMat.emissive.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x38bdf8), 1 - inflam);
        nerveMat.emissiveIntensity = 0.22 + inflam * 0.62;
        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  /** 9. 骶髂关节疼痛（修复位置漂移 BUG：采用 buildCenteredTube 严格锚定于 SI 裂隙后方） */
  private buildSiJointDiorama(): DioramaHandle {
    const lm = PRP_ANATOMY_LANDMARKS.sacroiliac;
    const scale = 9.8;
    const { root, anatomy } = this.wrapCtRegion(lm.center, scale);

    anatomy.add(this.cloneBone('sacrum'));
    anatomy.add(this.cloneBone('pelvis_r'));
    anatomy.add(this.cloneBone('pelvis_l'));

    const cleftPos = vec(lm.cleftRight);
    const psisPos = vec(lm.psisRight);
    const crestPos = vec(lm.sacralCrestRight);

    const cleftMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.86,
    });
    const siCleft = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.032, 8, 12), cleftMat);
    siCleft.position.copy(cleftPos);
    siCleft.rotation.z = -0.14;
    siCleft.userData.inspectId = 'target_lesion';
    anatomy.add(siCleft);

    const ligMat = new THREE.MeshStandardMaterial({
      map: this.tendonTex,
      color: 0xfca5a5,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.2,
      roughness: 0.42,
    });
    const ligBands: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const yShift = (i - 1.5) * 0.011;
      const pStart = crestPos.clone().add(new THREE.Vector3(0.002, yShift, -0.003));
      const pEnd = psisPos.clone().add(new THREE.Vector3(-0.004, yShift * 0.85 - 0.022, -0.004));
      const pMid = pStart.clone().lerp(pEnd, 0.5).add(new THREE.Vector3(0, 0, -0.005));
      // buildCenteredTube places geometry origin at curve midpoint -> scaling NEVER drifts downward!
      const built = buildCenteredTube([pStart, pMid, pEnd], 12, 0.0038, 8);
      const band = new THREE.Mesh(built.geometry, ligMat);
      band.position.copy(built.center);
      band.userData.inspectId = 'fibrin_scaffold';
      ligBands.push(band);
      anatomy.add(band);
    }

    const needle = this.createNeedleAssembly(scale);
    anatomy.add(needle.root, needle.droplets);
    const target = cleftPos.clone().add(new THREE.Vector3(-0.002, 0, -0.006));
    const dir = new THREE.Vector3(-0.68, 0.34, -0.65);

    return {
      group: root,
      update: (repair, showNeedle, mode, elapsed) => {
        const r = clamp01(repair);
        const isTreated = mode === 'treated';
        const inflam = isTreated ? 1 - smoothstep(0.25, 0.88, r) : 0.88;
        cleftMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x10b981), 1 - inflam);
        cleftMat.emissive.lerpColors(new THREE.Color(0xdc2626), new THREE.Color(0x059669), 1 - inflam);
        cleftMat.emissiveIntensity = 0.25 + inflam * (0.48 + Math.sin(elapsed * 4) * 0.14);

        const stabilize = isTreated ? smoothstep(0.35, 0.95, r) : 0.15;
        ligMat.color.lerpColors(
          new THREE.Color(isTreated ? 0xfca5a5 : 0xdfdcd5),
          new THREE.Color(0xf1ece3),
          stabilize
        );
        ligMat.emissive.lerpColors(new THREE.Color(0xb91c1c), new THREE.Color(0xf59e0b), stabilize * 0.4);
        ligMat.emissiveIntensity = 0.12 + (1 - stabilize) * 0.22;
        ligBands.forEach((b) => {
          b.scale.setScalar(0.92 + stabilize * 0.12);
        });

        needle.updateNeedle(r, showNeedle, mode, target, dir, elapsed);
      },
    };
  }

  public update(
    indicationId: IndicationId,
    repairProgress: number,
    showNeedleGuide: boolean,
    mode: InterventionMode,
    elapsed: number
  ): void {
    this.lastId = indicationId;
    this.lastRepair = repairProgress;
    this.lastNeedle = showNeedleGuide;
    this.lastMode = mode;

    (Object.keys(this.dioramas) as IndicationId[]).forEach((key) => {
      const d = this.dioramas[key];
      if (!d) return;
      const active = key === indicationId;
      d.group.visible = active;
      if (active) {
        d.update(repairProgress, showNeedleGuide, mode, elapsed);
      }
    });
  }
}
