import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { AtlantisMaterials } from './materials';
import { PhysicsEngine } from './physics';
import { KinematicsState } from './types';

interface HandRig {
  side: 'left' | 'right';
  root: THREE.Group;
  grip: THREE.Group;
  gloveGroup: THREE.Group;
  fingers: THREE.Mesh[];
  shieldMesh: THREE.Mesh;
  laserLine: THREE.Line;
  kinematicBody: CANNON.Body;
  inputSource: XRInputSource | null;
  triggerPressed: boolean;
  gripPressed: boolean;
  shieldActive: boolean;
  prevWorldPos: THREE.Vector3;
  velocity: THREE.Vector3;
}

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _qMinus90X = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const _qSensor = new THREE.Quaternion();
const _qScreen = new THREE.Quaternion();
const _qCam = new THREE.Quaternion();
const _qYawZero = new THREE.Quaternion();
const _qFinal = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);

export class VRRig {
  public rigGroup: THREE.Group;
  public leftHand: HandRig;
  public rightHand: HandRig;
  public kinematics: KinematicsState;

  private neutralHeadPos = new THREE.Vector3(0, 1.25, 0);
  private neutralHeadYaw = 0;

  // Desktop & 360 Head-Tracked Sensor state
  private desktopActive = true;
  private desktopPointer = new THREE.Vector2(0, 0);
  private desktopKeys: Record<string, boolean> = {};
  private desktopCameraYaw = 0;
  private desktopCameraPitch = -0.05;
  private desktopLeftTarget = new THREE.Vector3(-0.34, 1.08, -0.48);
  private desktopRightTarget = new THREE.Vector3(0.34, 1.08, -0.48);
  private desktopSelectedHand: 'left' | 'right' = 'right';
  private desktopRaycaster = new THREE.Raycaster();
  private desktopGrabLeft = false;
  private desktopGrabRight = false;
  private desktopShieldLeft = false;
  private desktopShieldRight = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Hardware IMU Head-Tracking (Android SensorManager bridge + DeviceOrientation fallback)
  private hasNativeSensor = false;
  private hasDeviceOrientation = false;
  private sensorYawOffset: number | null = null;
  private currentSensorRawYaw = 0;
  private deviceOrientAlpha = 0;
  private deviceOrientBeta = 90;
  private deviceOrientGamma = 0;
  private targetReachDist = 0.58;
  private prevAnyTrigger = false;

  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private physics: PhysicsEngine;
  private materials: AtlantisMaterials;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    renderer: THREE.WebGLRenderer,
    physics: PhysicsEngine,
    materials: AtlantisMaterials
  ) {
    this.camera = camera;
    this.renderer = renderer;
    this.physics = physics;
    this.materials = materials;

    this.rigGroup = new THREE.Group();
    this.rigGroup.position.set(0, 0, 0);
    scene.add(this.rigGroup);
    this.rigGroup.add(camera);

    this.kinematics = {
      calibrated: false,
      trunkLeanX: 0,
      trunkLeanZ: 0,
      trunkYaw: 0,
      trunkStability: 1,
      leftHandLocal: [-0.32, 1.05, -0.42],
      rightHandLocal: [0.32, 1.05, -0.42],
      leftGrabbing: false,
      rightGrabbing: false,
      leftTrigger: false,
      rightTrigger: false,
      crossBodyDetected: 'none',
      overheadDetected: false,
      bilateralSpread: 0.64,
    };

    this.leftHand = this.createHand('left', 0);
    this.rightHand = this.createHand('right', 1);

    this.bindDesktopEvents();
  }

  private createHand(side: 'left' | 'right', controllerIndex: number): HandRig {
    const controller = this.renderer.xr.getController(controllerIndex);
    const grip = this.renderer.xr.getControllerGrip(controllerIndex);
    this.rigGroup.add(controller);
    this.rigGroup.add(grip);

    const modelFactory = new XRControllerModelFactory();
    const xrModel = modelFactory.createControllerModel(grip);
    grip.add(xrModel);

    // Custom composite Atlantean diving gauntlet (visible in both VR & Desktop!)
    const gloveGroup = new THREE.Group();
    const palmGeo = new THREE.BoxGeometry(0.075, 0.032, 0.095);
    const palmMesh = new THREE.Mesh(palmGeo, this.materials.darkTitanium);
    gloveGroup.add(palmMesh);

    const cuffGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.09, 14);
    cuffGeo.rotateX(Math.PI / 2);
    const cuffMesh = new THREE.Mesh(cuffGeo, this.materials.brushedBrass);
    cuffMesh.position.set(0, -0.004, 0.082);
    gloveGroup.add(cuffMesh);

    const emitterGeo = new THREE.TorusGeometry(0.024, 0.005, 8, 20);
    emitterGeo.rotateX(Math.PI / 2);
    const emitterMesh = new THREE.Mesh(emitterGeo, this.materials.cyanGlow);
    emitterMesh.position.set(0, 0.018, 0.01);
    gloveGroup.add(emitterMesh);

    const fingers: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const fGeo = new THREE.BoxGeometry(0.014, 0.014, 0.055);
      fGeo.translate(0, 0, -0.025);
      const fMesh = new THREE.Mesh(fGeo, this.materials.brushedBrass);
      fMesh.position.set(-0.024 + i * 0.016, 0.004, -0.048);
      gloveGroup.add(fMesh);
      fingers.push(fMesh);
    }

    controller.add(gloveGroup);

    // Energy shield disc attached to wrist (lights up when shieldActive)
    const shieldGeo = new THREE.CircleGeometry(0.28, 24);
    const shieldMat = this.materials.hologramShield.clone();
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.set(0, 0.02, -0.14);
    shieldMesh.visible = false;
    controller.add(shieldMesh);

    // Subtle targeting laser pointer
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -0.04),
      new THREE.Vector3(0, 0, -2.5),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: side === 'left' ? 0x38bdf8 : 0xfbbf24,
      transparent: true,
      opacity: 0.45,
    });
    const laserLine = new THREE.Line(lineGeo, lineMat);
    controller.add(laserLine);

    // Kinematic physics sphere so hands naturally push/bat physical objects & plasma bolts
    const kinematicBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      shape: new CANNON.Sphere(0.065),
      position: new CANNON.Vec3(side === 'left' ? -0.32 : 0.32, 1.05, -0.42),
    });
    this.physics.world.addBody(kinematicBody);

    const handRig: HandRig = {
      side,
      root: controller,
      grip,
      gloveGroup,
      fingers,
      shieldMesh,
      laserLine,
      kinematicBody,
      inputSource: null,
      triggerPressed: false,
      gripPressed: false,
      shieldActive: false,
      prevWorldPos: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
    };

    controller.addEventListener('connected', (event) => {
      handRig.inputSource = event.data as XRInputSource;
      this.desktopActive = false;
      // Hide custom glove only if user prefers hardware model, actually keep subtle cuff + hide palm if desired;
      // keeping gloveGroup visible gives consistent cyber-diving visual identity in VR!
    });

    controller.addEventListener('disconnected', () => {
      handRig.inputSource = null;
    });

    controller.addEventListener('selectstart', () => {
      handRig.triggerPressed = true;
    });
    controller.addEventListener('selectend', () => {
      handRig.triggerPressed = false;
    });
    controller.addEventListener('squeezestart', () => {
      handRig.gripPressed = true;
      handRig.root.getWorldPosition(_tmpVec);
      const grabbed = this.physics.tryGrab(side, _tmpVec, 0.28);
      if (grabbed) {
        this.triggerHaptic(side, 0.55, 50);
      }
    });
    controller.addEventListener('squeezeend', () => {
      handRig.gripPressed = false;
      this.physics.releaseGrab(side);
    });

    return handRig;
  }

  public ensureKinematicBodiesInWorld() {
    if (!this.physics.world.bodies.includes(this.leftHand.kinematicBody)) {
      this.physics.world.addBody(this.leftHand.kinematicBody);
    }
    if (!this.physics.world.bodies.includes(this.rightHand.kinematicBody)) {
      this.physics.world.addBody(this.rightHand.kinematicBody);
    }
  }

  public calibrateSeated() {
    if (this.renderer.xr.isPresenting) {
      const xrCam = this.renderer.xr.getCamera();
      this.neutralHeadPos.copy(xrCam.position);
      _tmpEuler.setFromQuaternion(xrCam.quaternion, 'YXZ');
      this.neutralHeadYaw = _tmpEuler.y;
    } else {
      this.neutralHeadPos.set(0, 1.25, 0);
      this.neutralHeadYaw = 0;
      this.desktopCameraYaw = 0;
      this.desktopCameraPitch = -0.06;
      if (this.hasNativeSensor || this.hasDeviceOrientation) {
        this.sensorYawOffset = this.currentSensorRawYaw;
      } else {
        this.sensorYawOffset = null;
      }
    }
    this.kinematics.calibrated = true;
    this.triggerHaptic('left', 0.4, 80);
    this.triggerHaptic('right', 0.4, 80);
  }

  public consumeAnyTriggerEdge(): boolean {
    const anyDown = this.leftHand.triggerPressed || this.rightHand.triggerPressed;
    const rising = anyDown && !this.prevAnyTrigger;
    this.prevAnyTrigger = anyDown;
    return rising;
  }

  public triggerHaptic(hand: 'left' | 'right', intensity = 0.5, durationMs = 60) {
    const h = hand === 'left' ? this.leftHand : this.rightHand;
    const gamepad = h.inputSource?.gamepad as (Gamepad & {
      hapticActuators?: Array<{ pulse: (val: number, dur: number) => Promise<boolean> }>;
    }) | undefined;
    if (gamepad?.hapticActuators && gamepad.hapticActuators.length > 0) {
      try {
        void gamepad.hapticActuators[0].pulse(THREE.MathUtils.clamp(intensity, 0, 1), durationMs);
      } catch {
        // Ignore unsupported browser haptic call
      }
    }
  }

  public getHandRay(hand: 'left' | 'right'): { origin: THREE.Vector3; direction: THREE.Vector3 } {
    const h = hand === 'left' ? this.leftHand : this.rightHand;
    h.root.getWorldPosition(_rayOrigin);
    h.root.getWorldQuaternion(_tmpQuat);
    _rayDir.set(0, 0, -1).applyQuaternion(_tmpQuat).normalize();
    return { origin: _rayOrigin.clone(), direction: _rayDir.clone() };
  }

  public setShieldActive(hand: 'left' | 'right', active: boolean, colorHex = 0x22d3ee) {
    const h = hand === 'left' ? this.leftHand : this.rightHand;
    h.shieldActive = active;
    h.shieldMesh.visible = active;
    const mat = h.shieldMesh.material as THREE.ShaderMaterial;
    mat.uniforms.uActive.value = active ? 1.0 : 0.0;
    mat.uniforms.uColor.value.setHex(colorHex);
  }

  public setDesktopHandMode(hand: 'left' | 'right') {
    this.desktopSelectedHand = hand;
  }

  public getDesktopSelectedHand() {
    return this.desktopSelectedHand;
  }

  public triggerDesktopAction(action: 'grab' | 'shield' | 'both_up') {
    if (action === 'grab') {
      const side = this.desktopSelectedHand;
      if (side === 'left') {
        this.desktopGrabLeft = !this.desktopGrabLeft;
        if (this.desktopGrabLeft) {
          this.leftHand.root.getWorldPosition(_tmpVec);
          this.physics.tryGrab('left', _tmpVec, 0.35);
        } else {
          this.physics.releaseGrab('left');
        }
      } else {
        this.desktopGrabRight = !this.desktopGrabRight;
        if (this.desktopGrabRight) {
          this.rightHand.root.getWorldPosition(_tmpVec);
          this.physics.tryGrab('right', _tmpVec, 0.35);
        } else {
          this.physics.releaseGrab('right');
        }
      }
    } else if (action === 'shield') {
      this.desktopShieldRight = !this.desktopShieldRight;
      this.desktopShieldLeft = this.desktopShieldRight;
    } else if (action === 'both_up') {
      this.desktopLeftTarget.set(-0.4, 1.55, -0.45);
      this.desktopRightTarget.set(0.4, 1.55, -0.45);
    }
  }

  private bindDesktopEvents() {
    const canvas = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (this.renderer.xr.isPresenting) return;
      if (e.button === 2) {
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        return;
      }
      if (e.button === 0) {
        const hand: 'left' | 'right' = e.shiftKey ? 'left' : this.desktopSelectedHand;
        if (hand === 'left') {
          this.desktopGrabLeft = true;
          this.leftHand.triggerPressed = true;
          this.leftHand.root.getWorldPosition(_tmpVec);
          this.physics.tryGrab('left', _tmpVec, 0.38);
        } else {
          this.desktopGrabRight = true;
          this.rightHand.triggerPressed = true;
          this.rightHand.root.getWorldPosition(_tmpVec);
          this.physics.tryGrab('right', _tmpVec, 0.38);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        this.isDraggingLook = false;
      }
      if (e.button === 0) {
        this.desktopGrabLeft = false;
        this.desktopGrabRight = false;
        this.leftHand.triggerPressed = false;
        this.rightHand.triggerPressed = false;
        this.physics.releaseGrab('left');
        this.physics.releaseGrab('right');
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.renderer.xr.isPresenting) return;
      const rect = canvas.getBoundingClientRect();
      this.desktopPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.desktopPointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.desktopCameraYaw -= dx * 0.004;
        this.desktopCameraPitch = THREE.MathUtils.clamp(this.desktopCameraPitch - dy * 0.004, -0.75, 0.85);
      }

      // Project desktop cursor onto an interactive reach shell at depth 0.58m in front of player
      this.desktopRaycaster.setFromCamera(this.desktopPointer, this.camera);
      const reachDist = 0.58;
      const targetPt = _tmpVec
        .copy(this.desktopRaycaster.ray.origin)
        .addScaledVector(this.desktopRaycaster.ray.direction, reachDist);

      const hand: 'left' | 'right' = e.shiftKey ? 'left' : this.desktopSelectedHand;
      if (hand === 'left') {
        this.desktopLeftTarget.copy(targetPt);
      } else {
        this.desktopRightTarget.copy(targetPt);
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      this.desktopKeys[e.code] = true;
      if (e.code === 'Digit1') this.desktopSelectedHand = 'left';
      if (e.code === 'Digit2') this.desktopSelectedHand = 'right';
      if (e.code === 'KeyC') this.calibrateSeated();
      if (e.code === 'KeyF') {
        this.desktopShieldRight = true;
        this.desktopShieldLeft = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.desktopKeys[e.code] = false;
      if (e.code === 'KeyF') {
        this.desktopShieldRight = false;
        this.desktopShieldLeft = false;
      }
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      this.hasDeviceOrientation = true;
      this.deviceOrientAlpha = e.alpha;
      this.deviceOrientBeta = e.beta;
      this.deviceOrientGamma = e.gamma;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('deviceorientation', onDeviceOrientation);
  }

  public update(dt: number, elapsed: number) {
    const isVR = this.renderer.xr.isPresenting;

    // 1. Update Head / Trunk posture (VR HMD or Desktop keys)
    if (isVR) {
      const xrCam = this.renderer.xr.getCamera();
      if (!this.kinematics.calibrated) {
        this.calibrateSeated();
      }
      const dx = xrCam.position.x - this.neutralHeadPos.x;
      const dz = xrCam.position.z - this.neutralHeadPos.z;
      _tmpEuler.setFromQuaternion(xrCam.quaternion, 'YXZ');
      let yawDelta = _tmpEuler.y - this.neutralHeadYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;

      this.kinematics.trunkLeanX = THREE.MathUtils.damp(this.kinematics.trunkLeanX, dx, 12, dt);
      this.kinematics.trunkLeanZ = THREE.MathUtils.damp(this.kinematics.trunkLeanZ, dz, 12, dt);
      this.kinematics.trunkYaw = THREE.MathUtils.damp(this.kinematics.trunkYaw, yawDelta, 12, dt);

      // Poll Quest 2 Touch controller face buttons (A/X for shield, B/Y for calibrate)
      for (const h of [this.leftHand, this.rightHand]) {
        const gp = h.inputSource?.gamepad;
        if (gp) {
          h.triggerPressed = gp.buttons[0]?.pressed ?? h.triggerPressed;
          h.gripPressed = gp.buttons[1]?.pressed ?? h.gripPressed;
          const faceA = gp.buttons[4]?.pressed ?? false;
          const faceB = gp.buttons[5]?.pressed ?? false;
          if (faceB) this.calibrateSeated();
          h.shieldActive = faceA || h.triggerPressed;
        }
      }
    } else {
      // Desktop keyboard / 360 IMU head-tracked fallback
      const targetLeanX = (this.desktopKeys['KeyD'] ? 0.24 : 0) - (this.desktopKeys['KeyA'] ? 0.24 : 0);
      const targetLeanZ = (this.desktopKeys['KeyS'] ? 0.2 : 0) - (this.desktopKeys['KeyW'] ? 0.24 : 0);
      const targetYaw = (this.desktopKeys['KeyQ'] ? 0.55 : 0) - (this.desktopKeys['KeyE'] ? 0.55 : 0);

      this.kinematics.trunkLeanX = THREE.MathUtils.damp(this.kinematics.trunkLeanX, targetLeanX, 8, dt);
      this.kinematics.trunkLeanZ = THREE.MathUtils.damp(this.kinematics.trunkLeanZ, targetLeanZ, 8, dt);
      this.kinematics.trunkYaw = THREE.MathUtils.damp(this.kinematics.trunkYaw, targetYaw, 8, dt);

      const rawNativeQuat = window.AtlantisNative?.getHeadQuat?.() ?? '';
      let usedImu = false;
      if (rawNativeQuat) {
        const parts = rawNativeQuat.split(',');
        if (parts.length === 4) {
          const x = parseFloat(parts[0]);
          const y = parseFloat(parts[1]);
          const z = parseFloat(parts[2]);
          const w = parseFloat(parts[3]);
          if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && Number.isFinite(w)) {
            this.hasNativeSensor = true;
            _qSensor.set(x, y, z, w).normalize();
            const dispRot = window.AtlantisNative?.getDisplayRotation?.() ?? 90;
            _qScreen.setFromAxisAngle(_zAxis, -THREE.MathUtils.degToRad(dispRot));
            _qCam.copy(_qMinus90X).multiply(_qSensor).multiply(_qScreen);
            usedImu = true;
          }
        }
      } else if (this.hasDeviceOrientation) {
        _tmpEuler.set(
          THREE.MathUtils.degToRad(this.deviceOrientBeta),
          THREE.MathUtils.degToRad(this.deviceOrientAlpha),
          -THREE.MathUtils.degToRad(this.deviceOrientGamma),
          'YXZ'
        );
        _qSensor.setFromEuler(_tmpEuler);
        const angle = (window.screen?.orientation?.angle ?? 0);
        _qScreen.setFromAxisAngle(_zAxis, -THREE.MathUtils.degToRad(angle));
        _qCam.copy(_qMinus90X).multiply(_qSensor).multiply(_qScreen);
        usedImu = true;
      }

      this.camera.position.set(
        this.kinematics.trunkLeanX,
        1.25 - Math.abs(this.kinematics.trunkLeanX) * 0.08 - Math.max(0, -this.kinematics.trunkLeanZ) * 0.12,
        this.kinematics.trunkLeanZ
      );

      if (usedImu) {
        _tmpEuler.setFromQuaternion(_qCam, 'YXZ');
        this.currentSensorRawYaw = _tmpEuler.y;
        if (this.sensorYawOffset === null) {
          this.sensorYawOffset = this.currentSensorRawYaw;
        }
        const yawAdjust = this.desktopCameraYaw + this.kinematics.trunkYaw * 0.65 - this.sensorYawOffset;
        _qYawZero.setFromAxisAngle(_yAxis, yawAdjust);
        _qFinal.copy(_qYawZero).multiply(_qCam);
        this.camera.quaternion.copy(_qFinal);

        // Gently project head yaw to seated trunk yaw for non-XR headset feedback
        let relYaw = _tmpEuler.y - this.sensorYawOffset;
        while (relYaw > Math.PI) relYaw -= Math.PI * 2;
        while (relYaw < -Math.PI) relYaw += Math.PI * 2;
        this.kinematics.trunkYaw = THREE.MathUtils.clamp(relYaw * 0.55, -0.7, 0.7);
      } else {
        const camYaw = this.desktopCameraYaw + this.kinematics.trunkYaw * 0.65;
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = camYaw;
        this.camera.rotation.x = this.desktopCameraPitch;
      }

      // Keep raycast virtual hand aligned with current head-tracked look direction
      this.desktopRaycaster.setFromCamera(this.desktopPointer, this.camera);
      const reachTarget = _tmpVec
        .copy(this.desktopRaycaster.ray.origin)
        .addScaledVector(this.desktopRaycaster.ray.direction, this.targetReachDist);
      if (this.desktopSelectedHand === 'left') {
        this.desktopLeftTarget.lerp(reachTarget, 0.35);
      } else {
        this.desktopRightTarget.lerp(reachTarget, 0.35);
      }

      // Smoothly move virtual left/right motion controllers
      this.leftHand.root.position.lerp(this.desktopLeftTarget, 1 - Math.exp(-16 * dt));
      this.rightHand.root.position.lerp(this.desktopRightTarget, 1 - Math.exp(-16 * dt));
      this.leftHand.root.quaternion.copy(this.camera.quaternion);
      this.rightHand.root.quaternion.copy(this.camera.quaternion);

      this.leftHand.gripPressed = this.desktopGrabLeft;
      this.rightHand.gripPressed = this.desktopGrabRight;
      this.leftHand.shieldActive = this.desktopShieldLeft;
      this.rightHand.shieldActive = this.desktopShieldRight;
    }

    // 2. Compute derived rehabilitation / therapeutic kinematics
    const swayDist = Math.hypot(this.kinematics.trunkLeanX, this.kinematics.trunkLeanZ);
    this.kinematics.trunkStability = THREE.MathUtils.clamp(1 - swayDist * 3.5, 0, 1);

    const lp = this.leftHand.root.position;
    const rp = this.rightHand.root.position;
    this.kinematics.leftHandLocal = [lp.x, lp.y, lp.z];
    this.kinematics.rightHandLocal = [rp.x, rp.y, rp.z];
    this.kinematics.leftGrabbing = this.leftHand.gripPressed;
    this.kinematics.rightGrabbing = this.rightHand.gripPressed;
    this.kinematics.leftTrigger = this.leftHand.triggerPressed;
    this.kinematics.rightTrigger = this.rightHand.triggerPressed;

    this.kinematics.bilateralSpread = lp.distanceTo(rp);
    this.kinematics.overheadDetected = lp.y > this.neutralHeadPos.y + 0.18 || rp.y > this.neutralHeadPos.y + 0.18;

    const lCross = lp.x > this.kinematics.trunkLeanX + 0.16;
    const rCross = rp.x < this.kinematics.trunkLeanX - 0.16;
    this.kinematics.crossBodyDetected =
      lCross && rCross ? 'both' : lCross ? 'left_to_right' : rCross ? 'right_to_left' : 'none';

    // 3. Animate gloves, update shield shader uniforms, sync kinematic physics spheres & spring grabs
    for (const h of [this.leftHand, this.rightHand]) {
      const curl = h.gripPressed || h.triggerPressed ? 1.05 : 0.15;
      for (const f of h.fingers) {
        f.rotation.x = THREE.MathUtils.damp(f.rotation.x, -curl, 18, dt);
      }

      const shieldMat = h.shieldMesh.material as THREE.ShaderMaterial;
      shieldMat.uniforms.uTime.value = elapsed;
      shieldMat.uniforms.uActive.value = THREE.MathUtils.damp(
        shieldMat.uniforms.uActive.value,
        h.shieldActive ? 1.0 : 0.0,
        14,
        dt
      );
      h.shieldMesh.visible = shieldMat.uniforms.uActive.value > 0.05;

      h.root.getWorldPosition(_tmpVec);
      if (dt > 0.0001) {
        h.velocity.copy(_tmpVec).sub(h.prevWorldPos).divideScalar(dt);
      }
      h.prevWorldPos.copy(_tmpVec);
      h.kinematicBody.position.set(_tmpVec.x, _tmpVec.y, _tmpVec.z);

      this.physics.updateHandSpring(h.side, h.root);
    }
  }
}
