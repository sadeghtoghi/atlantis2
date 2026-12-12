import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { AtlantisMaterials, createAtlantisMaterials } from './materials';
import { PhysicsEngine } from './physics';
import { createStage1 } from './stages/stage1Entry';
import { createStage2 } from './stages/stage2Security';
import { createStage3 } from './stages/stage3PowerPlant';
import { createStage4 } from './stages/stage4Archive';
import { createStage5 } from './stages/stage5Sinking';
import { createStage6 } from './stages/stage6Aerial';
import { createStage7 } from './stages/stage7Final';
import { StageController } from './stages/stageTypes';
import { GameTelemetry, SavedProgress, STAGE_SPECS, StageId } from './types';
import { voiceGuide } from './voiceGuide';
import { VRDiegeticHud } from './vrHud';
import { VRRig } from './vrRig';
import { FreezeWatchdog } from './watchdog';

const STORAGE_KEY = 'atlantis_quest2_rescue_save_v1';

export function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as SavedProgress;
    }
  } catch {
    // Ignore storage parse failure
  }
  return {
    highestStage: 1,
    completedStages: [],
    totalScore: 0,
    unlockedRewards: [],
    archiveSafeRoute: 'center',
    archiveCipherCode: [0, 2, 1, 3],
    enduranceIntensity: 'standard',
  };
}

export function saveProgress(data: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota error
  }
}

