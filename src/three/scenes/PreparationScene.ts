import * as THREE from 'three';
import type { PrpFormulation } from '../../data/prpData';
import {
  createBoneTexture,
  createFibrousTexture,
  createGlowSpriteTexture,
  createUltrasoundBeamTexture,
} from '../proceduralTextures';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface CellSeed {
  angle: number;
  radius: number;
  yRand: number;
  speed: number;
  phase: number;
}

export class PreparationScene {
  public readonly group = new THREE.Group();

  private tubeAssembly = new THREE.Group();
  private centrifugeGroup = new THREE.Group();
  private rotorRingGroup = new THREE.Group();
  private syringeGroup = new THREE.Group();
  private ultrasoundGroup = new THREE.Group();

  private wholeBloodMesh!: THREE.Mesh;
  private rbcLayerMesh!: THREE.Mesh;
  private prpLayerMesh!: THREE.Mesh;
  private pppLayerMesh!: THREE.Mesh;
  private prpGlowRing!: THREE.Mesh;
  private prpMat!: THREE.MeshPhysicalMaterial;

  private syringeFluidMesh!: THREE.Mesh;
  private syringePlungerGroup = new THREE.Group();

  private rbcInstanced!: THREE.InstancedMesh;
  private pltInstanced!: THREE.InstancedMesh;
  private wbcInstanced!: THREE.InstancedMesh;
  private rbcSeeds: CellSeed[] = [];
  private pltSeeds: CellSeed[] = [];
  private wbcSeeds: CellSeed[] = [];

  private usBeamMesh!: THREE.Mesh;
  private lesionPocketMesh!: THREE.Mesh;
  private lesionGlowMat!: THREE.MeshStandardMaterial;
  private injectedDroplets!: THREE.InstancedMesh;
  private dropletSeeds: { phase: number; spreadX: number; spreadZ: number }[] = [];
  private arteryMesh!: THREE.Mesh;

  private rotorSpinAngle = 0;
  private dummy = new THREE.Object3D();

  constructor() {
    this.buildStageBase();
    this.buildVacutainer();
    this.buildCentrifuge();
    this.buildSyringe();
    this.buildUltrasoundInjection();
  }

  private buildStageBase(): void {
    const pedestalGeo = new THREE.CylinderGeometry(2.7, 2.95, 0.14, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.35,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -1.78;
    pedestal.receiveShadow = true;
    this.group.add(pedestal);

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.72, 0.02, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = -1.7;
    this.group.add(rimRing);
  }

  private buildVacutainer(): void {
    this.tubeAssembly.userData.inspectId = 'vacutainer';

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0.65,
      thickness: 0.3,
      ior: 1.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const tubeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.75, 40, 1, true), glassMat);
    tubeBody.position.y = 0.05;
    this.tubeAssembly.add(tubeBody);

