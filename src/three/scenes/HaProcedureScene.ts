import * as THREE from 'three';
import type { HaFormulation } from '../../data/haData';
import { buildCenteredTube } from '../anatomyGeometry';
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
 * HA Chapter 1: Sterile Prefilled Viscoelastic Gel + Ultrasound-Guided Gliding Plane / Bursa Hydro-Distension.
 * Clearly distinguishes linear vs crosslinked polymer networks and demonstrates needle placement into
 * the bursal / peritendinous gliding space cleanly ABOVE intact tendon fibers while avoiding neurovascular structures.
 */
export class HaProcedureScene {
  public readonly group = new THREE.Group();

  private syringeGroup = new THREE.Group();
  private gelColumnMesh!: THREE.Mesh;
  private plungerGroup = new THREE.Group();
  private linearHelicesGroup = new THREE.Group();
  private crosslinkedLatticeGroup = new THREE.Group();

  private ultrasoundGroup = new THREE.Group();
  private usBeamMesh!: THREE.Mesh;
  private usNeedleGroup = new THREE.Group();
  private bursaCavityMesh!: THREE.Mesh;
  private bursaCavityMat!: THREE.MeshPhysicalMaterial;
  private bursaRoofMesh!: THREE.Mesh;
  private gelSpreadCushion!: THREE.Mesh;
  private gelSpreadMat!: THREE.MeshPhysicalMaterial;
  private gelDroplets!: THREE.InstancedMesh;
  private dropletSeeds: { phase: number; ox: number; oy: number; oz: number }[] = [];
  private arteryMesh!: THREE.Mesh;
  private haloSprite!: THREE.Sprite;

  private dummy = new THREE.Object3D();

  constructor() {
    this.buildPedestal();
    this.buildPrefilledSyringe();
    this.buildUltrasoundGlidingPlane();
  }

