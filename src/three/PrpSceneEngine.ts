import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ChapterId, IndicationId, MechanismLayerId, PrpFormulation } from '../data/prpData';
import type { HealingPhaseId } from '../model/efficacyModel';
import { PreparationScene } from './scenes/PreparationScene';
import { MechanismScene } from './scenes/MechanismScene';
import { IndicationsScene } from './scenes/IndicationsScene';

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export type IndicationViewMode = 'split' | 'treated' | 'untreated';
export type MechViewMode = 'macro' | 'micro';

export interface EngineSceneParams {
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

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private onInspectCallback?: (inspectId: string | null) => void;
  private onDoubleClickPaneCallback?: (side: 'left' | 'right') => void;
  private onToggleMechViewModeCallback?: (nextMode: MechViewMode) => void;

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private resizeObserver: ResizeObserver;

  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;
  private currentChapter: ChapterId = 'preparation';
  private params: EngineSceneParams;

  constructor(
    container: HTMLElement,
    initialParams: EngineSceneParams,
    onInspect?: (inspectId: string | null) => void,
    onDoubleClickPane?: (side: 'left' | 'right') => void,
    onToggleMechViewMode?: (nextMode: MechViewMode) => void
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.onInspectCallback = onInspect;
    this.onDoubleClickPaneCallback = onDoubleClickPane;
    this.onToggleMechViewModeCallback = onToggleMechViewMode;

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
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI * 0.88;

    this.setupLights();
    this.scene.add(this.rootGroup);

    this.prepScene = new PreparationScene();
    this.mechScene = new MechanismScene();
    this.indicationsScene = new IndicationsScene();

    this.rootGroup.add(this.prepScene.group);
    this.rootGroup.add(this.mechScene.group);
    this.rootGroup.add(this.indicationsScene.group);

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

    if (this.currentChapter === 'indications' && this.onDoubleClickPaneCallback) {
      const side = e.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
      this.onDoubleClickPaneCallback(side);
      return;
    }

    if (this.currentChapter === 'mechanism' && this.onToggleMechViewModeCallback) {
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
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    // User manual orbit cancels automatic camera transition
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
    const isSplit = this.currentChapter === 'indications' && this.params.indicationViewMode === 'split';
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
    switch (this.currentChapter) {
      case 'preparation':
        return this.prepScene.group;
      case 'mechanism':
        return this.mechScene.group;
      case 'indications':
        return this.indicationsScene.group;
    }
  }

  private syncVisibility(): void {
    this.prepScene.group.visible = this.currentChapter === 'preparation';
    this.mechScene.group.visible = this.currentChapter === 'mechanism';
    this.indicationsScene.group.visible = this.currentChapter === 'indications';
  }

  public updateParams(next: EngineSceneParams): void {
    const chapterChanged = next.chapter !== this.currentChapter;
    const indicationChanged = next.indicationId !== this.params.indicationId;
    const mechViewChanged = next.mechViewMode !== this.params.mechViewMode;
    this.params = { ...next };
    this.currentChapter = next.chapter;
    this.syncVisibility();
    this.mechScene.setViewMode(next.mechViewMode);
    this.controls.minDistance = next.chapter === 'mechanism' && next.mechViewMode === 'micro' ? 1.8 : 2.4;

    if (chapterChanged) {
      this.applyDefaultCamera(next.chapter, next.indicationId, next.mechViewMode);
    } else if (next.chapter === 'indications' && indicationChanged) {
      this.applyDefaultCamera('indications', next.indicationId, next.mechViewMode);
    } else if (next.chapter === 'mechanism' && mechViewChanged) {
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

  public setCameraPreset(preset: CameraPreset): void {
    this.camGoalPos = new THREE.Vector3(...preset.position);
    this.camGoalTarget = new THREE.Vector3(...preset.target);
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
      // cartilage (exposed femoral condyles)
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

      if (this.currentChapter === 'preparation') {
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
        if (Math.abs(this.camera.aspect - w / h) > 0.001) {
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
        }
        this.prepScene.update(this.params.prepProgress, this.params.formulation, elapsed, dt);
        this.renderer.render(this.scene, this.camera);
      } else if (this.currentChapter === 'mechanism') {
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
        if (Math.abs(this.camera.aspect - w / h) > 0.001) {
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
        }
        this.mechScene.update(
          this.params.timelineDay,
          this.params.timelinePhase,
          this.params.mechLayers,
          this.params.mechCompareMode,
          this.params.mechViewMode,
          elapsed
        );
        this.renderer.render(this.scene, this.camera);
      } else if (this.currentChapter === 'indications') {
        if (this.params.indicationViewMode === 'split') {
          const halfW = Math.max(1, Math.floor(w / 2));
          const halfAspect = halfW / h;
          if (Math.abs(this.camera.aspect - halfAspect) > 0.001) {
            this.camera.aspect = halfAspect;
            this.camera.updateProjectionMatrix();
          }
          this.renderer.setScissorTest(true);

          // Left half: PRP 靶向干预
          this.renderer.setViewport(0, 0, halfW, h);
          this.renderer.setScissor(0, 0, halfW, h);
          this.indicationsScene.update(
            this.params.indicationId,
            this.params.indicationRepair,
            this.params.showNeedleGuide,
            'treated',
            elapsed
          );
          this.renderer.render(this.scene, this.camera);

          // Right half: 未干预自然转归
          this.renderer.setViewport(halfW, 0, w - halfW, h);
          this.renderer.setScissor(halfW, 0, w - halfW, h);
          this.indicationsScene.update(
            this.params.indicationId,
            this.params.indicationRepair,
            this.params.showNeedleGuide,
            'untreated',
            elapsed
          );
          this.renderer.render(this.scene, this.camera);
        } else {
          this.renderer.setScissorTest(false);
          this.renderer.setViewport(0, 0, w, h);
          if (Math.abs(this.camera.aspect - w / h) > 0.001) {
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
          }
          this.indicationsScene.update(
            this.params.indicationId,
            this.params.indicationRepair,
            this.params.showNeedleGuide,
            this.params.indicationViewMode === 'untreated' ? 'untreated' : 'treated',
            elapsed
          );
          this.renderer.render(this.scene, this.camera);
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