    const tubeBottom = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 36, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      glassMat
    );
    tubeBottom.position.y = -1.32;
    this.tubeAssembly.add(tubeBottom);

    const capGroup = new THREE.Group();
    const capBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.58, 0.34, 36),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.25 })
    );
    capBody.position.y = 1.54;
    capGroup.add(capBody);

    const capTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.58, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.2 })
    );
    capTop.position.y = 1.75;
    capGroup.add(capTop);
    this.tubeAssembly.add(capGroup);

    const wholeMat = new THREE.MeshPhysicalMaterial({
      color: 0x7f1d1d,
      transparent: true,
      opacity: 0.68,
      roughness: 0.2,
    });
    this.wholeBloodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 2.32, 32), wholeMat);
    this.wholeBloodMesh.position.y = -0.15;
    this.tubeAssembly.add(this.wholeBloodMesh);

    const rbcMat = new THREE.MeshPhysicalMaterial({
      color: 0x991b1b,
      roughness: 0.22,
      transparent: true,
      opacity: 0.88,
    });
    this.rbcLayerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 1.05, 32), rbcMat);
    this.rbcLayerMesh.position.y = -0.82;
    this.rbcLayerMesh.userData.inspectId = 'rbc_layer';
    this.tubeAssembly.add(this.rbcLayerMesh);

    this.prpMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      transparent: true,
      opacity: 0.92,
    });
    this.prpLayerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.515, 0.34, 32), this.prpMat);
    this.prpLayerMesh.position.y = -0.12;
    this.prpLayerMesh.userData.inspectId = 'prp_layer';
    this.tubeAssembly.add(this.prpLayerMesh);

    this.prpGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.59, 0.022, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
    );
    this.prpGlowRing.rotation.x = Math.PI / 2;
    this.prpGlowRing.position.y = -0.12;
    this.tubeAssembly.add(this.prpGlowRing);

    const pppMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef08a,
      roughness: 0.15,
      transparent: true,
      opacity: 0.36,
    });
    this.pppLayerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.92, 32), pppMat);
    this.pppLayerMesh.position.y = 0.52;
    this.pppLayerMesh.userData.inspectId = 'ppp_layer';
    this.tubeAssembly.add(this.pppLayerMesh);

    const rbcGeo = new THREE.TorusGeometry(0.036, 0.017, 8, 16);
    const rbcCellMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const rbcCount = 72;
    this.rbcInstanced = new THREE.InstancedMesh(rbcGeo, rbcCellMat, rbcCount);
    this.rbcInstanced.userData.inspectId = 'rbc_layer';
    for (let i = 0; i < rbcCount; i++) {
      this.rbcSeeds.push({
        angle: (i * 2.3999) % (Math.PI * 2),
        radius: 0.08 + ((i * 17) % 100) / 290,
        yRand: ((i * 31) % 100) / 100,
        speed: 0.7 + ((i * 13) % 10) * 0.08,
        phase: i * 0.55,
      });
    }
    this.tubeAssembly.add(this.rbcInstanced);

    const pltGeo = new THREE.SphereGeometry(0.028, 10, 10);
    const pltMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    });
    const pltCount = 90;
    this.pltInstanced = new THREE.InstancedMesh(pltGeo, pltMat, pltCount);
    this.pltInstanced.userData.inspectId = 'prp_layer';
    for (let i = 0; i < pltCount; i++) {
      this.pltSeeds.push({
        angle: (i * 1.91) % (Math.PI * 2),
        radius: 0.06 + ((i * 23) % 100) / 260,
        yRand: ((i * 43) % 100) / 100,
        speed: 1.0 + ((i * 7) % 10) * 0.1,
        phase: i * 0.42,
      });
    }
    this.tubeAssembly.add(this.pltInstanced);

    const wbcGeo = new THREE.IcosahedronGeometry(0.042, 1);
    const wbcMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const wbcCount = 18;
    this.wbcInstanced = new THREE.InstancedMesh(wbcGeo, wbcMat, wbcCount);
    for (let i = 0; i < wbcCount; i++) {
      this.wbcSeeds.push({
        angle: (i * 2.7) % (Math.PI * 2),
        radius: 0.1 + ((i * 29) % 100) / 310,
        yRand: ((i * 19) % 100) / 100,
        speed: 0.85 + (i % 5) * 0.12,
        phase: i * 0.9,
      });
    }
    this.tubeAssembly.add(this.wbcInstanced);

    this.group.add(this.tubeAssembly);
  }

  private buildCentrifuge(): void {
    this.centrifugeGroup.userData.inspectId = 'centrifuge_rotor';

    const baseHub = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.28, 40),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 })
    );
    baseHub.position.y = -1.52;
    this.centrifugeGroup.add(baseHub);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      metalness: 0.4,
      roughness: 0.25,
      transparent: true,
      opacity: 0.8,
    });

    for (let i = 0; i < 3; i++) {
      const r = 1.05 + i * 0.24;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 10, 48, Math.PI * 1.35), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = (i * Math.PI * 2) / 3;
      ring.position.y = -0.35 + i * 0.48;
      this.rotorRingGroup.add(ring);
    }

    const counterTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.85, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.28,
        roughness: 0.2,
      })
    );
    counterTube.position.set(-1.35, -0.05, 0);
    counterTube.rotation.z = -0.22;
    this.rotorRingGroup.add(counterTube);

    this.centrifugeGroup.add(this.rotorRingGroup);
    this.group.add(this.centrifugeGroup);
  }

  private buildSyringe(): void {
    this.syringeGroup.userData.inspectId = 'prp_layer';

    const barrelMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      transmission: 0.55,
      depthWrite: false,
    });

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.75, 28), barrelMat);
    barrel.position.y = 1.1;
    this.syringeGroup.add(barrel);

    const flange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.05, 28),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.4 })
    );
    flange.position.y = 1.98;
    this.syringeGroup.add(flange);

    const fluidMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.88,
      roughness: 0.18,
    });
    this.syringeFluidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.25, 24), fluidMat);
    this.syringeFluidMesh.position.y = 0.85;
    this.syringeGroup.add(this.syringeFluidMesh);

    const stopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    stopper.position.y = 0.4;
    this.syringePlungerGroup.add(stopper);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.65, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
    );
    rod.position.y = 1.25;
    this.syringePlungerGroup.add(rod);

    const thumbPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
    );
    thumbPad.position.y = 2.08;
    this.syringePlungerGroup.add(thumbPad);

    this.syringeGroup.add(this.syringePlungerGroup);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.13, 0.22, 20),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
    );
    hub.position.y = 0.14;
    this.syringeGroup.add(hub);

    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.015, 2.15, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.18 })
    );
    needle.position.y = -0.98;
    this.syringeGroup.add(needle);

    this.group.add(this.syringeGroup);
  }

  private buildUltrasoundInjection(): void {
    const boneTex = createBoneTexture();
    const tendonTex = createFibrousTexture('#ebe4d8', '#ffffff', 52, 0.03);
    tendonTex.repeat.set(2.5, 1);

    // 1. Underlying sculpted Cortical Bone floor (e.g., lateral humeral epicondyle / tibial cortex)
    const boneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.1, -1.42, 0),
      new THREE.Vector3(-0.7, -1.32, 0),
      new THREE.Vector3(0.7, -1.3, 0),
      new THREE.Vector3(2.1, -1.45, 0),
    ]);
    const boneFloor = new THREE.Mesh(
      new THREE.TubeGeometry(boneCurve, 28, 0.26, 16, false),
      new THREE.MeshStandardMaterial({ map: boneTex, roughness: 0.56 })
    );
    boneFloor.scale.set(1, 0.72, 2.8);
    boneFloor.position.set(0, -0.38, -0.08);
    this.ultrasoundGroup.add(boneFloor);

    // 2. Longitudinal Tendon Band (translucent cutaway showing fibrillar tendon + intrasubstance partial tear)
    const tendonMat = new THREE.MeshStandardMaterial({
      map: tendonTex,
      color: 0xf3eee6,
      roughness: 0.44,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const tendonSheet = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 3.6, 12, 24), tendonMat);
    tendonSheet.rotation.z = Math.PI / 2;
    tendonSheet.scale.set(0.85, 1, 2.0);
    tendonSheet.position.set(0, -0.82, -0.06);
    this.ultrasoundGroup.add(tendonSheet);

    // 3. Subcutaneous fat & curved skin surface contour
    const subcutis = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.42, 1.4),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.7,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    subcutis.position.set(0, -0.42, -0.08);
    this.ultrasoundGroup.add(subcutis);

    const skinArch = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 1.42, 48, 1, true, -0.29, 0.58),
      new THREE.MeshStandardMaterial({
        color: 0xe6bfa3,
        roughness: 0.62,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    skinArch.rotation.x = Math.PI / 2;
    skinArch.position.set(0, -7.32, -0.08);
    this.ultrasoundGroup.add(skinArch);

    // 4. Translucent cyan Ultrasound Coupling Gel cushion under probe
    const gelPad = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.08, 0.44),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
      })
    );
    gelPad.position.set(0.25, -0.14, 0.02);
    this.ultrasoundGroup.add(gelPad);

    // 5. Neurovascular Bundle (Artery + Vein + Nerve) clearly visible so needle visibly avoids it!
    const nvGroup = new THREE.Group();
    nvGroup.userData.inspectId = 'neurovascular_bundle';
    this.arteryMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35, roughness: 0.35 })
    );
    this.arteryMesh.rotation.x = Math.PI / 2;
    this.arteryMesh.position.set(0.95, -0.52, -0.04);
    nvGroup.add(this.arteryMesh);

    const veinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    veinMesh.rotation.x = Math.PI / 2;
    veinMesh.position.set(1.12, -0.55, -0.04);
    nvGroup.add(veinMesh);

    const nerveMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 1.55, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.25, roughness: 0.35 })
    );
    nerveMesh.rotation.x = Math.PI / 2;
    nerveMesh.position.set(1.03, -0.43, -0.04);
    nvGroup.add(nerveMesh);
    this.ultrasoundGroup.add(nvGroup);

    // 6. Focal Partial Intrasubstance Tear Pocket inside tendon
    this.lesionGlowMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.85,
      roughness: 0.32,
    });
    this.lesionPocketMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 18), this.lesionGlowMat);
    this.lesionPocketMesh.scale.set(1.65, 0.58, 1.05);
    this.lesionPocketMesh.position.set(0.18, -0.82, 0);
    this.lesionPocketMesh.userData.inspectId = 'target_lesion';
    this.ultrasoundGroup.add(this.lesionPocketMesh);

    // 7. Linear Musculoskeletal Ultrasound Transducer Probe
    const probeGroup = new THREE.Group();
    probeGroup.userData.inspectId = 'ultrasound_probe';

    const probeFoot = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.2, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.45 })
    );
    probeFoot.position.y = 0.02;
    probeGroup.add(probeFoot);

    const probeBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.48, 0.86, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.25 })
    );
    probeBody.scale.set(1.25, 1, 0.65);
    probeBody.position.y = 0.54;
    probeGroup.add(probeBody);

    const probeLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.04, 0.41),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    probeLed.position.y = 0.14;
    probeGroup.add(probeLed);

    probeGroup.position.set(0.25, 0.0, 0.02);
    this.ultrasoundGroup.add(probeGroup);

    // 8. Translucent Ultrasound Fan Beam
    const beamTex = createUltrasoundBeamTexture();
    const beamGeo = new THREE.PlaneGeometry(1.65, 1.38);
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.usBeamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.usBeamMesh.position.set(0.25, -0.78, 0.14);
    this.usBeamMesh.userData.inspectId = 'ultrasound_probe';
    this.ultrasoundGroup.add(this.usBeamMesh);

    // 9. Luminous PRP droplets inside partial tear cleft
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const dropCount = 34;
    this.injectedDroplets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 10, 10), dropMat, dropCount);
    for (let i = 0; i < dropCount; i++) {
      this.dropletSeeds.push({
        phase: (i / dropCount) * Math.PI * 2,
        spreadX: Math.cos(i * 2.1) * (0.12 + (i % 5) * 0.065),
        spreadZ: Math.sin(i * 1.7) * (0.07 + (i % 4) * 0.05),
      });
    }
    this.ultrasoundGroup.add(this.injectedDroplets);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture(),
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(0.18, -0.82, 0.08);
    halo.scale.set(1.2, 0.78, 1);
    this.ultrasoundGroup.add(halo);

    this.group.add(this.ultrasoundGroup);
  }

  public update(progress: number, formulation: PrpFormulation, elapsed: number, dt: number): void {
    const p = clamp01(progress);

    const drawFill = smoothstep(0.02, 0.23, p);
    const spinAmount = smoothstep(0.24, 0.3, p) * (1 - smoothstep(0.49, 0.55, p));
    const stratify = smoothstep(0.32, 0.5, p);
    const extractPhase = smoothstep(0.54, 0.71, p);
    const injectBlend = smoothstep(0.75, 0.79, p);

    const tubeVis = 1 - smoothstep(0.71, 0.75, p);
    this.tubeAssembly.visible = tubeVis > 0.02;
    this.centrifugeGroup.visible = spinAmount > 0.02;
    this.ultrasoundGroup.visible = injectBlend > 0.02;

    this.tubeAssembly.position.set(0, 0.15, 0);
    this.tubeAssembly.rotation.z = spinAmount * 0.22 * Math.sin(elapsed * 1.5);
    if (spinAmount > 0.05) {
      this.rotorSpinAngle += dt * (4.5 + spinAmount * 14);
      this.rotorRingGroup.rotation.y = this.rotorSpinAngle;
    }

    const wholeScaleY = Math.max(0.001, drawFill);
    this.wholeBloodMesh.scale.set(1, wholeScaleY, 1);
    this.wholeBloodMesh.position.y = -1.31 + 1.16 * wholeScaleY;
    const wholeOpacity = (1 - stratify) * 0.72;
    (this.wholeBloodMesh.material as THREE.MeshPhysicalMaterial).opacity = wholeOpacity;
    this.wholeBloodMesh.visible = wholeOpacity > 0.03;

    const layerVis = stratify > 0.04;
    this.rbcLayerMesh.visible = layerVis;
    this.prpLayerMesh.visible = layerVis;
    this.pppLayerMesh.visible = layerVis;
    this.prpGlowRing.visible = stratify > 0.45 && extractPhase < 0.95;

    (this.rbcLayerMesh.material as THREE.MeshPhysicalMaterial).opacity = stratify * 0.9;
    this.prpMat.opacity = stratify * (0.94 - extractPhase * 0.52);
    this.prpMat.color.setHex(formulation === 'lp' ? 0xfbbf24 : 0xf97316);
    this.prpMat.emissive.setHex(formulation === 'lp' ? 0xd97706 : 0xea580c);
    (this.pppLayerMesh.material as THREE.MeshPhysicalMaterial).opacity = stratify * 0.36;

    const prpRemainScale = 1 - extractPhase * 0.58;
    this.prpLayerMesh.scale.set(1, Math.max(0.25, prpRemainScale), 1);
    this.prpGlowRing.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.04);

    for (let i = 0; i < this.rbcSeeds.length; i++) {
      const s = this.rbcSeeds[i];
      const swirl = elapsed * s.speed * (1 + spinAmount * 5) + s.angle;
      const mixedY = -1.2 + s.yRand * 2.1 * drawFill;
      const settledY = -1.26 + s.yRand * 0.9;
      const y = THREE.MathUtils.lerp(mixedY, settledY, stratify);
      this.dummy.position.set(Math.cos(swirl) * s.radius, y, Math.sin(swirl) * s.radius);
      this.dummy.rotation.set(elapsed + s.phase, swirl, s.phase);
      this.dummy.scale.setScalar(drawFill > 0.05 ? 1 : 0.001);
      this.dummy.updateMatrix();
      this.rbcInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.rbcInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.pltSeeds.length; i++) {
      const s = this.pltSeeds[i];
      const swirl = elapsed * s.speed * (1 + spinAmount * 6) + s.angle;
      const mixedY = -1.2 + s.yRand * 2.1 * drawFill;
      const settledY = -0.26 + s.yRand * 0.28;
      const y = THREE.MathUtils.lerp(mixedY, settledY, stratify);
      const extractedOut = extractPhase > 0.15 && i / this.pltSeeds.length < extractPhase * 0.72;
      this.dummy.position.set(Math.cos(swirl) * s.radius, y, Math.sin(swirl) * s.radius);
      this.dummy.rotation.set(0, swirl, 0);
      this.dummy.scale.setScalar(drawFill > 0.05 && !extractedOut ? 1.0 + stratify * 0.2 : 0.001);
      this.dummy.updateMatrix();
      this.pltInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.pltInstanced.instanceMatrix.needsUpdate = true;

    const activeWbcRatio = formulation === 'lp' ? 0.18 : 0.95;
    for (let i = 0; i < this.wbcSeeds.length; i++) {
      const s = this.wbcSeeds[i];
      const swirl = elapsed * s.speed + s.angle;
      const mixedY = -1.15 + s.yRand * 1.9 * drawFill;
      const settledY = -0.34 + s.yRand * 0.14;
      const y = THREE.MathUtils.lerp(mixedY, settledY, stratify);
      const showWbc = i / this.wbcSeeds.length <= activeWbcRatio || stratify < 0.4;
      this.dummy.position.set(Math.cos(swirl) * s.radius, y, Math.sin(swirl) * s.radius);
      this.dummy.scale.setScalar(drawFill > 0.05 && showWbc ? 1 : 0.001);
      this.dummy.updateMatrix();
      this.wbcInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.wbcInstanced.instanceMatrix.needsUpdate = true;

    const syringeActive = smoothstep(0.49, 0.56, p);
    this.syringeGroup.visible = syringeActive > 0.02;

    if (injectBlend < 0.5) {
      const desc = smoothstep(0.51, 0.62, p);
      this.syringeGroup.position.set(0, THREE.MathUtils.lerp(2.7, 1.0, desc), 0);
      this.syringeGroup.quaternion.identity();
      const fluidLevel = clamp01((p - 0.57) / 0.16);
      this.syringeFluidMesh.scale.set(1, Math.max(0.01, fluidLevel), 1);
      this.syringeFluidMesh.position.y = 0.26 + 0.6 * fluidLevel;
      this.syringePlungerGroup.position.y = fluidLevel * 1.15;
    } else {
      const advance = smoothstep(0.76, 0.9, p);
      const deliver = smoothstep(0.86, 0.98, p);
      const targetPos = new THREE.Vector3(0.18, -0.82, 0);
      const needleDir = new THREE.Vector3(1.85, -0.96, 0).normalize();
      const pullback = THREE.MathUtils.lerp(0.95, 0.0, advance);
      const tipDist = 2.055;
      this.syringeGroup.position.copy(targetPos).addScaledVector(needleDir, -(tipDist + pullback));
      this.syringeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), needleDir);

      const remainFluid = Math.max(0.05, 1 - deliver * 0.88);
      this.syringeFluidMesh.scale.set(1, remainFluid, 1);
      this.syringeFluidMesh.position.y = 0.26 + 0.6 * remainFluid;
      this.syringePlungerGroup.position.y = remainFluid * 1.15;
    }

    // Subtle arterial pulsation in neurovascular bundle
    const pulse = 1 + 0.08 * Math.sin(elapsed * 5.2);
    this.arteryMesh.scale.set(pulse, 1, pulse);

    const deliveryProgress = smoothstep(0.85, 0.99, p);
    this.lesionGlowMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0xfbbf24), deliveryProgress);
    this.lesionGlowMat.emissive.lerpColors(new THREE.Color(0x991b1b), new THREE.Color(0xd97706), deliveryProgress);
    this.lesionGlowMat.emissiveIntensity = 0.4 + deliveryProgress * 0.7;
    (this.usBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0.68 + 0.14 * Math.sin(elapsed * 3);

    for (let i = 0; i < this.dropletSeeds.length; i++) {
      const ds = this.dropletSeeds[i];
      const wave = (elapsed * 0.85 + ds.phase) % 1;
      const spread = deliveryProgress * (0.25 + wave * 0.85);
      this.dummy.position.set(
        0.18 + ds.spreadX * spread * 1.4,
        -0.82 + Math.sin(ds.phase + elapsed * 2) * 0.1 * spread,
        ds.spreadZ * spread * 1.2
      );
      const sc = deliveryProgress > 0.05 ? (1 - wave * 0.45) * deliveryProgress : 0.001;
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.injectedDroplets.setMatrixAt(i, this.dummy.matrix);
    }
    this.injectedDroplets.instanceMatrix.needsUpdate = true;
  }
}