  private buildPedestal(): void {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 2.95, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.35 })
    );
    pedestal.position.y = -1.78;
    pedestal.receiveShadow = true;
    this.group.add(pedestal);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.72, 0.02, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.38 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -1.7;
    this.group.add(rim);
  }

  private buildPrefilledSyringe(): void {
    this.syringeGroup.userData.inspectId = 'ha_syringe';

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0.65,
      thickness: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.55, 36, 1, true), glassMat);
    barrel.position.y = 0.2;
    this.syringeGroup.add(barrel);

    // Flange finger grip
    const flange = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.09, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.15 })
    );
    flange.position.y = 1.48;
    this.syringeGroup.add(flange);

    // Translucent sapphire-violet viscoelastic HA gel inside barrel
    const gelMat = new THREE.MeshPhysicalMaterial({
      color: 0x8b5cf6,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.32,
      roughness: 0.1,
      transparent: true,
      opacity: 0.56,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    this.gelColumnMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 2.05, 32), gelMat);
    this.gelColumnMesh.position.y = 0.0;
    this.gelColumnMesh.userData.inspectId = 'ha_syringe';
    this.syringeGroup.add(this.gelColumnMesh);

    // Polymer architecture visible inside barrel: Linear chains vs Crosslinked 3D lattice
    const linearMat = new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const y = THREE.MathUtils.lerp(-0.9, 0.9, t);
        const r = 0.18 + 0.04 * Math.sin(t * Math.PI * 4 + i);
        pts.push(new THREE.Vector3(Math.cos(ang + t * 2.5) * r, y, Math.sin(ang + t * 2.5) * r));
      }
      const built = buildCenteredTube(pts, 20, 0.022, 6);
      const m = new THREE.Mesh(built.geometry, linearMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'ha_polymer_chain';
      this.linearHelicesGroup.add(m);
    }
    this.syringeGroup.add(this.linearHelicesGroup);

    const crossMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.6,
      roughness: 0.18,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const y = THREE.MathUtils.lerp(-0.9, 0.9, t);
        const r = 0.12 + (i % 2) * 0.13;
        pts.push(new THREE.Vector3(Math.cos(ang + t * 5.2) * r, y, Math.sin(ang + t * 5.2) * r));
      }
      const built = buildCenteredTube(pts, 22, 0.024, 6);
      const m = new THREE.Mesh(built.geometry, crossMat);
      m.position.copy(built.center);
      m.userData.inspectId = 'ha_polymer_chain';
      this.crosslinkedLatticeGroup.add(m);
    }
    // Crosslink bridges
    for (let k = 0; k < 6; k++) {
      const y = -0.7 + k * 0.28;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 8, 20), crossMat);
      ring.rotation.x = Math.PI / 2 + (k % 2 === 0 ? 0.25 : -0.25);
      ring.position.y = y;
      this.crosslinkedLatticeGroup.add(ring);
    }
    this.crosslinkedLatticeGroup.visible = false;
    this.syringeGroup.add(this.crosslinkedLatticeGroup);

    // Plunger rod + stopper
    const stopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.39, 0.18, 28),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    stopper.position.y = 1.05;
    this.plungerGroup.add(stopper);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.35, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
    );
    rod.position.y = 1.78;
    this.plungerGroup.add(rod);

    const thumbPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.3 })
    );
    thumbPad.position.y = 2.46;
    this.plungerGroup.add(thumbPad);
    this.syringeGroup.add(this.plungerGroup);

    // Luer hub + fine sterile needle
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.24, 20),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.3 })
    );
    hub.position.y = -1.16;
    this.syringeGroup.add(hub);

    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.014, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.18 })
    );
    needle.position.y = -1.78;
    this.syringeGroup.add(needle);

    this.syringeGroup.position.set(0, 0.12, 0);
    this.group.add(this.syringeGroup);
  }

  private buildUltrasoundGlidingPlane(): void {
    const boneTex = createBoneTexture();
    const tendonTex = createFibrousTexture('#ebe4d8', '#ffffff', 52, 0.03);
    tendonTex.repeat.set(2.5, 1);

    // 1. Sculpted Cortical Bone floor (greater tuberosity / lateral femoral condyle)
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

    // 2. Intact Underlying Tendon Sheet (protected — needle stays CLEANLY above it!)
    const tendonMat = new THREE.MeshStandardMaterial({
      map: tendonTex,
      color: 0xf3eee6,
      roughness: 0.42,
      transparent: true,
      opacity: 0.72,
    });
    const tendonSheet = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 3.6, 12, 24), tendonMat);
    tendonSheet.rotation.z = Math.PI / 2;
    tendonSheet.scale.set(0.75, 1, 2.1);
    tendonSheet.position.set(0, -1.04, -0.06);
    this.ultrasoundGroup.add(tendonSheet);

    // 3. Bursal / Paratenon Gliding Space (target compartment between tendon & overlying roof)
    this.bursaCavityMat = new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0x991b1b,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.42,
      roughness: 0.35,
      depthWrite: false,
    });
    this.bursaCavityMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), this.bursaCavityMat);
    this.bursaCavityMesh.scale.set(2.15, 0.22, 1.35);
    this.bursaCavityMesh.position.set(0.1, -0.72, 0);
    this.bursaCavityMesh.userData.inspectId = 'ha_bursa_plane';
    this.ultrasoundGroup.add(this.bursaCavityMesh);

    // Overlying bursal / deltoid roof layer that hydro-distends upward when HA enters
    this.bursaRoofMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 3.5, 10, 20),
      new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        roughness: 0.58,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    this.bursaRoofMesh.rotation.z = Math.PI / 2;
    this.bursaRoofMesh.scale.set(0.65, 1, 2.2);
    this.bursaRoofMesh.position.set(0, -0.58, -0.06);
    this.ultrasoundGroup.add(this.bursaRoofMesh);

    // Expanding translucent sapphire-violet HA cushion hydro-distending the gliding plane
    this.gelSpreadMat = new THREE.MeshPhysicalMaterial({
      color: 0xa78bfa,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.65,
      roughness: 0.12,
      clearcoat: 0.9,
      depthWrite: false,
    });
    this.gelSpreadCushion = new THREE.Mesh(new THREE.SphereGeometry(0.45, 26, 18), this.gelSpreadMat);
    this.gelSpreadCushion.scale.set(2.35, 0.34, 1.45);
    this.gelSpreadCushion.position.set(0.1, -0.72, 0);
    this.gelSpreadCushion.userData.inspectId = 'ha_gel_cushion';
    this.ultrasoundGroup.add(this.gelSpreadCushion);

    // Luminous viscoelastic droplets dispersing smoothly along the gliding plane
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.72,
      roughness: 0.18,
    });
    this.gelDroplets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 10, 10), dropMat, 22);
    this.gelDroplets.userData.inspectId = 'ha_gel_cushion';
    for (let i = 0; i < 22; i++) {
      this.dropletSeeds.push({
        phase: i * 0.52,
        ox: (((i * 37) % 100) / 100 - 0.5) * 1.65,
        oy: (((i * 53) % 100) / 100 - 0.5) * 0.14,
        oz: (((i * 71) % 100) / 100 - 0.5) * 0.78,
      });
    }
    this.ultrasoundGroup.add(this.gelDroplets);

    // Curved skin arch + cyan coupling gel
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
    gelPad.position.set(0.2, -0.14, 0.02);
    this.ultrasoundGroup.add(gelPad);

    // Offset Neurovascular Bundle safely on the right
    const nvGroup = new THREE.Group();
    nvGroup.userData.inspectId = 'neurovascular_bundle';
    this.arteryMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35, roughness: 0.35 })
    );
    this.arteryMesh.rotation.x = Math.PI / 2;
    this.arteryMesh.position.set(1.18, -0.52, -0.04);
    nvGroup.add(this.arteryMesh);

    const vein = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    vein.rotation.x = Math.PI / 2;
    vein.position.set(1.35, -0.55, -0.04);
    nvGroup.add(vein);

    const nerve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 1.55, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.25, roughness: 0.35 })
    );
    nerve.rotation.x = Math.PI / 2;
    nerve.position.set(1.26, -0.43, -0.04);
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
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    led.position.y = 0.94;
    probeGroup.add(led);
    probeGroup.position.set(0.2, 0.0, 0.02);
    this.ultrasoundGroup.add(probeGroup);

    // Acoustic fan beam
    const beamMat = new THREE.MeshBasicMaterial({
      map: createUltrasoundBeamTexture(),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.usBeamMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.48), beamMat);
    this.usBeamMesh.position.set(0.2, -0.84, 0.18);
    this.ultrasoundGroup.add(this.usBeamMesh);

    // In-plane needle entering into gliding bursa plane cleanly ABOVE tendon
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.013, 2.35, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.14 })
    );
    shaft.rotation.z = Math.PI / 2 - 0.26;
    this.usNeedleGroup.add(shaft);

    const syringeTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.72, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.78, roughness: 0.15 })
    );
    syringeTip.rotation.z = Math.PI / 2 - 0.26;
    syringeTip.position.set(-1.38, 0.36, 0);
    this.usNeedleGroup.add(syringeTip);

    this.haloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#e0e7ff', '#8b5cf6'),
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.haloSprite.scale.set(1.25, 0.65, 1);
    this.haloSprite.position.set(0.1, -0.72, 0.12);
    this.ultrasoundGroup.add(this.haloSprite);

    this.ultrasoundGroup.add(this.usNeedleGroup);
    this.group.add(this.ultrasoundGroup);
  }

  public update(progress: number, formulation: HaFormulation, elapsed: number): void {
    const p = clamp01(progress);

    const isSyringeStage = p < 0.34;
    this.syringeGroup.visible = isSyringeStage;
    this.ultrasoundGroup.visible = !isSyringeStage;

    // 1. Syringe inspection stage (0 .. 0.34)
    if (isSyringeStage) {
      this.linearHelicesGroup.visible = formulation === 'linear';
      this.crosslinkedLatticeGroup.visible = formulation === 'crosslinked';
      const sub = p / 0.34;
      this.syringeGroup.rotation.y = elapsed * 0.45;
      this.syringeGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.06;
      const gelMat = this.gelColumnMesh.material as THREE.MeshPhysicalMaterial;
      gelMat.color.setHex(formulation === 'crosslinked' ? 0x6366f1 : 0xa78bfa);
      this.plungerGroup.position.y = -sub * 0.18;
      return;
    }

    // 2. Ultrasound localization + Hydro-distension gel spread (0.34 .. 1.0)
    const usAdvance = smoothstep(0.36, 0.66, p);
    const spread = smoothstep(0.68, 0.96, p);

    // Needle moves strictly along the bursal gliding plane (y = -0.72 target tip, above tendon y = -1.04)
    const tipX = THREE.MathUtils.lerp(-1.45, 0.18, usAdvance);
    const tipY = THREE.MathUtils.lerp(-0.32, -0.72, usAdvance);
    // Needle shaft midpoint is offset back along the approach vector
    this.usNeedleGroup.position.set(tipX - 1.12, tipY + 0.30, 0);

    // Expand gliding plane roof slightly via hydro-distension
    this.bursaRoofMesh.position.y = -0.58 + spread * 0.14;
    this.bursaCavityMat.opacity = 0.42 * (1 - spread * 0.55);
    this.bursaCavityMat.color.lerpColors(new THREE.Color(0xf43f5e), new THREE.Color(0x8b5cf6), spread);

    this.gelSpreadCushion.visible = spread > 0.02;
    this.gelSpreadCushion.scale.set(0.45 + 1.9 * spread, 0.08 + 0.28 * spread, 0.5 + 0.95 * spread);
    this.gelSpreadMat.opacity = spread * (0.64 + 0.08 * Math.sin(elapsed * 2.2));

    const haloMat = this.haloSprite.material as THREE.SpriteMaterial;
    haloMat.opacity = spread * 0.65;
    this.haloSprite.scale.set(0.8 + spread * 1.4, 0.45 + spread * 0.45, 1);

    // Pulsating artery for realistic Doppler context
    const pulse = 1 + 0.08 * Math.sin(elapsed * 5.2);
    this.arteryMesh.scale.set(pulse, 1, pulse);

    // Animated dispersing HA droplets
    for (let i = 0; i < this.dropletSeeds.length; i++) {
      const s = this.dropletSeeds[i];
      const active = spread > 0.05 ? spread : 0.001;
      const dx = s.ox * spread + Math.sin(elapsed * 1.3 + s.phase) * 0.05;
      const dy = s.oy * spread + Math.cos(elapsed * 1.1 + s.phase) * 0.015;
      const dz = s.oz * spread;
      this.dummy.position.set(0.1 + dx, -0.72 + dy, dz);
      this.dummy.scale.setScalar(active * (0.75 + 0.25 * Math.sin(elapsed * 2 + s.phase)));
      this.dummy.updateMatrix();
      this.gelDroplets.setMatrixAt(i, this.dummy.matrix);
    }
    this.gelDroplets.instanceMatrix.needsUpdate = true;
  }
}
