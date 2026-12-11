import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TreatmentModalityId } from '../data/modalities';
import type { ChapterId, IndicationId, MechanismLayerId, PrpFormulation } from '../data/prpData';
import type { HaChapterId, HaFormulation, HaIndicationId, HaLayerId } from '../data/haData';
import type { ProloChapterId, ProloConcentration, ProloLayerId, ProloSiteId } from '../data/proloData';
import type { SteroidChapterId, SteroidLayerId, SteroidSiteId } from '../data/steroidData';
import type { HealingPhaseId } from '../model/efficacyModel';
import { PreparationScene } from './scenes/PreparationScene';
import { MechanismScene } from './scenes/MechanismScene';
import { IndicationsScene } from './scenes/IndicationsScene';
import { HaProcedureScene } from './scenes/HaProcedureScene';
import { HaMechanismScene } from './scenes/HaMechanismScene';
import { HaIndicationsScene } from './scenes/HaIndicationsScene';
import { ProloPrepScene } from './scenes/ProloPrepScene';
import { ProloMechanismScene } from './scenes/ProloMechanismScene';
import { ProloSitesScene } from './scenes/ProloSitesScene';
import { SteroidPrepScene } from './scenes/SteroidPrepScene';
import { SteroidMechanismScene } from './scenes/SteroidMechanismScene';
import { SteroidSitesScene } from './scenes/SteroidSitesScene';

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export type IndicationViewMode = 'split' | 'treated' | 'untreated';
export type MechViewMode = 'macro' | 'micro';

export interface EngineSceneParams {
  modality: TreatmentModalityId;
  chapter: ChapterId;
  prepProgress: number;
  formulation: PrpFormulation;
  mechViewMode: MechViewMode;
  mechLayers: Record<MechanismLayerId, boolean>;
  mechCompareMode: 'prp' | 'steroid';
  indicationId: IndicationId;
  indicationRepair: number;
  showNeedleGuide: boolean;
  indicationViewMode: IndicationViewMode;
  timelineDay: number;
  timelinePhase: HealingPhaseId;
  playing: boolean;
  // Hyaluronic Acid (玻璃酸钠)
  haChapter: HaChapterId;
  haPrepProgress: number;
  haFormulation: HaFormulation;
  haViewMode: MechViewMode;
  haLayers: Record<HaLayerId, boolean>;
  haCompareMode: 'ha' | 'untreated';
  haIndicationId: HaIndicationId;
  haIndicationRepair: number;
  haShowNeedle: boolean;
  haIndicationViewMode: IndicationViewMode;
  haTimelineDay: number;
  // Prolotherapy (高渗葡萄糖)
  proloChapter: ProloChapterId;
  proloPrepProgress: number;
  proloConcentration: ProloConcentration;
  proloTimelineDay: number;
  proloLayers: Record<ProloLayerId, boolean>;
  proloCompareMode: 'prolo' | 'steroid';
  proloStressTest: boolean;
  proloViewMode: MechViewMode;
  proloSiteId: ProloSiteId;
  proloSiteProgress: number;
  proloShowNeedle: boolean;
  proloSiteViewMode: IndicationViewMode;
  // Steroid (类固醇 / 复方倍他米松)
  steroidChapter: SteroidChapterId;
  steroidPrepProgress: number;
  steroidTimelineDay: number;
  steroidLayers: Record<SteroidLayerId, boolean>;
  steroidCompareMode: 'steroid' | 'untreated';
  steroidViewMode: MechViewMode;
  steroidSiteId: SteroidSiteId;
  steroidSiteProgress: number;
  steroidShowNeedle: boolean;
  steroidSiteViewMode: IndicationViewMode;
}

