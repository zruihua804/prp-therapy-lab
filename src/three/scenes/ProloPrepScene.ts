import * as THREE from 'three';
import { PROLO_CONCENTRATIONS, type ProloConcentration } from '../../data/proloData';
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

/**
 * Prolotherapy Chapter 1: Chairside Concentration Compounding (12.5% / 15% / 25%)
 * + Real-Time Ultrasound-Guided Bone–Enthesis Multi-Point Injection.
 */
export class ProloPrepScene {
  public readonly group = new THREE.Group();

  // Stage 1: Compounding Bench
  private compoundingGroup = new THREE.Group();
  private mixSyringeGroup = new THREE.Group();
  private stockLiquidMesh!: THREE.Mesh;
  private diluentLiquidMesh!: THREE.Mesh;
  private plungerGroup = new THREE.Group();
  private swirlParticles!: THREE.InstancedMesh;
  private swirlSeeds: { ang: number; rad: number; y: number; speed: number }[] = [];

  // Stage 2–3: Ultrasound-Guided Bone–Enthesis Injection
  private ultrasoundGroup = new THREE.Group();
  private usBeamMesh!: THREE.Mesh;
  private usNeedleGroup = new THREE.Group();
  private enthesisGlowMat!: THREE.MeshStandardMaterial;
  private enthesisBoluses!: THREE.InstancedMesh;
  private bolusSeeds: { phase: number; ox: number; oy: number; oz: number }[] = [];
  private arteryMesh!: THREE.Mesh;
  private haloSprite!: THREE.Sprite;

  private dummy = new THREE.Object3D();

  constructor() {
    this.buildPedestal();
    this.buildCompoundingBench();
    this.buildUltrasoundEnthesisStage();
  }

