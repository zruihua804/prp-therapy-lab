import * as THREE from 'three';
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
 * Steroid Chapter 1: 1 mL Compound Betamethasone + 2 mL Lidocaine + 2 mL 0.9% NaCl (Total 5 mL)
 * + Ultrasound-Guided Peritendinous Synovial Sheath Injection (never intratendinous).
 */
export class SteroidPrepScene {
  public readonly group = new THREE.Group();

  // Stage 1: Compounding Bench
  private benchGroup = new THREE.Group();
  private syringeGroup = new THREE.Group();
  private plungerGroup = new THREE.Group();
  private microCrystals!: THREE.InstancedMesh;
  private crystalSeeds: { ang: number; rad: number; y: number; speed: number }[] = [];

  // Stage 2–3: Ultrasound-Guided Tendon Sheath Injection Cutaway
  private ultrasoundGroup = new THREE.Group();
  private usBeamMesh!: THREE.Mesh;
  private usNeedleGroup = new THREE.Group();
  private sheathInflamMat!: THREE.MeshPhysicalMaterial;
  private sheathInflamMesh!: THREE.Mesh;
  private steroidPoolMat!: THREE.MeshPhysicalMaterial;
  private steroidPoolMesh!: THREE.Mesh;
  private suspensionSpecks!: THREE.InstancedMesh;
  private speckSeeds: { phase: number; ox: number; oy: number; oz: number }[] = [];
  private arteryMesh!: THREE.Mesh;
  private haloSprite!: THREE.Sprite;

  private dummy = new THREE.Object3D();

  constructor() {
    this.buildPedestal();
    this.buildCompoundingBench();
    this.buildUltrasoundSheathStage();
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
      new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.4 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -1.7;
    this.group.add(rim);
  }