export class PrpSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget;

  private rootGroup = new THREE.Group();
  private prepScene: PreparationScene;
  private mechScene: MechanismScene;
  private indicationsScene: IndicationsScene;

  private haProcedureScene: HaProcedureScene;
  private haMechanismScene: HaMechanismScene;
  private haIndicationsScene: HaIndicationsScene;

  private proloPrepScene: ProloPrepScene;
  private proloMechanismScene: ProloMechanismScene;
  private proloSitesScene: ProloSitesScene;

  private steroidPrepScene: SteroidPrepScene;
  private steroidMechanismScene: SteroidMechanismScene;
  private steroidSitesScene: SteroidSitesScene;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private onInspectCallback?: (inspectId: string | null) => void;
  private onDoubleClickPaneCallback?: (side: 'left' | 'right') => void;
  private onToggleMechViewModeCallback?: (nextMode: MechViewMode) => void;
  private onToggleHaViewModeCallback?: (nextMode: MechViewMode) => void;
  private onToggleProloViewModeCallback?: (nextMode: MechViewMode) => void;
  private onToggleSteroidViewModeCallback?: (nextMode: MechViewMode) => void;

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private resizeObserver: ResizeObserver;

  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private params: EngineSceneParams;

  constructor(
    container: HTMLElement,
    initialParams: EngineSceneParams,
    onInspect?: (inspectId: string | null) => void,
    onDoubleClickPane?: (side: 'left' | 'right') => void,
    onToggleMechViewMode?: (nextMode: MechViewMode) => void,
    onToggleHaViewMode?: (nextMode: MechViewMode) => void,
    onToggleProloViewMode?: (nextMode: MechViewMode) => void,
    onToggleSteroidViewMode?: (nextMode: MechViewMode) => void
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.onInspectCallback = onInspect;
    this.onDoubleClickPaneCallback = onDoubleClickPane;
    this.onToggleMechViewModeCallback = onToggleMechViewMode;
    this.onToggleHaViewModeCallback = onToggleHaViewMode;
    this.onToggleProloViewModeCallback = onToggleProloViewMode;
    this.onToggleSteroidViewModeCallback = onToggleSteroidViewMode;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.72;

    const aspect = (container.clientWidth || 800) / (container.clientHeight || 600);
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 100);
    this.camera.position.set(0.4, 1.8, 7.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI * 0.88;

    this.setupLights();
    this.scene.add(this.rootGroup);

    this.prepScene = new PreparationScene();
    this.mechScene = new MechanismScene();
    this.indicationsScene = new IndicationsScene();

    this.haProcedureScene = new HaProcedureScene();
    this.haMechanismScene = new HaMechanismScene();
    this.haIndicationsScene = new HaIndicationsScene();

    this.proloPrepScene = new ProloPrepScene();
    this.proloMechanismScene = new ProloMechanismScene();
    this.proloSitesScene = new ProloSitesScene();

    this.steroidPrepScene = new SteroidPrepScene();
    this.steroidMechanismScene = new SteroidMechanismScene();
    this.steroidSitesScene = new SteroidSitesScene();

    this.rootGroup.add(this.prepScene.group);
    this.rootGroup.add(this.mechScene.group);
    this.rootGroup.add(this.indicationsScene.group);
    this.rootGroup.add(this.haProcedureScene.group);
    this.rootGroup.add(this.haMechanismScene.group);
    this.rootGroup.add(this.haIndicationsScene.group);
    this.rootGroup.add(this.proloPrepScene.group);
    this.rootGroup.add(this.proloMechanismScene.group);
    this.rootGroup.add(this.proloSitesScene.group);
    this.rootGroup.add(this.steroidPrepScene.group);
    this.rootGroup.add(this.steroidMechanismScene.group);
    this.rootGroup.add(this.steroidSitesScene.group);

    this.syncVisibility();
    this.applyDefaultCamera(initialParams.chapter, initialParams.indicationId, initialParams.mechViewMode);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.handleResize();

    this.startLoop();
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.55);
    key.position.set(4.5, 7.5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 20;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rim.position.set(-5.5, 3.0, -4.5);
    this.scene.add(rim);

    const warmFill = new THREE.PointLight(0xf59e0b, 0.65, 14);
    warmFill.position.set(0, -1.8, 3.5);
    this.scene.add(warmFill);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('dblclick', this.handleDoubleClick);
  }

  private handleDoubleClick = (e: MouseEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Split-screen double-click maximize/restore (PRP Ch3, HA Ch3, Prolo Ch3, Steroid Ch3)
    const inSplitChapter =
      (this.params.modality === 'prp' && this.params.chapter === 'indications') ||
      (this.params.modality === 'ha' && this.params.haChapter === 'ha_indications') ||
      (this.params.modality === 'prolotherapy' && this.params.proloChapter === 'prolo_sites') ||
      (this.params.modality === 'steroid' && this.params.steroidChapter === 'steroid_sites');

    if (inSplitChapter && this.onDoubleClickPaneCallback) {
      const side = e.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
      this.onDoubleClickPaneCallback(side);
      return;
    }

    // PRP Mechanism Macro <-> Micro double-click
    if (this.params.modality === 'prp' && this.params.chapter === 'mechanism' && this.onToggleMechViewModeCallback) {
      if (this.params.mechViewMode === 'micro') {
        this.onToggleMechViewModeCallback('macro');
        return;
      }
      this.updatePointerNdc(e.clientX, e.clientY, rect);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.mechScene.group.children, true);
      const cuffIds = new Set([
        'target_lesion',
        'activated_platelet',
        'growth_factors_cluster',
        'anti_inflammatory_shield',
        'fibrin_scaffold',
      ]);
      for (const h of hits) {
        if (!h.object.visible) continue;
        let curr: THREE.Object3D | null = h.object;
        while (curr && curr !== this.mechScene.group) {
          if (!curr.visible) break;
          if (
            curr.userData?.cuffDoubleClickTarget === true ||
            (typeof curr.userData?.inspectId === 'string' && cuffIds.has(curr.userData.inspectId))
          ) {
            this.onToggleMechViewModeCallback('micro');
            return;
          }
          curr = curr.parent;
        }
      }
      return;
    }

    // HA Mechanism Macro <-> Micro double-click
    if (this.params.modality === 'ha' && this.params.haChapter === 'ha_mechanism' && this.onToggleHaViewModeCallback) {
      if (this.params.haViewMode === 'micro') {
        this.onToggleHaViewModeCallback('macro');
        return;
      }
      this.updatePointerNdc(e.clientX, e.clientY, rect);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.haMechanismScene.group.children, true);
      const haTargetIds = new Set(['ha_gel_cushion', 'ha_cartilage_film']);
      for (const h of hits) {
        if (!h.object.visible) continue;
        let curr: THREE.Object3D | null = h.object;
        while (curr && curr !== this.haMechanismScene.group) {
          if (!curr.visible) break;
          if (
            curr.userData?.haDoubleClickTarget === true ||
            (typeof curr.userData?.inspectId === 'string' && haTargetIds.has(curr.userData.inspectId))
          ) {
            this.onToggleHaViewModeCallback('micro');
            return;
          }
          curr = curr.parent;
        }
      }
      return;
    }

    // Prolotherapy Mechanism (Ankle ATFL) Macro <-> Micro double-click
    if (
      this.params.modality === 'prolotherapy' &&
      this.params.proloChapter === 'prolo_mechanism' &&
      this.onToggleProloViewModeCallback
    ) {
      if (this.params.proloViewMode === 'micro') {
        this.onToggleProloViewModeCallback('macro');
        return;
      }
      this.updatePointerNdc(e.clientX, e.clientY, rect);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.proloMechanismScene.group.children, true);
      const proloIds = new Set(['prolo_enthesis', 'prolo_atfl_lax', 'prolo_new_collagen', 'prolo_osmotic_signal']);
      for (const h of hits) {
        if (!h.object.visible) continue;
        let curr: THREE.Object3D | null = h.object;
        while (curr && curr !== this.proloMechanismScene.group) {
          if (!curr.visible) break;
          if (
            curr.userData?.proloDoubleClickTarget === true ||
            (typeof curr.userData?.inspectId === 'string' && proloIds.has(curr.userData.inspectId))
          ) {
            this.onToggleProloViewModeCallback('micro');
            return;
          }
          curr = curr.parent;
        }
      }
      return;
    }

    // Steroid Mechanism (Medial Ankle PTT Tenosynovitis) Macro <-> Micro double-click
    if (
      this.params.modality === 'steroid' &&
      this.params.steroidChapter === 'steroid_mechanism' &&
      this.onToggleSteroidViewModeCallback
    ) {
      if (this.params.steroidViewMode === 'micro') {
        this.onToggleSteroidViewModeCallback('macro');
        return;
      }
      this.updatePointerNdc(e.clientX, e.clientY, rect);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.steroidMechanismScene.group.children, true);
      const stIds = new Set(['steroid_ptt_tendon', 'steroid_sheath_inflammation', 'steroid_crystal_flare']);
      for (const h of hits) {
        if (!h.object.visible) continue;
        let curr: THREE.Object3D | null = h.object;
        while (curr && curr !== this.steroidMechanismScene.group) {
          if (!curr.visible) break;
          if (
            curr.userData?.steroidDoubleClickTarget === true ||
            (typeof curr.userData?.inspectId === 'string' && stIds.has(curr.userData.inspectId))
          ) {
            this.onToggleSteroidViewModeCallback('micro');
            return;
          }
          curr = curr.parent;
        }
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.camGoalPos = null;
    this.camGoalTarget = null;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.updatePointerNdc(e.clientX, e.clientY, rect);
    const hit = this.pickInspectable();
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.updatePointerNdc(e.clientX, e.clientY, rect);

    const inspectId = this.pickInspectable();
    if (this.onInspectCallback) {
      this.onInspectCallback(inspectId);
    }
  };

  private updatePointerNdc(clientX: number, clientY: number, rect: DOMRect): void {
    const isSplit =
      (this.params.modality === 'prp' &&
        this.params.chapter === 'indications' &&
        this.params.indicationViewMode === 'split') ||
      (this.params.modality === 'ha' &&
        this.params.haChapter === 'ha_indications' &&
        this.params.haIndicationViewMode === 'split') ||
      (this.params.modality === 'prolotherapy' &&
        this.params.proloChapter === 'prolo_sites' &&
        this.params.proloSiteViewMode === 'split') ||
      (this.params.modality === 'steroid' &&
        this.params.steroidChapter === 'steroid_sites' &&
        this.params.steroidSiteViewMode === 'split');

    if (isSplit) {
      const relX = clientX - rect.left;
      const halfW = rect.width / 2;
      const localX = relX < halfW ? relX : relX - halfW;
      this.pointer.x = (localX / halfW) * 2 - 1;
    } else {
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    }
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickInspectable(): string | null {
    const activeGroup = this.getActiveGroup();
    if (!activeGroup) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(activeGroup.children, true);
    for (const h of hits) {
      if (!h.object.visible) continue;
      let curr: THREE.Object3D | null = h.object;
      while (curr && curr !== activeGroup) {
        if (!curr.visible) break;
        if (typeof curr.userData?.inspectId === 'string') {
          return curr.userData.inspectId;
        }
        curr = curr.parent;
      }
    }
    return null;
  }

  private getActiveGroup(): THREE.Group {
    if (this.params.modality === 'steroid') {
      switch (this.params.steroidChapter) {
        case 'steroid_prep':
          return this.steroidPrepScene.group;
        case 'steroid_mechanism':
          return this.steroidMechanismScene.group;
        case 'steroid_sites':
          return this.steroidSitesScene.group;
      }
    }
    if (this.params.modality === 'prolotherapy') {
      switch (this.params.proloChapter) {
        case 'prolo_prep':
          return this.proloPrepScene.group;
        case 'prolo_mechanism':
          return this.proloMechanismScene.group;
        case 'prolo_sites':
          return this.proloSitesScene.group;
      }
    }
    if (this.params.modality === 'ha') {
      switch (this.params.haChapter) {
        case 'ha_procedure':
          return this.haProcedureScene.group;
        case 'ha_mechanism':
          return this.haMechanismScene.group;
        case 'ha_indications':
          return this.haIndicationsScene.group;
      }
    }
    switch (this.params.chapter) {
      case 'preparation':
        return this.prepScene.group;
      case 'mechanism':
        return this.mechScene.group;
      case 'indications':
        return this.indicationsScene.group;
    }
  }

  private syncVisibility(): void {
    const isPrp = this.params.modality === 'prp';
    const isHa = this.params.modality === 'ha';
    const isProlo = this.params.modality === 'prolotherapy';
    const isSteroid = this.params.modality === 'steroid';

    this.prepScene.group.visible = isPrp && this.params.chapter === 'preparation';
    this.mechScene.group.visible = isPrp && this.params.chapter === 'mechanism';
    this.indicationsScene.group.visible = isPrp && this.params.chapter === 'indications';

    this.haProcedureScene.group.visible = isHa && this.params.haChapter === 'ha_procedure';
    this.haMechanismScene.group.visible = isHa && this.params.haChapter === 'ha_mechanism';
    this.haIndicationsScene.group.visible = isHa && this.params.haChapter === 'ha_indications';

    this.proloPrepScene.group.visible = isProlo && this.params.proloChapter === 'prolo_prep';
    this.proloMechanismScene.group.visible = isProlo && this.params.proloChapter === 'prolo_mechanism';
    this.proloSitesScene.group.visible = isProlo && this.params.proloChapter === 'prolo_sites';

    this.steroidPrepScene.group.visible = isSteroid && this.params.steroidChapter === 'steroid_prep';
    this.steroidMechanismScene.group.visible = isSteroid && this.params.steroidChapter === 'steroid_mechanism';
    this.steroidSitesScene.group.visible = isSteroid && this.params.steroidChapter === 'steroid_sites';
  }

  public updateParams(next: EngineSceneParams): void {
    const prev = this.params;
    const modalityChanged = next.modality !== prev.modality;
    const prpChapterChanged = next.chapter !== prev.chapter;
    const prpIndChanged = next.indicationId !== prev.indicationId;
    const prpMechViewChanged = next.mechViewMode !== prev.mechViewMode;

    const haChapterChanged = next.haChapter !== prev.haChapter;
    const haIndChanged = next.haIndicationId !== prev.haIndicationId;
    const haViewChanged = next.haViewMode !== prev.haViewMode;

    const proloChapterChanged = next.proloChapter !== prev.proloChapter;
    const proloSiteChanged = next.proloSiteId !== prev.proloSiteId;
    const proloViewChanged = next.proloViewMode !== prev.proloViewMode;

    const steroidChapterChanged = next.steroidChapter !== prev.steroidChapter;
    const steroidSiteChanged = next.steroidSiteId !== prev.steroidSiteId;
    const steroidViewChanged = next.steroidViewMode !== prev.steroidViewMode;

    this.params = { ...next };
    this.syncVisibility();
    this.mechScene.setViewMode(next.mechViewMode);
    this.haMechanismScene.setViewMode(next.haViewMode);
    this.proloMechanismScene.setViewMode(next.proloViewMode);
    this.steroidMechanismScene.setViewMode(next.steroidViewMode);

    const isMicroPrp = next.modality === 'prp' && next.chapter === 'mechanism' && next.mechViewMode === 'micro';
    const isMicroHa = next.modality === 'ha' && next.haChapter === 'ha_mechanism' && next.haViewMode === 'micro';
    const isMicroProlo =
      next.modality === 'prolotherapy' &&
      next.proloChapter === 'prolo_mechanism' &&
      next.proloViewMode === 'micro';
    const isMicroSteroid =
      next.modality === 'steroid' &&
      next.steroidChapter === 'steroid_mechanism' &&
      next.steroidViewMode === 'micro';
    this.controls.minDistance = isMicroPrp || isMicroHa || isMicroProlo || isMicroSteroid ? 1.8 : 2.4;

    if (next.modality === 'steroid') {
      if (modalityChanged || steroidChapterChanged) {
        this.applyDefaultSteroidCamera(next.steroidChapter, next.steroidSiteId, next.steroidViewMode);
      } else if (next.steroidChapter === 'steroid_sites' && steroidSiteChanged) {
        this.applyDefaultSteroidCamera('steroid_sites', next.steroidSiteId, next.steroidViewMode);
      } else if (next.steroidChapter === 'steroid_mechanism' && steroidViewChanged) {
        if (next.steroidViewMode === 'micro') {
          this.camera.position.set(0.05, 1.15, 5.15);
          this.controls.target.set(0, -0.1, 0);
          this.applyDefaultSteroidCamera('steroid_mechanism', next.steroidSiteId, 'micro');
        } else {
          this.camera.position.set(4.3, 1.15, 2.25);
          this.controls.target.set(0, -0.05, 0.08);
          this.applyDefaultSteroidCamera('steroid_mechanism', next.steroidSiteId, 'macro');
        }
      }
      return;
    }

    if (next.modality === 'prolotherapy') {
      if (modalityChanged || proloChapterChanged) {
        this.applyDefaultProloCamera(next.proloChapter, next.proloSiteId, next.proloViewMode);
      } else if (next.proloChapter === 'prolo_sites' && proloSiteChanged) {
        this.applyDefaultProloCamera('prolo_sites', next.proloSiteId, next.proloViewMode);
      } else if (next.proloChapter === 'prolo_mechanism' && proloViewChanged) {
        if (next.proloViewMode === 'micro') {
          this.camera.position.set(0.3, 1.5, 5.8);
          this.controls.target.set(0, 0, 0);
          this.applyDefaultProloCamera('prolo_mechanism', next.proloSiteId, 'micro');
        } else {
          this.camera.position.set(-2.2, 0.55, 2.0);
          this.controls.target.set(0, 0, 0);
          this.applyDefaultProloCamera('prolo_mechanism', next.proloSiteId, 'macro');
        }
      }
      return;
    }

    if (next.modality === 'ha') {
      if (modalityChanged || haChapterChanged) {
        this.applyDefaultHaCamera(next.haChapter, next.haIndicationId, next.haViewMode);
      } else if (next.haChapter === 'ha_indications' && haIndChanged) {
        this.applyDefaultHaCamera('ha_indications', next.haIndicationId, next.haViewMode);
      } else if (next.haChapter === 'ha_mechanism' && haViewChanged) {
        if (next.haViewMode === 'micro') {
          this.camera.position.set(0.25, 1.4, 5.6);
          this.controls.target.set(0, 0, 0);
          this.applyDefaultHaCamera('ha_mechanism', next.haIndicationId, 'micro');
        } else {
          this.camera.position.set(0.4, 0.5, 3.2);
          this.controls.target.set(0, 0.05, 0);
          this.applyDefaultHaCamera('ha_mechanism', next.haIndicationId, 'macro');
        }
      }
      return;
    }

    if (modalityChanged || prpChapterChanged) {
      this.applyDefaultCamera(next.chapter, next.indicationId, next.mechViewMode);
    } else if (next.chapter === 'indications' && prpIndChanged) {
      this.applyDefaultCamera('indications', next.indicationId, next.mechViewMode);
    } else if (next.chapter === 'mechanism' && prpMechViewChanged) {
      if (next.mechViewMode === 'micro') {
        this.camera.position.set(0.35, 1.75, 6.2);
        this.controls.target.set(0, 0, 0);
        this.applyDefaultCamera('mechanism', next.indicationId, 'micro');
      } else {
        this.camera.position.set(-1.05, 0.95, 0.92);
        this.controls.target.set(-0.32, 0.18, -0.05);
        this.applyDefaultCamera('mechanism', next.indicationId, 'macro');
      }
    }
  }

  public applyDefaultCamera(
    chapter: ChapterId,
    indicationId: IndicationId,
    mechViewMode: MechViewMode = this.params.mechViewMode
  ): void {
    const presets = this.getCameraPresets(chapter, indicationId, mechViewMode);
    if (presets.length > 0) {
      this.setCameraPreset(presets[0]);
    }
  }

  public applyDefaultHaCamera(
    haChapter: HaChapterId,
    haIndicationId: HaIndicationId,
    haViewMode: MechViewMode = this.params.haViewMode
  ): void {
    const presets = this.getHaCameraPresets(haChapter, haIndicationId, haViewMode);
    if (presets.length > 0) {
      this.setCameraPreset(presets[0]);
    }
  }

  public applyDefaultProloCamera(
    proloChapter: ProloChapterId,
    proloSiteId: ProloSiteId,
    proloViewMode: MechViewMode = this.params.proloViewMode
  ): void {
    const presets = this.getProloCameraPresets(proloChapter, proloSiteId, proloViewMode);
    if (presets.length > 0) {
      this.setCameraPreset(presets[0]);
    }
  }

  public applyDefaultSteroidCamera(
    steroidChapter: SteroidChapterId,
    steroidSiteId: SteroidSiteId,
    steroidViewMode: MechViewMode = this.params.steroidViewMode
  ): void {
    const presets = this.getSteroidCameraPresets(steroidChapter, steroidSiteId, steroidViewMode);
    if (presets.length > 0) {
      this.setCameraPreset(presets[0]);
    }
  }

  public getSteroidCameraPresets(
    steroidChapter: SteroidChapterId,
    steroidSiteId: SteroidSiteId,
    steroidViewMode: MechViewMode = 'macro'
  ): CameraPreset[] {
    if (steroidChapter === 'steroid_prep') {
      return [
        { id: 'st_prep_overview', label: '配比全景', position: [0.25, 1.35, 6.85], target: [0, 0.05, 0] },
        { id: 'st_prep_syringe', label: '5 mL 配液', position: [1.65, 0.85, 4.35], target: [0, 0.12, 0.15] },
        { id: 'st_prep_us', label: '超声腱鞘', position: [-1.15, 1.45, 5.05], target: [0.22, -0.45, 0] },
      ];
    }
    if (steroidChapter === 'steroid_mechanism') {
      if (steroidViewMode === 'micro') {
        return [
          { id: 'st_micro_front', label: '腱鞘微观全景', position: [0.05, 1.15, 5.15], target: [0, -0.1, 0] },
          { id: 'st_micro_crystals', label: '微晶与滑膜腔', position: [-0.25, 0.72, 3.3], target: [0, 0.1, 0] },
          { id: 'st_micro_side', label: '肌腱滑动轴', position: [2.5, 1.45, 3.55], target: [0, -0.1, 0] },
        ];
      }
      return [
        { id: 'ptt_medial', label: '足踝内侧全景', position: [4.3, 1.15, 2.25], target: [0, -0.05, 0.08] },
        { id: 'ptt_close', label: '内踝腱鞘特写', position: [3.2, 0.65, 0.75], target: [0.35, 0.12, -0.35] },
        { id: 'ptt_dorsal', label: '足背前内俯视', position: [1.85, 2.25, 3.85], target: [0, -0.05, 0.08] },
      ];
    }

    // steroid_sites
    if (steroidSiteId === 'ptt_tenosynovitis') {
      return [
        { id: 'st_ptt_med', label: '内踝胫后肌腱', position: [4.15, 1.1, 2.2], target: [0, -0.05, 0.08] },
        { id: 'st_ptt_close', label: '舟骨止点特写', position: [3.2, 0.6, 0.9], target: [0.3, 0.05, -0.25] },
        { id: 'st_ptt_ant', label: '足前内斜位', position: [1.7, 2.1, 3.8], target: [0, -0.05, 0.08] },
      ];
    }
    if (steroidSiteId === 'de_quervain') {
      return [
        { id: 'dq_radial_obq', label: '桡骨茎突前外位', position: [-3.85, 0.85, 2.45], target: [0, 0, 0] },
        { id: 'dq_radial', label: '正桡侧视角', position: [-4.35, 0.45, 0.35], target: [0, 0, 0] },
        { id: 'dq_dorsal', label: '腕背侧视角', position: [-0.8, 1.05, -4.15], target: [0, 0, 0] },
      ];
    }
    if (steroidSiteId === 'subacromial_bursitis') {
      return [
        { id: 'st_sub_obq', label: '肩峰下滑囊位', position: [-1.85, 1.75, 2.15], target: [-0.15, 0.18, -0.05] },
        { id: 'st_sub_close', label: '囊腔消炎特写', position: [-1.45, 0.85, 1.35], target: [-0.26, 0.21, -0.08] },
        { id: 'st_sub_post', label: '后上方视角', position: [-1.8, 1.8, -2.05], target: [-0.05, 0.15, 0] },
      ];
    }
    if (steroidSiteId === 'knee_synovitis') {
      return [
        { id: 'st_knee_ant', label: '前内关节隙', position: [1.55, 0.4, 4.0], target: [0, 0.04, 0] },
        { id: 'st_knee_front', label: '正前视角', position: [0.0, 0.35, 4.35], target: [0, 0.04, 0] },
        { id: 'st_knee_med', label: '内侧滑膜腔', position: [3.35, 0.4, 2.05], target: [0, 0.04, 0] },
      ];
    }
    if (steroidSiteId === 'morton_neuroma') {
      return [
        { id: 'morton_dorsal_obq', label: '前足背侧入路', position: [-1.65, 3.25, 3.35], target: [0, -0.08, 0.18] },
        { id: 'morton_ant', label: '3–4 跖蹼特写', position: [-0.65, 1.95, 3.65], target: [-0.15, -0.08, 0.25] },
        { id: 'morton_plantar', label: '足底仰视观察', position: [-1.2, -2.65, 3.35], target: [0, -0.05, 0.18] },
      ];
    }
    // trochanteric_bursitis
    return [
      { id: 'st_tro_lat', label: '大转子前外位', position: [-2.7, 0.55, 3.1], target: [-0.18, 0, 0] },
      { id: 'st_tro_direct', label: '髋外侧正位', position: [-3.9, 0.35, 0.45], target: [-0.18, 0, 0] },
      { id: 'st_tro_sup', label: '滑囊俯斜位', position: [-2.2, 2.1, 2.3], target: [-0.18, 0, 0] },
    ];
  }

  public getProloCameraPresets(
    proloChapter: ProloChapterId,
    proloSiteId: ProloSiteId,
    proloViewMode: MechViewMode = 'macro'
  ): CameraPreset[] {
    if (proloChapter === 'prolo_prep') {
      return [
        { id: 'prolo_prep_overview', label: '配比全景', position: [0.25, 1.35, 6.85], target: [0, 0.05, 0] },
        { id: 'prolo_prep_syringe', label: '针筒浓度', position: [1.65, 0.85, 4.35], target: [0, 0.12, 0.15] },
        { id: 'prolo_prep_us', label: '超声止点', position: [-1.15, 1.45, 5.05], target: [0.22, -0.45, 0] },
      ];
    }
    if (proloChapter === 'prolo_mechanism') {
      if (proloViewMode === 'micro') {
        return [
          { id: 'prolo_micro_front', label: '止点微观全景', position: [0.05, 1.15, 5.15], target: [-0.1, 0, 0] },
          { id: 'prolo_micro_enthesis', label: '成纤维核心', position: [-0.55, 0.65, 3.35], target: [-0.55, 0, 0] },
          { id: 'prolo_micro_side', label: '胶原纵览', position: [2.45, 1.45, 3.55], target: [-0.1, 0, 0] },
        ];
      }
      return [
        { id: 'atfl_oblique', label: '外踝足部全景', position: [-4.2, 0.92, 3.6], target: [0, -0.05, 0.15] },
        { id: 'atfl_close', label: '止点特写', position: [-3.2, 0.55, 2.2], target: [-0.35, 0.0, -0.15] },
        { id: 'atfl_ant', label: '前外侧视角', position: [-1.45, 0.95, 4.45], target: [0, -0.02, 0.1] },
      ];
    }

    // prolo_sites
    if (proloSiteId === 'ankle_laxity') {
      return [
        { id: 'ankle_antlat', label: '外踝足部全貌', position: [-4.15, 0.9, 3.55], target: [0, -0.04, 0.12] },
        { id: 'ankle_lat', label: '外踝正侧位', position: [-4.55, 0.55, 0.7], target: [0, -0.02, 0.1] },
        { id: 'ankle_ant', label: '正前对比', position: [-1.15, 0.85, 4.45], target: [0, 0, 0.08] },
      ];
    }
    if (proloSiteId === 'achilles_tendon') {
      return [
        { id: 'achilles_postlat', label: '跟腱后外位', position: [-4.1, 0.65, -3.75], target: [0, -0.02, 0.05] },
        { id: 'achilles_post', label: '正后视角', position: [0.0, 0.55, -4.65], target: [0, -0.02, 0.05] },
        { id: 'achilles_lat', label: '外侧纵切', position: [-4.65, 0.45, 0.45], target: [0, -0.02, 0.08] },
      ];
    }
    if (proloSiteId === 'si_ligament') {
      return [
        { id: 'si_postobq', label: '骨盆后斜位', position: [-2.6, 1.05, -4.4], target: [-0.2, 0, 0] },
        { id: 'si_direct', label: '骶髂正后', position: [-0.3, 0.65, -4.8], target: [-0.15, 0, 0] },
        { id: 'si_top', label: '骨盆俯视', position: [0, 4.6, -1.8], target: [0, 0, 0] },
      ];
    }
    if (proloSiteId === 'knee_mcl') {
      return [
        { id: 'mcl_med', label: '膝内侧全貌', position: [3.65, 0.45, 2.35], target: [0, 0.02, 0] },
        { id: 'mcl_front', label: '正前视角', position: [0.3, 0.45, 4.15], target: [0, 0.02, 0] },
        { id: 'mcl_close', label: '内上髁止点', position: [3.15, 0.65, 1.05], target: [0.25, 0.25, 0] },
      ];
    }
    if (proloSiteId === 'lumbar_ligament') {
      return [
        { id: 'lumbar_obq', label: '腰椎右后斜', position: [-3.1, 0.85, -4.0], target: [0, 0.02, 0] },
        { id: 'lumbar_post', label: '后柱韧带正位', position: [-0.3, 0.55, -4.45], target: [0, 0, 0] },
        { id: 'lumbar_lat', label: '右侧位', position: [-4.4, 0.45, -0.3], target: [0, 0, 0] },
      ];
    }
    // plantar_enthesis
    return [
      { id: 'plantar_med', label: '足底内侧位', position: [3.65, -0.75, 2.75], target: [0, -0.05, 0.05] },
      { id: 'plantar_inf', label: '足底仰视', position: [0.35, -3.75, 2.35], target: [0, 0, 0.05] },
      { id: 'plantar_arch', label: '内侧纵弓', position: [4.35, 0.2, 0.85], target: [0, 0, 0.05] },
    ];
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.camGoalPos = new THREE.Vector3(...preset.position);
    this.camGoalTarget = new THREE.Vector3(...preset.target);
  }

  public getHaCameraPresets(
    haChapter: HaChapterId,
    haIndicationId: HaIndicationId,
    haViewMode: MechViewMode = 'macro'
  ): CameraPreset[] {
    if (haChapter === 'ha_procedure') {
      return [
        { id: 'ha_overview', label: '全景视角', position: [0.2, 1.35, 6.9], target: [0, 0.1, 0] },
        { id: 'ha_plane', label: '滑囊平面', position: [-0.8, 0.95, 4.9], target: [0.1, -0.55, 0] },
        { id: 'ha_top', label: '凝胶铺展', position: [0.3, 2.4, 4.6], target: [0.1, -0.6, 0] },
      ];
    }
    if (haChapter === 'ha_mechanism') {
      if (haViewMode === 'micro') {
        return [
          { id: 'ha_micro_overview', label: '分子纵览', position: [0.1, 1.15, 5.1], target: [0, 0, 0] },
          { id: 'ha_micro_gap', label: '滑动界面', position: [0.25, 0.35, 3.2], target: [0, 0, 0] },
          { id: 'ha_micro_angle', label: '俯斜剖面', position: [2.8, 1.85, 3.1], target: [0, 0, 0] },
        ];
      }
      return [
        { id: 'ha_knee_front', label: '关节间隙', position: [1.35, 0.38, 4.05], target: [0, 0.04, 0] },
        { id: 'ha_knee_med', label: '软骨涂覆', position: [3.2, 0.4, 2.15], target: [0, 0.04, 0] },
        { id: 'ha_knee_lat', label: '外侧视野', position: [-3.1, 0.42, 2.3], target: [0, 0.04, 0] },
      ];
    }

    // ha_indications
    if (haIndicationId === 'knee_ia') {
      return [
        { id: 'knee_ant', label: '前内关节隙', position: [1.55, 0.4, 4.0], target: [0, 0.04, 0] },
        { id: 'knee_front', label: '正前视角', position: [0.0, 0.35, 4.35], target: [0, 0.04, 0] },
        { id: 'knee_med', label: '内髁缓冲', position: [3.35, 0.4, 2.05], target: [0, 0.04, 0] },
      ];
    }
    if (haIndicationId === 'ankle_ia') {
      return [
        { id: 'ankle_ant_obq', label: '胫距前外位', position: [-2.2, 0.65, 3.5], target: [0, 0.04, 0.1] },
        { id: 'ankle_front', label: '踝前正位', position: [0.15, 0.55, 3.95], target: [0, 0.04, 0.1] },
        { id: 'ankle_lat', label: '外侧纵剖', position: [-3.8, 0.4, 0.8], target: [0, 0.04, 0.1] },
      ];
    }
    if (haIndicationId === 'subacromial_bursa') {
      return [
        { id: 'subacromial_obq', label: '肩峰下滑囊位', position: [-1.85, 1.75, 2.15], target: [-0.15, 0.18, -0.05] },
        { id: 'subacromial_close', label: '囊腔分离特写', position: [-1.45, 0.85, 1.35], target: [-0.26, 0.21, -0.08] },
        { id: 'subacromial_post', label: '后上方视角', position: [-1.8, 1.8, -2.05], target: [-0.05, 0.15, 0] },
      ];
    }
    if (haIndicationId === 'trochanteric_bursa') {
      return [
        { id: 'tro_lat_ant', label: '大转子前外位', position: [-2.7, 0.55, 3.1], target: [-0.18, 0, 0] },
        { id: 'tro_lat', label: '髋外侧正位', position: [-3.9, 0.35, 0.45], target: [-0.18, 0, 0] },
        { id: 'tro_sup', label: '滑囊俯斜位', position: [-2.2, 2.1, 2.3], target: [-0.18, 0, 0] },
      ];
    }
    if (haIndicationId === 'peritendinous') {
      return [
        { id: 'peritend_postlat', label: '腱周后外位', position: [-3.8, 0.55, -3.5], target: [0, 0, 0] },
        { id: 'peritend_post', label: '正后包裹袖', position: [-0.1, 0.45, -4.45], target: [0, 0, 0] },
        { id: 'peritend_lat', label: '外侧纵切', position: [-4.4, 0.35, 0.4], target: [0, 0, 0] },
      ];
    }
    // periligamentous
    return [
      { id: 'perilig_antlat', label: '外踝韧带周缘', position: [-3.75, 0.72, 3.15], target: [0, 0, 0] },
      { id: 'perilig_lat', label: '外侧特写', position: [-4.15, 0.35, 0.5], target: [0, 0, 0] },
      { id: 'perilig_ant', label: '正前视角', position: [-0.85, 0.72, 4.2], target: [0, 0, 0] },
    ];
  }

  public getCameraPresets(
    chapter: ChapterId,
    indicationId: IndicationId,
    mechViewMode: MechViewMode = 'macro'
  ): CameraPreset[] {
    if (chapter === 'preparation') {
      return [
        { id: 'overview', label: '全景视角', position: [0.3, 1.4, 7.2], target: [0, 0.2, 0] },
        { id: 'tube', label: '分层特写', position: [2.2, 0.9, 4.8], target: [0, 0.1, 0] },
        { id: 'ultrasound', label: '超声引导', position: [-1.4, 1.8, 5.2], target: [0.2, -0.1, 0] },
      ];
    }
    if (chapter === 'mechanism') {
      if (mechViewMode === 'micro') {
        return [
          { id: 'micro_overview', label: '纤维纵览', position: [0.05, 1.35, 5.25], target: [0, 0.02, 0] },
          { id: 'micro_cleft', label: '微裂隙核心', position: [0.18, 0.72, 3.05], target: [0, 0.04, 0.08] },
          { id: 'micro_section', label: '俯斜剖面', position: [2.75, 1.85, 2.95], target: [0, 0.02, 0] },
        ];
      }
      return [
        { id: 'cuff_oblique', label: '肩袖全景', position: [-1.75, 1.85, 1.95], target: [0.02, 0.05, 0] },
        { id: 'cuff_closeup', label: '撕裂靶区', position: [-1.15, 1.0, 1.0], target: [-0.32, 0.18, -0.05] },
        { id: 'cuff_post_sup', label: '后上方视角', position: [-1.75, 1.85, -2.15], target: [0.12, 0.05, 0] },
      ];
    }
    if (chapter === 'indications') {
      if (indicationId === 'ligament') {
        return [
          { id: 'anterolateral', label: '外踝前外侧', position: [-3.9, 0.75, 3.2], target: [0, 0.05, 0] },
          { id: 'lateral', label: '外侧特写', position: [-4.2, 0.35, 0.5], target: [0, 0, 0] },
          { id: 'anterior', label: '正前视角', position: [-0.9, 0.75, 4.3], target: [0, 0, 0] },
        ];
      }
      if (indicationId === 'tendon') {
        return [
          { id: 'posterolateral', label: '跟腱后外位', position: [-4.1, 0.55, -3.8], target: [0, 0.0, 0] },
          { id: 'posterior', label: '正后视角', position: [0.0, 0.45, -4.7], target: [0, 0.0, 0] },
          { id: 'lateral', label: '外侧纵切', position: [-4.7, 0.35, 0.4], target: [0, 0.0, 0] },
        ];
      }
      if (indicationId === 'muscle') {
        return [
          { id: 'anterolateral', label: '大腿前外位', position: [-3.7, 0.85, 4.5], target: [0, 0.05, 0] },
          { id: 'anterior', label: '正前俯视', position: [-0.4, 0.95, 4.8], target: [0, 0.05, 0] },
          { id: 'lateral', label: '外侧观察', position: [-4.6, 0.45, 0.6], target: [0, 0.05, 0] },
        ];
      }
      if (indicationId === 'meniscus') {
        return [
          { id: 'anteromedial', label: '内侧关节隙', position: [2.1, 0.85, 3.7], target: [0, -0.02, 0] },
          { id: 'top_oblique', label: '胫骨平台俯视', position: [1.3, 2.1, 3.2], target: [0, -0.04, 0] },
          { id: 'front', label: '正前视角', position: [-0.1, 0.95, 4.1], target: [0, -0.02, 0] },
        ];
      }
      if (indicationId === 'plantar_fascia') {
        return [
          { id: 'plantar_med', label: '足底内侧位', position: [3.4, -0.85, 2.6], target: [0, -0.05, 0] },
          { id: 'plantar_inf', label: '足底仰视', position: [0.3, -3.6, 2.2], target: [0, 0, 0] },
          { id: 'medial', label: '内侧纵弓', position: [4.2, 0.15, 0.8], target: [0, 0, 0] },
        ];
      }
      if (indicationId === 'patellar_tendon') {
        return [
          { id: 'anterolateral', label: '髌腱前外位', position: [-2.8, 0.45, 3.6], target: [0, 0, 0] },
          { id: 'lateral', label: '外侧纵切', position: [-4.0, 0.25, 0.6], target: [0, 0, 0] },
          { id: 'anterior', label: '正前视角', position: [-0.2, 0.35, 4.1], target: [0, 0, 0] },
        ];
      }
      if (indicationId === 'facet') {
        return [
          { id: 'oblique', label: '脊柱右后斜', position: [-3.2, 0.85, -4.1], target: [0, 0.05, 0] },
          { id: 'posterior', label: '后方入路', position: [-0.5, 0.55, -4.5], target: [0, 0, 0] },
          { id: 'lateral', label: '右侧位', position: [-4.6, 0.45, -0.4], target: [0, 0, 0] },
        ];
      }
      if (indicationId === 'si_joint') {
        return [
          { id: 'posterior', label: '骨盆后斜位', position: [-2.6, 1.05, -4.4], target: [-0.2, 0, 0] },
          { id: 'direct_post', label: '骶髂正后', position: [-0.3, 0.65, -4.8], target: [-0.15, 0, 0] },
          { id: 'top', label: '骨盆俯视', position: [0, 4.6, -1.8], target: [0, 0, 0] },
        ];
      }
      return [
        { id: 'anteroinferior', label: '股骨髁暴露位', position: [1.6, 0.35, 4.1], target: [0, 0.05, 0] },
        { id: 'front', label: '正前视角', position: [0.0, 0.25, 4.4], target: [0, 0.05, 0] },
        { id: 'medial', label: '内髁特写', position: [3.4, 0.35, 2.0], target: [0, 0.05, 0] },
      ];
    }
    return [{ id: 'overview', label: '全景视角', position: [0.3, 1.4, 7.2], target: [0, 0.2, 0] }];
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.renderer.toneMappingExposure = theme === 'light' ? 1.16 : 1.06;
  }

  private handleResize(): void {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private renderSinglePass(w: number, h: number, fn: () => void): void {
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    if (Math.abs(this.camera.aspect - w / h) > 0.001) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    fn();
    this.renderer.render(this.scene, this.camera);
  }

  private renderSplitPass(
    w: number,
    h: number,
    renderSide: (mode: 'treated' | 'untreated') => void
  ): void {
    const halfW = Math.max(1, Math.floor(w / 2));
    const halfAspect = halfW / h;
    if (Math.abs(this.camera.aspect - halfAspect) > 0.001) {
      this.camera.aspect = halfAspect;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setScissorTest(true);

    this.renderer.setViewport(0, 0, halfW, h);
    this.renderer.setScissor(0, 0, halfW, h);
    renderSide('treated');
    this.renderer.render(this.scene, this.camera);

    this.renderer.setViewport(halfW, 0, w - halfW, h);
    this.renderer.setScissor(halfW, 0, w - halfW, h);
    renderSide('untreated');
    this.renderer.render(this.scene, this.camera);
  }

  private startLoop(): void {
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      if (this.camGoalPos && this.camGoalTarget) {
        this.camera.position.lerp(this.camGoalPos, 1 - Math.exp(-6.5 * dt));
        this.controls.target.lerp(this.camGoalTarget, 1 - Math.exp(-6.5 * dt));
        if (this.camera.position.distanceTo(this.camGoalPos) < 0.02) {
          this.camGoalPos = null;
          this.camGoalTarget = null;
        }
      }

      this.controls.update();

      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;

      if (this.params.modality === 'steroid') {
        if (this.params.steroidChapter === 'steroid_prep') {
          this.renderSinglePass(w, h, () =>
            this.steroidPrepScene.update(this.params.steroidPrepProgress, elapsed)
          );
        } else if (this.params.steroidChapter === 'steroid_mechanism') {
          this.renderSinglePass(w, h, () =>
            this.steroidMechanismScene.update(
              this.params.steroidTimelineDay,
              this.params.steroidLayers,
              this.params.steroidCompareMode,
              this.params.steroidViewMode,
              elapsed
            )
          );
        } else if (this.params.steroidChapter === 'steroid_sites') {
          if (this.params.steroidSiteViewMode === 'split') {
            this.renderSplitPass(w, h, (mode) =>
              this.steroidSitesScene.update(
                this.params.steroidSiteId,
                this.params.steroidSiteProgress,
                this.params.steroidShowNeedle,
                mode,
                elapsed
              )
            );
          } else {
            this.renderSinglePass(w, h, () =>
              this.steroidSitesScene.update(
                this.params.steroidSiteId,
                this.params.steroidSiteProgress,
                this.params.steroidShowNeedle,
                this.params.steroidSiteViewMode === 'untreated' ? 'untreated' : 'treated',
                elapsed
              )
            );
          }
        }
        return;
      }

      if (this.params.modality === 'prolotherapy') {
        if (this.params.proloChapter === 'prolo_prep') {
          this.renderSinglePass(w, h, () =>
            this.proloPrepScene.update(this.params.proloPrepProgress, this.params.proloConcentration, elapsed)
          );
        } else if (this.params.proloChapter === 'prolo_mechanism') {
          this.renderSinglePass(w, h, () =>
            this.proloMechanismScene.update(
              this.params.proloTimelineDay,
              this.params.proloLayers,
              this.params.proloCompareMode,
              this.params.proloStressTest,
              this.params.proloViewMode,
              elapsed
            )
          );
        } else if (this.params.proloChapter === 'prolo_sites') {
          if (this.params.proloSiteViewMode === 'split') {
            this.renderSplitPass(w, h, (mode) =>
              this.proloSitesScene.update(
                this.params.proloSiteId,
                this.params.proloSiteProgress,
                this.params.proloShowNeedle,
                mode,
                elapsed
              )
            );
          } else {
            this.renderSinglePass(w, h, () =>
              this.proloSitesScene.update(
                this.params.proloSiteId,
                this.params.proloSiteProgress,
                this.params.proloShowNeedle,
                this.params.proloSiteViewMode === 'untreated' ? 'untreated' : 'treated',
                elapsed
              )
            );
          }
        }
        return;
      }

      if (this.params.modality === 'ha') {
        if (this.params.haChapter === 'ha_procedure') {
          this.renderSinglePass(w, h, () =>
            this.haProcedureScene.update(this.params.haPrepProgress, this.params.haFormulation, elapsed)
          );
        } else if (this.params.haChapter === 'ha_mechanism') {
          this.renderSinglePass(w, h, () =>
            this.haMechanismScene.update(
              this.params.haTimelineDay,
              this.params.haLayers,
              this.params.haCompareMode,
              this.params.haViewMode,
              elapsed
            )
          );
        } else if (this.params.haChapter === 'ha_indications') {
          if (this.params.haIndicationViewMode === 'split') {
            this.renderSplitPass(w, h, (mode) =>
              this.haIndicationsScene.update(
                this.params.haIndicationId,
                this.params.haIndicationRepair,
                this.params.haShowNeedle,
                mode,
                elapsed
              )
            );
          } else {
            this.renderSinglePass(w, h, () =>
              this.haIndicationsScene.update(
                this.params.haIndicationId,
                this.params.haIndicationRepair,
                this.params.haShowNeedle,
                this.params.haIndicationViewMode === 'untreated' ? 'untreated' : 'treated',
                elapsed
              )
            );
          }
        }
        return;
      }

      // PRP rendering paths
      if (this.params.chapter === 'preparation') {
        this.renderSinglePass(w, h, () =>
          this.prepScene.update(this.params.prepProgress, this.params.formulation, elapsed, dt)
        );
      } else if (this.params.chapter === 'mechanism') {
        this.renderSinglePass(w, h, () =>
          this.mechScene.update(
            this.params.timelineDay,
            this.params.timelinePhase,
            this.params.mechLayers,
            this.params.mechCompareMode,
            this.params.mechViewMode,
            elapsed
          )
        );
      } else if (this.params.chapter === 'indications') {
        if (this.params.indicationViewMode === 'split') {
          this.renderSplitPass(w, h, (mode) =>
            this.indicationsScene.update(
              this.params.indicationId,
              this.params.indicationRepair,
              this.params.showNeedleGuide,
              mode,
              elapsed
            )
          );
        } else {
          this.renderSinglePass(w, h, () =>
            this.indicationsScene.update(
              this.params.indicationId,
              this.params.indicationRepair,
              this.params.showNeedleGuide,
              this.params.indicationViewMode === 'untreated' ? 'untreated' : 'treated',
              elapsed
            )
          );
        }
      }
    };
    tick();
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('dblclick', this.handleDoubleClick);
    this.controls.dispose();
    this.envTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