export class AtlantisEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private materials: AtlantisMaterials;
  private physics: PhysicsEngine;
  public vrRig: VRRig;
  private vrHud: VRDiegeticHud;

  private stageGroup: THREE.Group;
  private activeStageController: StageController | null = null;
  private watchdog: FreezeWatchdog;

  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private lastUiSync = 0;
  private lastSpokenObjective = '';
  private vrStatusHoldTimer = 0;

  private xrSession: XRSession | null = null;
  public telemetry: GameTelemetry;
  private onTelemetry: (t: GameTelemetry) => void;
  private onContextLostCb: (lost: boolean) => void;
  private onAutoExitedCb: (reason: string) => void;

  constructor(
    container: HTMLElement,
    onTelemetry: (t: GameTelemetry) => void,
    onContextLost: (lost: boolean) => void,
    onAutoExited: (reason: string) => void
  ) {
    this.container = container;
    this.onTelemetry = onTelemetry;
    this.onContextLostCb = onContextLost;
    this.onAutoExitedCb = onAutoExited;

    this.watchdog = new FreezeWatchdog((reason) => {
      this.handleEmergencyExit(reason);
    });

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');

    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onContextLostCb(true);
      // If context stays lost > 4s, auto-exit cleanly so device never hangs
      setTimeout(() => {
        if (!this.disposed && this.renderer.getContext().isContextLost()) {
          this.watchdog.triggerExit('کارت گرافیک متوقف شد؛ بازی برای جلوگیری از هنگ بسته شد.');
        }
      }, 4500);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.onContextLostCb(false);
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x041526);
    this.scene.fog = new THREE.FogExp2(0x041526, 0.055);

    this.camera = new THREE.PerspectiveCamera(
      86,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.05,
      120
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0c1b29, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.4);
    keyLight.position.set(3.5, 6.5, 3.0);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 20;
      const d = 5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.8);
    rimLight.position.set(-4, 4, -5);
    this.scene.add(rimLight);

    this.materials = createAtlantisMaterials(this.renderer, this.isSoftwareGl);
    this.physics = new PhysicsEngine();
    this.vrRig = new VRRig(this.scene, this.camera, this.renderer, this.physics, this.materials);
    this.vrHud = new VRDiegeticHud(this.renderer);
    this.scene.add(this.vrHud.group);

    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    const saved = loadSavedProgress();
    this.telemetry = {
      stage: saved.highestStage,
      status: 'menu',
      objectiveText: 'آماده شروع مأموریت نجات آتلانتیس',
      subHintText: 'برای شروع روی دکمه شروع مرحله کلیک کنید',
      progress: 0,
      timeLeft: STAGE_SPECS[saved.highestStage - 1].durationSec,
      waterLevel: 0,
      hullIntegrity: 100,
      score: saved.totalScore,
      errors: 0,
      completedStages: saved.completedStages,
      unlockedRewards: saved.unlockedRewards,
      archiveSafeRoute: saved.archiveSafeRoute,
      archiveCipherCode: saved.archiveCipherCode,
      xrSupported: false,
      xrActive: false,
      postureHint: 'برای کالیبراسیون وضعیت نشسته دکمه C یا کالیبره را بزنید',
      enduranceIntensity: saved.enduranceIntensity,
    };

    void this.checkXRSupport();
    this.loadPreviewStage(saved.highestStage, 'menu');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private handleEmergencyExit(reason: string) {
    voiceGuide.stop();
    if (this.xrSession) {
      try {
        void this.xrSession.end();
      } catch {
        // Ignore
      }
    }
    this.dispose();
    this.onAutoExitedCb(reason);
  }

  public exitGameSafely() {
    this.watchdog.triggerExit('شما با موفقیت از بازی خارج شدید.');
  }

  private async checkXRSupport() {
    if ('xr' in navigator && navigator.xr) {
      try {
        const supported = await navigator.xr.isSessionSupported('immersive-vr');
        this.telemetry.xrSupported = supported;
        this.emitTelemetry(true);
      } catch {
        this.telemetry.xrSupported = false;
      }
    }
  }

  public async toggleVR() {
    soundEngine.init();
    if (this.xrSession) {
      await this.xrSession.end();
      return;
    }
    if (!('xr' in navigator) || !navigator.xr) return;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      this.xrSession = session;
      this.telemetry.xrActive = true;
      session.addEventListener('end', () => {
        this.xrSession = null;
        this.telemetry.xrActive = false;
        this.renderer.setAnimationLoop(null);
        this.startLoop();
        this.emitTelemetry(true);
      });

      this.stopDesktopLoop();
      await this.renderer.xr.setSession(session);
      this.vrRig.calibrateSeated();
      this.renderer.setAnimationLoop(() => this.tickFrame());
      this.emitTelemetry(true);
    } catch {
      this.telemetry.xrActive = false;
      this.emitTelemetry(true);
    }
  }

  public setEnduranceIntensity(mode: 'gentle' | 'standard' | 'intensive') {
    this.telemetry.enduranceIntensity = mode;
    const saved = loadSavedProgress();
    saved.enduranceIntensity = mode;
    saveProgress(saved);
    this.emitTelemetry(true);
  }

  public startStage(stageId: StageId) {
    soundEngine.init();
    this.watchdog.start();
    this.vrStatusHoldTimer = 0;
    this.lastSpokenObjective = '';
    voiceGuide.preloadStage(stageId);
    this.loadPreviewStage(stageId, 'playing');
    this.vrRig.calibrateSeated();
    const introClips = {
      1: 's1_intro',
      2: 's2_intro',
      3: 's3_intro',
      4: 's4_intro',
      5: 's5_intro',
      6: 's6_intro',
      7: 's7_intro',
    } as const;
    voiceGuide.speakClip(introClips[stageId], 'high');
    this.lastSpokenObjective = this.telemetry.objectiveText;
  }

  public loadPreviewStage(stageId: StageId, status: 'menu' | 'briefing' | 'playing') {
    if (this.activeStageController) {
      this.activeStageController.dispose();
      this.activeStageController = null;
    }

    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }
    this.physics.clearAll();
    this.vrRig.ensureKinematicBodiesInWorld();

    const spec = STAGE_SPECS[stageId - 1];
    this.telemetry.stage = stageId;
    this.telemetry.status = status;
    this.telemetry.progress = 0;
    this.telemetry.timeLeft = spec.durationSec;
    this.telemetry.waterLevel = 0.05;
    this.telemetry.hullIntegrity = 100;
    this.telemetry.errors = 0;

    const bgColor = stageId === 6 ? 0x16243b : 0x041526;
    this.scene.background = new THREE.Color(bgColor);
    this.scene.fog = new THREE.FogExp2(bgColor, stageId === 6 ? 0.022 : 0.055);

    const ctx = {
      scene: this.scene,
      stageGroup: this.stageGroup,
      physics: this.physics,
      materials: this.materials,
      vrRig: this.vrRig,
      telemetry: this.telemetry,
      onComplete: (bonus: number) => this.handleStageComplete(stageId, spec.rewardItem, bonus),
      onFail: (reason: string) => this.handleStageFail(reason),
    };

    switch (stageId) {
      case 1:
        this.activeStageController = createStage1(ctx);
        break;
      case 2:
        this.activeStageController = createStage2(ctx);
        break;
      case 3:
        this.activeStageController = createStage3(ctx);
        break;
      case 4:
        this.activeStageController = createStage4(ctx);
        break;
      case 5:
        this.activeStageController = createStage5(ctx);
        break;
      case 6:
        this.activeStageController = createStage6(ctx);
        break;
      case 7:
        this.activeStageController = createStage7(ctx);
        break;
    }

    this.emitTelemetry(true);
  }

  private handleStageComplete(stageId: StageId, reward: string, bonus: number) {
    this.telemetry.score += bonus;
    if (!this.telemetry.completedStages.includes(stageId)) {
      this.telemetry.completedStages = [...this.telemetry.completedStages, stageId];
    }
    if (!this.telemetry.unlockedRewards.includes(reward)) {
      this.telemetry.unlockedRewards = [...this.telemetry.unlockedRewards, reward];
    }

    const nextStage = stageId < 7 ? ((stageId + 1) as StageId) : 7;
    const saved: SavedProgress = {
      highestStage: nextStage,
      completedStages: this.telemetry.completedStages,
      totalScore: this.telemetry.score,
      unlockedRewards: this.telemetry.unlockedRewards,
      archiveSafeRoute: this.telemetry.archiveSafeRoute,
      archiveCipherCode: this.telemetry.archiveCipherCode,
      enduranceIntensity: this.telemetry.enduranceIntensity,
    };
    saveProgress(saved);

    this.vrStatusHoldTimer = 0;
    this.telemetry.status = stageId === 7 ? 'victory' : 'stage_clear';
    this.telemetry.objectiveText =
      stageId === 7 ? 'آتلانتیس نجات یافت! تمام بازماندگان تخلیه شدند.' : `مرحله ${stageId} با موفقیت کامل شد!`;
    this.telemetry.subHintText = this.telemetry.xrActive
      ? stageId === 7
        ? 'برای شروع مجدد ماشه (Trigger) را بکشید'
        : `پاداش: ${reward} · برای ادامه ماشه را بکشید یا کمی صبر کنید`
      : `پاداش دریافت‌شده: ${reward}`;
    const clearClips = {
      1: 's1_clear',
      2: 's2_clear',
      3: 's3_clear',
      4: 's4_clear',
      5: 's5_clear',
      6: 's6_clear',
      7: 's7_victory',
    } as const;
    voiceGuide.speakClip(clearClips[stageId], 'high');
    this.emitTelemetry(true);
  }

  private handleStageFail(reason: string) {
    soundEngine.playError();
    this.vrStatusHoldTimer = 0;
    this.telemetry.status = 'stage_failed';
    this.telemetry.objectiveText = 'مأموریت متوقف شد';
    this.telemetry.subHintText = this.telemetry.xrActive
      ? `${reason} · برای تکرار ماشه (Trigger) را بکشید`
      : reason;
    const failClips = {
      1: 's1_fail',
      2: 's2_fail',
      3: 's3_fail',
      4: 's4_fail',
      5: 's5_fail',
      6: 's6_fail',
      7: 's7_fail',
    } as const;
    voiceGuide.speakClip(failClips[this.telemetry.stage], 'high');
    this.emitTelemetry(true);
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private tickFrame() {
    if (this.disposed) return;
    this.watchdog.markHeartbeat();

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.materials.updateUniforms(elapsed);
    this.vrRig.update(dt, elapsed);

    if (this.telemetry.status === 'playing' && this.activeStageController) {
      this.physics.step(dt);
      this.activeStageController.update(dt, elapsed);

      if (this.telemetry.objectiveText !== this.lastSpokenObjective) {
        this.lastSpokenObjective = this.telemetry.objectiveText;
        voiceGuide.speak(this.telemetry.objectiveText);
      }
    } else if (this.telemetry.xrActive) {
      this.vrStatusHoldTimer += dt;
      const triggered = this.vrRig.consumeAnyTriggerEdge();
      if (this.telemetry.status === 'menu' || this.telemetry.status === 'briefing') {
        if (triggered) {
          this.startStage(this.telemetry.stage);
        }
      } else if (this.telemetry.status === 'stage_clear') {
        if (triggered || this.vrStatusHoldTimer >= 4.5) {
          const nextStage = this.telemetry.stage < 7 ? ((this.telemetry.stage + 1) as StageId) : 1;
          this.startStage(nextStage);
        }
      } else if (this.telemetry.status === 'stage_failed') {
        if (triggered || this.vrStatusHoldTimer >= 4.2) {
          this.startStage(this.telemetry.stage);
        }
      } else if (this.telemetry.status === 'victory' && triggered) {
        this.startStage(1);
      }
    }

    this.vrHud.update(this.telemetry, elapsed);
    this.renderer.render(this.scene, this.camera);

    if (elapsed - this.lastUiSync > 0.12) {
      this.lastUiSync = elapsed;
      this.emitTelemetry(false);
    }
  }

  private emitTelemetry(force: boolean) {
    if (force) this.lastUiSync = this.clock.elapsedTime;
    this.onTelemetry({ ...this.telemetry });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private desktopTick = () => {
    if (this.disposed || this.xrSession) return;
    this.tickFrame();
    if (this.isSoftwareGl) {
      this.afterDraw(this.desktopTick);
    } else {
      this.rafId = requestAnimationFrame(this.desktopTick);
    }
  };

  private startLoop() {
    this.stopDesktopLoop();
    this.clock.start();
    if (this.isSoftwareGl) {
      this.desktopTick();
    } else {
      this.rafId = requestAnimationFrame(this.desktopTick);
    }
  }

  private stopDesktopLoop() {
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.watchdog.stop();
    voiceGuide.stop();
    this.stopDesktopLoop();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.handleResize);
    if (this.activeStageController) {
      this.activeStageController.dispose();
    }
    this.vrHud.dispose();
    this.materials.dispose();
    this.physics.clearAll();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