  private createVial(
    x: number,
    z: number,
    liquidHex: number,
    emissiveHex: number,
    capHex: number,
    liqRatio: number,
    height: number,
    radius: number,
    inspectId: string,
    opacity = 0.72
  ): THREE.Group {
    const g = new THREE.Group();
    g.userData.inspectId = inspectId;

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      transmission: 0.58,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 28, 1, true), glassMat);
    body.position.y = height / 2 - 1.68;
    g.add(body);

    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.05, 28), glassMat);
    bottom.position.y = -1.68;
    g.add(bottom);

    const liqH = height * liqRatio;
    const liq = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, liqH, 24),
      new THREE.MeshPhysicalMaterial({
        color: liquidHex,
        emissive: emissiveHex,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity,
        roughness: 0.14,
      })
    );
    liq.position.y = -1.66 + liqH / 2;
    liq.userData.inspectId = inspectId;
    g.add(liq);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.46, radius * 0.72, 0.16, 24),
      glassMat
    );
    neck.position.y = -1.68 + height + 0.07;
    g.add(neck);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.15, 24),
      new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.28, metalness: 0.2 })
    );
    cap.position.y = -1.68 + height + 0.2;
    g.add(cap);

    g.position.set(x, 0, z);
    return g;
  }

  private buildCompoundingBench(): void {
    // 1. Compound Betamethasone 1 mL ampoule/vial (milky-white microcrystal suspension, amber/rose cap)
    const betamethasoneVial = this.createVial(
      -1.5,
      -0.18,
      0xf8fafc,
      0xfbbf24,
      0xfb7185,
      0.56,
      1.12,
      0.28,
      'steroid_betamethasone',
      0.86
    );
    // 2. Lidocaine 2 mL (sky blue tint)
    const lidocaineVial = this.createVial(
      1.28,
      0.16,
      0x7dd3fc,
      0x0284c7,
      0x38bdf8,
      0.74,
      1.42,
      0.34,
      'steroid_lidocaine_saline',
      0.66
    );
    // 3. 0.9% NaCl Saline 2 mL (crystal clear)
    const salineVial = this.createVial(
      1.86,
      -0.36,
      0xe0f2fe,
      0x38bdf8,
      0x94a3b8,
      0.74,
      1.42,
      0.34,
      'steroid_lidocaine_saline',
      0.52
    );
    this.benchGroup.add(betamethasoneVial, lidocaineVial, salineVial);

    // Central 5 mL Syringe showing exact 1 mL : 2 mL : 2 mL (20% : 40% : 40%) strata
    this.syringeGroup.userData.inspectId = 'steroid_syringe_5ml';
    const barrelMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      transmission: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.35, 36, 1, true), barrelMat);
    barrel.position.y = 0.22;
    this.syringeGroup.add(barrel);

    for (let i = 1; i <= 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.425, 0.008, 6, 36),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.82 + i * 0.37;
      this.syringeGroup.add(ring);
    }

    const colH = 1.85;
    const yBase = -0.82;
    const hBeta = colH * 0.2;
    const hLido = colH * 0.4;
    const hSaline = colH * 0.4;

    // Layer 1 (20% = 1 mL Betamethasone milky suspension)
    const betaLayer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, hBeta, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.88,
        roughness: 0.16,
      })
    );
    betaLayer.position.y = yBase + hBeta / 2;
    betaLayer.userData.inspectId = 'steroid_betamethasone';
    this.syringeGroup.add(betaLayer);

    // Layer 2 (40% = 2 mL Lidocaine sky-blue)
    const lidoLayer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, hLido, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.54,
        roughness: 0.1,
      })
    );
    lidoLayer.position.y = yBase + hBeta + hLido / 2;
    lidoLayer.userData.inspectId = 'steroid_lidocaine_saline';
    this.syringeGroup.add(lidoLayer);

    // Layer 3 (40% = 2 mL Saline clear top)
    const salLayer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, hSaline, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.36,
        roughness: 0.08,
      })
    );
    salLayer.position.y = yBase + hBeta + hLido + hSaline / 2;
    salLayer.userData.inspectId = 'steroid_syringe_5ml';
    this.syringeGroup.add(salLayer);

    // Drifting pearlescent steroid microcrystals suspended inside the 5 mL syringe
    this.microCrystals = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.022, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfde047,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      }),
      36
    );
    for (let i = 0; i < 36; i++) {
      this.crystalSeeds.push({
        ang: i * 0.72,
        rad: 0.06 + ((i * 19) % 100) * 0.0024,
        y: yBase + ((i * 31) % 100) * 0.0175,
        speed: 0.65 + (i % 5) * 0.16,
      });
    }
    this.microCrystals.userData.inspectId = 'steroid_crystal_flare';
    this.syringeGroup.add(this.microCrystals);

    // Syringe tip cap & flange
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.32, 20),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.28 })
    );
    cap.position.y = 1.54;
    this.syringeGroup.add(cap);

    const flange = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.09, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 })
    );
    flange.position.y = -0.95;
    this.syringeGroup.add(flange);

    const plungerSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.12, 28),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    plungerSeal.position.y = -0.88;
    const plungerRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.76, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
    );
    plungerRod.position.y = -1.28;
    const thumbPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.07, 24),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.32 })
    );
    thumbPad.position.y = -1.66;
    this.plungerGroup.add(plungerSeal, plungerRod, thumbPad);
    this.syringeGroup.add(this.plungerGroup);

    this.benchGroup.add(this.syringeGroup);
    this.group.add(this.benchGroup);
  }

  private buildUltrasoundSheathStage(): void {
    const boneTex = createBoneTexture();
    const tendonTex = createFibrousTexture('#ede5d8', '#ffffff', 52, 0.04);

    // Cortical bone floor
    const boneFloor = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.32, 1.55),
      new THREE.MeshStandardMaterial({ map: boneTex, color: 0xefe7da, roughness: 0.62 })
    );
    boneFloor.position.set(0, -1.48, -0.05);
    boneFloor.receiveShadow = true;
    this.ultrasoundGroup.add(boneFloor);

    // Healthy intact tendon core (NEVER pierced by needle!)
    const tendon = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 2.9, 12, 24),
      new THREE.MeshStandardMaterial({ map: tendonTex, color: 0xf5efe6, roughness: 0.44 })
    );
    tendon.rotation.z = Math.PI / 2;
    tendon.scale.set(0.75, 1, 1.35);
    tendon.position.set(-0.08, -1.04, -0.04);
    tendon.userData.inspectId = 'steroid_ptt_tendon';
    this.ultrasoundGroup.add(tendon);

    // Swollen inflamed red synovial tendon sheath surrounding tendon (especially superior-peritendinous pocket)
    this.sheathInflamMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.48,
      roughness: 0.3,
      depthWrite: false,
    });
    this.sheathInflamMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), this.sheathInflamMat);
    this.sheathInflamMesh.scale.set(2.25, 0.46, 1.32);
    this.sheathInflamMesh.position.set(0.05, -0.92, -0.04);
    this.sheathInflamMesh.userData.inspectId = 'steroid_sheath_inflammation';
    this.ultrasoundGroup.add(this.sheathInflamMesh);

    // Expanding pearlescent-white / warm-amber steroid bolus inside synovial sheath ABOVE intact tendon
    this.steroidPoolMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.38,
      transparent: true,
      opacity: 0.72,
      roughness: 0.14,
      depthWrite: false,
    });
    this.steroidPoolMesh = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 16), this.steroidPoolMat);
    this.steroidPoolMesh.scale.set(2.1, 0.28, 1.15);
    this.steroidPoolMesh.position.set(0.08, -0.78, 0.02);
    this.steroidPoolMesh.userData.inspectId = 'steroid_syringe_5ml';
    this.ultrasoundGroup.add(this.steroidPoolMesh);

    // Dispersing microcrystal specks around the sheath cavity
    this.suspensionSpecks = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.75 }),
      20
    );
    for (let i = 0; i < 20; i++) {
      this.speckSeeds.push({
        phase: i * 0.55,
        ox: (((i * 37) % 100) / 100 - 0.5) * 1.45,
        oy: (((i * 53) % 100) / 100 - 0.5) * 0.12,
        oz: (((i * 71) % 100) / 100 - 0.5) * 0.62,
      });
    }
    this.suspensionSpecks.userData.inspectId = 'steroid_crystal_flare';
    this.ultrasoundGroup.add(this.suspensionSpecks);

    // Offset neurovascular bundle safely avoided on right side
    const nvGroup = new THREE.Group();
    nvGroup.userData.inspectId = 'neurovascular_bundle';
    this.arteryMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 })
    );
    this.arteryMesh.rotation.x = Math.PI / 2;
    this.arteryMesh.position.set(1.22, -0.6, -0.04);
    nvGroup.add(this.arteryMesh);

    const vein = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    vein.rotation.x = Math.PI / 2;
    vein.position.set(1.38, -0.63, -0.04);
    nvGroup.add(vein);

    const nerve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 1.55, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.25 })
    );
    nerve.rotation.x = Math.PI / 2;
    nerve.position.set(1.3, -0.5, -0.04);
    nvGroup.add(nerve);
    this.ultrasoundGroup.add(nvGroup);

    // Linear Ultrasound Probe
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
      new THREE.MeshBasicMaterial({ color: 0xfb7185 })
    );
    led.position.y = 0.94;
    probeGroup.add(led);
    probeGroup.position.set(0.18, 0.0, 0.02);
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
    this.usBeamMesh.position.set(0.18, -0.84, 0.18);
    this.ultrasoundGroup.add(this.usBeamMesh);

    // In-plane needle entering cleanly ABOVE intact tendon inside synovial sheath space
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.013, 2.35, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.14 })
    );
    shaft.rotation.z = Math.PI / 2 - 0.25;
    this.usNeedleGroup.add(shaft);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.72, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.8, roughness: 0.15 })
    );
    barrel.rotation.z = Math.PI / 2 - 0.25;
    barrel.position.set(-1.38, 0.35, 0);
    this.usNeedleGroup.add(barrel);

    this.haloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#fef3c7', '#fb7185'),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.haloSprite.scale.set(0.9, 0.55, 1);
    this.haloSprite.position.set(0.14, -0.78, 0.08);
    this.ultrasoundGroup.add(this.haloSprite);
    this.ultrasoundGroup.add(this.usNeedleGroup);

    this.ultrasoundGroup.visible = false;
    this.group.add(this.ultrasoundGroup);
  }

  public update(prepProgress: number, elapsed: number): void {
    const isUsStage = prepProgress >= 0.34;
    this.benchGroup.visible = !isUsStage;
    this.ultrasoundGroup.visible = isUsStage;

    if (!isUsStage) {
      this.syringeGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.14;
      for (let i = 0; i < 36; i++) {
        const s = this.crystalSeeds[i];
        const a = s.ang + elapsed * s.speed;
        const r = s.rad + Math.sin(elapsed * 2 + i) * 0.025;
        this.dummy.position.set(Math.cos(a) * r, s.y + Math.sin(elapsed * 1.4 + i) * 0.03, Math.sin(a) * r);
        this.dummy.rotation.set(a, a * 0.7, 0);
        this.dummy.scale.setScalar(0.85 + Math.sin(elapsed * 3 + i) * 0.25);
        this.dummy.updateMatrix();
        this.microCrystals.setMatrixAt(i, this.dummy.matrix);
      }
      this.microCrystals.instanceMatrix.needsUpdate = true;
      return;
    }

    const advance = smoothstep(0.36, 0.66, prepProgress);
    const inject = smoothstep(0.68, 0.96, prepProgress);

    const pulse = 1 + 0.07 * Math.sin(elapsed * 5.8);
    this.arteryMesh.scale.set(pulse, 1, pulse);

    // Needle tip approaches sheath space cleanly ABOVE tendon (-0.78)
    const tipX = THREE.MathUtils.lerp(-1.45, 0.08, advance);
    const tipY = THREE.MathUtils.lerp(-0.34, -0.76, advance);
    this.usNeedleGroup.position.set(tipX - 0.95, tipY + 0.25, 0.02);

    this.sheathInflamMat.opacity = THREE.MathUtils.lerp(0.54, 0.14, inject);
    const sheathYScale = THREE.MathUtils.lerp(0.52, 0.34, inject);
    this.sheathInflamMesh.scale.set(2.25, sheathYScale, 1.32);

    this.steroidPoolMesh.visible = inject > 0.02;
    this.steroidPoolMesh.scale.set(0.75 + 1.45 * inject, 0.16 + 0.14 * inject, 0.65 + 0.58 * inject);
    this.steroidPoolMat.opacity = 0.2 + 0.56 * inject;
    this.haloSprite.material.opacity = 0.15 + 0.58 * inject;

    for (let i = 0; i < 20; i++) {
      const s = this.speckSeeds[i];
      const scatter = 0.25 + 0.85 * inject;
      this.dummy.position.set(
        0.08 + s.ox * scatter,
        -0.78 + s.oy * scatter + Math.sin(elapsed * 2 + s.phase) * 0.02,
        s.oz * scatter
      );
      this.dummy.scale.setScalar(inject > 0.04 ? 0.45 + 0.65 * inject : 0.001);
      this.dummy.updateMatrix();
      this.suspensionSpecks.setMatrixAt(i, this.dummy.matrix);
    }
    this.suspensionSpecks.instanceMatrix.needsUpdate = true;
  }
}