  private buildPedestal(): void {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 3.0, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.35 })
    );
    pedestal.position.y = -1.78;
    pedestal.receiveShadow = true;
    this.group.add(pedestal);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.78, 0.02, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.4 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -1.7;
    this.group.add(rim);
  }

  private createGlassVial(
    x: number,
    z: number,
    liquidHex: number,
    emissiveHex: number,
    capHex: number,
    height = 1.45,
    radius = 0.36
  ): THREE.Group {
    const g = new THREE.Group();
    g.userData.inspectId = 'prolo_dextrose_vial';

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      transmission: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 28, 1, true), glassMat);
    body.position.y = height / 2 - 1.68;
    g.add(body);

    const bottom = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.05, 28),
      glassMat
    );
    bottom.position.y = -1.68;
    g.add(bottom);

    const liq = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, height * 0.72, 24),
      new THREE.MeshPhysicalMaterial({
        color: liquidHex,
        emissive: emissiveHex,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.68,
        roughness: 0.14,
      })
    );
    liq.position.y = -1.66 + (height * 0.72) / 2;
    liq.userData.inspectId = 'prolo_dextrose_vial';
    g.add(liq);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.72, 0.18, 24),
      glassMat
    );
    neck.position.y = -1.68 + height + 0.08;
    g.add(neck);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, 0.16, 24),
      new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.3, metalness: 0.2 })
    );
    cap.position.y = -1.68 + height + 0.22;
    g.add(cap);

    g.position.set(x, 0, z);
    return g;
  }

  private buildCompoundingBench(): void {
    // Three flanking sterile vials: 50% Dextrose Stock (teal), 0.9% Saline (clear ice), 1% Lidocaine (sky blue)
    const dextroseVial = this.createGlassVial(-1.45, -0.22, 0x14b8a6, 0x0d9488, 0x14b8a6, 1.55, 0.38);
    const salineVial = this.createGlassVial(1.38, -0.25, 0xe0f2fe, 0x38bdf8, 0x0284c7, 1.55, 0.38);
    const lidoVial = this.createGlassVial(1.88, 0.45, 0x7dd3fc, 0x0ea5e9, 0x38bdf8, 1.15, 0.28);
    this.compoundingGroup.add(dextroseVial, salineVial, lidoVial);

    // Central Upright 10 mL Graduated Mixing Syringe
    this.mixSyringeGroup.userData.inspectId = 'prolo_mix_syringe';
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      transmission: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 2.35, 36, 1, true), glassMat);
    barrel.position.y = 0.25;
    this.mixSyringeGroup.add(barrel);

    // Graduated tick rings around barrel
    const tickMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52 });
    for (let i = 0; i <= 8; i++) {
      const y = -0.78 + (i / 8) * 1.95;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.008, 6, 32), tickMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      this.mixSyringeGroup.add(ring);
    }

    const flange = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.09, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 })
    );
    flange.position.y = -0.94;
    this.mixSyringeGroup.add(flange);

    // Bottom fluid stratum: 50% Hypertonic Dextrose Stock (rich emerald-teal)
    // Pivot unit cylinder at y = 0..1 so scale.y controls height cleanly from bottom!
    const stockGeom = new THREE.CylinderGeometry(0.41, 0.41, 1.0, 32);
    stockGeom.translate(0, 0.5, 0);
    this.stockLiquidMesh = new THREE.Mesh(
      stockGeom,
      new THREE.MeshPhysicalMaterial({
        color: 0x14b8a6,
        emissive: 0x0d9488,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.84,
        roughness: 0.14,
      })
    );
    this.stockLiquidMesh.position.y = -0.82;
    this.stockLiquidMesh.userData.inspectId = 'prolo_mix_syringe';
    this.mixSyringeGroup.add(this.stockLiquidMesh);

    // Upper fluid stratum: 0.9% Normal Saline + 1% Lidocaine diluent (translucent aqua)
    const dilGeom = new THREE.CylinderGeometry(0.41, 0.41, 1.0, 32);
    dilGeom.translate(0, 0.5, 0);
    this.diluentLiquidMesh = new THREE.Mesh(
      dilGeom,
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.18,
        transparent: true,
        opacity: 0.56,
        roughness: 0.1,
      })
    );
    this.diluentLiquidMesh.userData.inspectId = 'prolo_mix_syringe';
    this.mixSyringeGroup.add(this.diluentLiquidMesh);

    // Swirling mixing glucose micro-beads inside syringe
    this.swirlParticles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x2dd4bf, emissiveIntensity: 0.8 }),
      24
    );
    for (let i = 0; i < 24; i++) {
      this.swirlSeeds.push({
        ang: (i / 24) * Math.PI * 2,
        rad: 0.08 + ((i * 31) % 10) * 0.028,
        y: -0.7 + ((i * 47) % 100) / 55,
        speed: 1.2 + (i % 4) * 0.35,
      });
    }
    this.mixSyringeGroup.add(this.swirlParticles);

    // Plunger extending downward (standard upright draw look)
    const stopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    stopper.position.y = -0.9;
    this.plungerGroup.add(stopper);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.85, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
    );
    rod.position.y = -1.35;
    this.plungerGroup.add(rod);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.07, 24),
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.3 })
    );
    pad.position.y = -1.78;
    this.plungerGroup.add(pad);
    this.mixSyringeGroup.add(this.plungerGroup);

    // Hub + needle cap at top
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.22, 20),
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.3 })
    );
    hub.position.y = 1.52;
    this.mixSyringeGroup.add(hub);

    const topNeedle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.022, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.18 })
    );
    topNeedle.position.y = 2.05;
    this.mixSyringeGroup.add(topNeedle);

    this.mixSyringeGroup.position.set(0, 0.16, 0.15);
    this.compoundingGroup.add(this.mixSyringeGroup);
    this.group.add(this.compoundingGroup);
  }

  private buildUltrasoundEnthesisStage(): void {
    const boneTex = createBoneTexture();
    const ligTex = createFibrousTexture('#ebe4d8', '#ffffff', 52, 0.035);
    ligTex.repeat.set(2.5, 1);

    // 1. Cortical Bone Enthesis Step (right half rising slightly as bony attachment ridge, e.g. fibula/tibia enthesis)
    const boneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.1, -1.44, 0),
      new THREE.Vector3(-0.6, -1.36, 0),
      new THREE.Vector3(0.45, -1.16, 0),
      new THREE.Vector3(2.05, -1.12, 0),
    ]);
    const boneMesh = new THREE.Mesh(
      new THREE.TubeGeometry(boneCurve, 28, 0.28, 16, false),
      new THREE.MeshStandardMaterial({ map: boneTex, roughness: 0.56 })
    );
    boneMesh.scale.set(1, 0.72, 2.8);
    boneMesh.position.set(0, -0.36, -0.08);
    this.ultrasoundGroup.add(boneMesh);

    // 2. Longitudinal Ligament / Tendon attaching onto the cortical bone step at x ≈ +0.35
    const ligSheet = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 2.75, 12, 24),
      new THREE.MeshStandardMaterial({
        map: ligTex,
        color: 0xf3eee6,
        roughness: 0.44,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
    );
    ligSheet.rotation.z = Math.PI / 2 - 0.06;
    ligSheet.scale.set(0.76, 1, 2.0);
    ligSheet.position.set(-0.55, -0.84, -0.06);
    this.ultrasoundGroup.add(ligSheet);

    // 3. Target Bone–Enthesis Attachment Zone (red baseline strain -> glowing teal osmotic peppering)
    this.enthesisGlowMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.78,
      roughness: 0.36,
    });
    const enthesisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 18), this.enthesisGlowMat);
    enthesisMesh.scale.set(1.45, 0.62, 1.15);
    enthesisMesh.position.set(0.25, -0.92, 0);
    enthesisMesh.userData.inspectId = 'prolo_enthesis';
    this.ultrasoundGroup.add(enthesisMesh);

    // Subcutaneous tissue & curved skin arch
    const skinArch = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 1.42, 48, 1, true, -0.29, 0.58),
      new THREE.MeshStandardMaterial({
        color: 0xe6bfa3,
        roughness: 0.62,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    skinArch.rotation.x = Math.PI / 2;
    skinArch.position.set(0, -7.32, -0.08);
    this.ultrasoundGroup.add(skinArch);

    const gelPad = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.08, 0.44),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, roughness: 0.1 })
    );
    gelPad.position.set(0.22, -0.14, 0.02);
    this.ultrasoundGroup.add(gelPad);

    // Neurovascular bundle safely offset on the right
    const nvGroup = new THREE.Group();
    nvGroup.userData.inspectId = 'neurovascular_bundle';
    this.arteryMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 })
    );
    this.arteryMesh.rotation.x = Math.PI / 2;
    this.arteryMesh.position.set(1.16, -0.52, -0.04);
    nvGroup.add(this.arteryMesh);

    const vein = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    vein.rotation.x = Math.PI / 2;
    vein.position.set(1.33, -0.55, -0.04);
    nvGroup.add(vein);

    const nerve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 1.55, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.25 })
    );
    nerve.rotation.x = Math.PI / 2;
    nerve.position.set(1.25, -0.43, -0.04);
    nvGroup.add(nerve);
    this.ultrasoundGroup.add(nvGroup);

    // Linear Musculoskeletal Ultrasound Probe
    const probeGroup = new THREE.Group();
    probeGroup.userData.inspectId = 'ultrasound_probe';
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.2, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.45 })
    );
    probeGroup.add(foot);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.48, 0.86, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.25 })
    );
    body.scale.set(1.25, 1, 0.65);
    body.position.y = 0.52;
    probeGroup.add(body);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.04, 0.41),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf })
    );
    led.position.y = 0.94;
    probeGroup.add(led);
    probeGroup.position.set(0.22, 0.0, 0.02);
    this.ultrasoundGroup.add(probeGroup);

    // Acoustic fan beam
    this.usBeamMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 1.48),
      new THREE.MeshBasicMaterial({
        map: createUltrasoundBeamTexture(),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.usBeamMesh.position.set(0.22, -0.84, 0.18);
    this.ultrasoundGroup.add(this.usBeamMesh);

    // In-plane needle advancing toward bony enthesis junction (0.25, -0.92, 0)
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.013, 2.35, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.14 })
    );
    shaft.rotation.z = Math.PI / 2 - 0.36;
    this.usNeedleGroup.add(shaft);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.72, 16),
      new THREE.MeshPhysicalMaterial({ color: 0x14b8a6, transparent: true, opacity: 0.76, roughness: 0.15 })
    );
    barrel.rotation.z = Math.PI / 2 - 0.36;
    barrel.position.set(-1.32, 0.50, 0);
    this.usNeedleGroup.add(barrel);
    this.ultrasoundGroup.add(this.usNeedleGroup);

    // Multi-point hypertonic dextrose micro-boluses fanning at enthesis
    this.enthesisBoluses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0d9488, emissiveIntensity: 0.85 }),
      20
    );
    this.enthesisBoluses.userData.inspectId = 'prolo_osmotic_signal';
    for (let i = 0; i < 20; i++) {
      this.bolusSeeds.push({
        phase: i * 0.55,
        ox: (((i * 37) % 100) / 100 - 0.5) * 0.75,
        oy: (((i * 53) % 100) / 100 - 0.5) * 0.18,
        oz: (((i * 71) % 100) / 100 - 0.5) * 0.62,
      });
    }
    this.ultrasoundGroup.add(this.enthesisBoluses);

    this.haloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#ccfbf1', '#14b8a6'),
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.haloSprite.position.set(0.25, -0.92, 0.12);
    this.haloSprite.scale.set(1.2, 0.65, 1);
    this.ultrasoundGroup.add(this.haloSprite);

    this.group.add(this.ultrasoundGroup);
  }

  public update(progress: number, concentration: ProloConcentration, elapsed: number): void {
    const p = clamp01(progress);
    const isMixStage = p < 0.34;

    this.compoundingGroup.visible = isMixStage;
    this.ultrasoundGroup.visible = !isMixStage;

    if (isMixStage) {
      const spec = PROLO_CONCENTRATIONS[concentration];
      const totalLiquidH = 1.85;
      const stockH = totalLiquidH * spec.dextroseRatio;
      const dilH = totalLiquidH - stockH;

      // Dynamically resize teal 50% Dextrose column vs clear diluent column inside 10mL syringe!
      this.stockLiquidMesh.scale.set(1, stockH, 1);
      this.diluentLiquidMesh.position.y = -0.82 + stockH;
      this.diluentLiquidMesh.scale.set(1, dilH, 1);

      this.mixSyringeGroup.rotation.y = elapsed * 0.42;

      for (let i = 0; i < this.swirlSeeds.length; i++) {
        const s = this.swirlSeeds[i];
        const a = s.ang + elapsed * s.speed;
        const py = -0.75 + ((s.y + elapsed * 0.18) % totalLiquidH);
        this.dummy.position.set(Math.cos(a) * s.rad, py, Math.sin(a) * s.rad);
        this.dummy.scale.setScalar(0.8 + 0.3 * Math.sin(elapsed * 2 + i));
        this.dummy.updateMatrix();
        this.swirlParticles.setMatrixAt(i, this.dummy.matrix);
      }
      this.swirlParticles.instanceMatrix.needsUpdate = true;
      return;
    }

    // Ultrasound-Guided Enthesis Multi-Point Injection (0.34 .. 1.0)
    const advance = smoothstep(0.36, 0.66, p);
    const inject = smoothstep(0.68, 0.96, p);

    const tipX = THREE.MathUtils.lerp(-1.25, 0.24, advance);
    const tipY = THREE.MathUtils.lerp(-0.28, -0.90, advance);
    // Needle rotation.z = PI/2 - 0.36 -> half-length 1.175 tip vector = (+1.099, -0.415)
    this.usNeedleGroup.position.set(tipX - 1.10, tipY + 0.41, 0);

    const pulse = 1 + 0.08 * Math.sin(elapsed * 5.2);
    this.arteryMesh.scale.set(pulse, 1, pulse);

    this.enthesisGlowMat.color.lerpColors(new THREE.Color(0xef4444), new THREE.Color(0x2dd4bf), inject);
    this.enthesisGlowMat.emissive.lerpColors(new THREE.Color(0xb91c1c), new THREE.Color(0x0d9488), inject);
    (this.haloSprite.material as THREE.SpriteMaterial).opacity = inject * 0.65;
    this.haloSprite.scale.set(0.75 + inject * 1.1, 0.45 + inject * 0.4, 1);

    for (let i = 0; i < this.bolusSeeds.length; i++) {
      const s = this.bolusSeeds[i];
      this.dummy.position.set(
        0.25 + s.ox * inject + Math.sin(elapsed * 1.3 + s.phase) * 0.025,
        -0.90 + s.oy * inject,
        s.oz * inject
      );
      this.dummy.scale.setScalar(inject > 0.04 ? inject * (0.75 + 0.25 * Math.sin(elapsed * 2 + s.phase)) : 0.001);
      this.dummy.updateMatrix();
      this.enthesisBoluses.setMatrixAt(i, this.dummy.matrix);
    }
    this.enthesisBoluses.instanceMatrix.needsUpdate = true;
  }
}
