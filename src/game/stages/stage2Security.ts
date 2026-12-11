import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { soundEngine } from '../audio';
import {
  createSeatedConsole,
  createSecurityDrone,
  createTargetGuideBeacon,
  createUnderwaterParticles,
  makeLabelTexture,
} from './environmentProps';
import { createAtlantisOceanBackdrop } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

type DroneColor = 'red' | 'blue' | 'yellow';

interface PlasmaBolt {
  mesh: THREE.Mesh;
  body: CANNON.Body;
  deflected: boolean;
  ttl: number;
}

export function createStage2(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(true);
  soundEngine.setUnderwaterDepth(true);

  const ocean = createAtlantisOceanBackdrop(materials);
  stageGroup.add(ocean.group);

  createSeatedConsole(stageGroup, physics, materials);
  const particles = createUnderwaterParticles(stageGroup, 80, 9);
  const beacon = createTargetGuideBeacon(stageGroup);

  for (let i = 0; i < 5; i++) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.14, 10, 28, Math.PI),
      materials.darkTitanium
    );
    arch.position.set(0, 0.6, -1.6 - i * 1.5);
    stageGroup.add(arch);
  }

  const laserGroup = new THREE.Group();
  const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78 });
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.6, 8), laserMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, 0.7 + i * 0.45, -2.8);
    laserGroup.add(beam);
  }
  stageGroup.add(laserGroup);

  const rightPadTex = makeLabelTexture('سپر دفاعی / راست', 'برای پهپاد قرمز', '#f87171');
  const rightPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.18, 0.06),
    new THREE.MeshStandardMaterial({ map: rightPadTex, emissive: 0x330a0a })
  );
  rightPad.position.set(0.45, 0.96, -0.45);
  rightPad.rotation.y = -0.3;
  stageGroup.add(rightPad);

  const leftPadTex = makeLabelTexture('قطع لیزر / چپ', 'برای پهپاد آبی', '#38bdf8');
  const leftPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.18, 0.06),
    new THREE.MeshStandardMaterial({ map: leftPadTex, emissive: 0x082f49 })
  );
  leftPad.position.set(-0.45, 0.96, -0.45);
  leftPad.rotation.y = 0.3;
  stageGroup.add(leftPad);

  const levers: Array<{ handle: THREE.Mesh; pos: THREE.Vector3; pulled: number }> = [];
  for (const x of [-0.16, 0.16]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 14), materials.brushedBrass);
    base.position.set(x, 0.8, -0.42);
    stageGroup.add(base);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 12), materials.amberGlow);
    handle.position.set(x, 0.92, -0.42);
    stageGroup.add(handle);
    levers.push({ handle, pos: new THREE.Vector3(x, 0.95, -0.42), pulled: 0 });
  }

  const drone = createSecurityDrone(0xef4444, materials);
  drone.group.position.set(0, 1.55, -2.5);
  stageGroup.add(drone.group);

  const bolts: PlasmaBolt[] = [];
  let wave = 1;
  let threatsCleared = 0;
  const totalThreats = 8;
  let currentColor: DroneColor = 'red';
  let requireCrossBody = false;
  let attackTimer = 1.8;
  let actionCooldown = 0;
  let finished = false;

  const pickNextThreat = () => {
    const colors: DroneColor[] = ['red', 'blue', 'yellow'];
    currentColor = colors[Math.floor(Math.random() * colors.length)];
    requireCrossBody = wave === 2 && Math.random() > 0.45;
    const hex = currentColor === 'red' ? 0xef4444 : currentColor === 'blue' ? 0x38bdf8 : 0xfacc15;
    drone.eyeMat.color.setHex(hex);
    drone.eyeMat.emissive.setHex(hex);
    laserGroup.visible = currentColor === 'blue';

    if (wave === 1) {
      if (currentColor === 'red') {
        telemetry.objectiveText = 'پهپاد قرمز آمد: پنل راست یا سپر (F) را فعال کنید!';
        beacon.setTarget(rightPad.position, 0xf87171);
      } else if (currentColor === 'blue') {
        telemetry.objectiveText = 'پهپاد آبی آمد: پنل چپ (قطع لیزر) را لمس کنید!';
        beacon.setTarget(leftPad.position, 0x38bdf8);
      } else {
        telemetry.objectiveText = 'پهپاد زرد آمد: دو اهرم طلایی وسط را لمس کنید!';
        beacon.setTarget(new THREE.Vector3(0, 0.98, -0.42), 0xfacc15);
      }
      telemetry.subHintText = `تهدید ${threatsCleared + 1} از ${totalThreats} — فلش طلایی دقیقاً هدف را نشان می‌دهد`;
    } else {
      if (currentColor === 'red') {
        telemetry.objectiveText = 'تغییر قانون موج ۲! برای قرمز، پنل چپ را بزنید';
        beacon.setTarget(leftPad.position, 0x38bdf8);
      } else if (currentColor === 'blue') {
        telemetry.objectiveText = 'تغییر قانون موج ۲! برای آبی، پنل راست یا سپر را بزنید';
        beacon.setTarget(rightPad.position, 0xf87171);
      } else {
        telemetry.objectiveText = 'پهپاد زرد: اهرم‌های وسط یا دست مخالف را بکشید';
        beacon.setTarget(new THREE.Vector3(0, 0.98, -0.42), 0xfacc15);
      }
      telemetry.subHintText = requireCrossBody
        ? 'چالش متقاطع: دست راست را به سمت چپ یا چپ را به راست ببرید!'
        : 'موج ۲: قانون قرمز و آبی برعکس شده است (فلش راهنما را دنبال کنید)';
    }
  };

  const spawnBolt = () => {
    const boltMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 12),
      currentColor === 'red' ? materials.crimsonGlow : materials.cyanGlow
    );
    const startPos = drone.group.position.clone();
    boltMesh.position.copy(startPos);
    stageGroup.add(boltMesh);

    const boltBody = new CANNON.Body({
      mass: 0.25,
      shape: new CANNON.Sphere(0.07),
      position: new CANNON.Vec3(startPos.x, startPos.y, startPos.z),
      linearDamping: 0.02,
    });
    const dir = new THREE.Vector3(0, 1.12, -0.25).sub(startPos).normalize().multiplyScalar(2.5);
    boltBody.velocity.set(dir.x, dir.y, dir.z);

    const bolt: PlasmaBolt = { mesh: boltMesh, body: boltBody, deflected: false, ttl: 4.5 };
    physics.addBinding({
      id: `bolt_${Date.now()}_${Math.random()}`,
      mesh: boltMesh,
      body: boltBody,
      buoyancy: 3.4,
      onCollide: (speed, other) => {
        if (!bolt.deflected && (other === vrRig.rightHand.kinematicBody || other === vrRig.leftHand.kinematicBody)) {
          bolt.deflected = true;
          soundEngine.playShieldDeflect();
          vrRig.triggerHaptic('right', 0.85, 80);
          telemetry.score += 150;
          if (speed > 0.2) boltBody.velocity.set(-dir.x * 1.4, 1.8, -dir.z * 1.4);
        }
      },
    });
    bolts.push(bolt);
  };

  pickNextThreat();
  telemetry.waterLevel = 0.12;

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      ocean.update(elapsed);
      particles.update(elapsed);
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      if (telemetry.timeLeft <= 0 || telemetry.hullIntegrity <= 0) {
        finished = true;
        ctx.onFail('پهپادهای امنیتی سد راه شدند! فلش راهنما روی پنل هدف را دنبال کنید.');
        return;
      }

      drone.group.position.x = Math.sin(elapsed * 1.6) * 1.1;
      drone.group.position.y = 1.52 + Math.cos(elapsed * 2.1) * 0.16;
      drone.group.lookAt(0, 1.2, 0);

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.ttl -= dt;
        const p = b.mesh.position;

        const rDist = p.distanceTo(vrRig.rightHand.root.position);
        const lDist = p.distanceTo(vrRig.leftHand.root.position);
        if (!b.deflected && ((vrRig.rightHand.shieldActive && rDist < 0.34) || (vrRig.leftHand.shieldActive && lDist < 0.34))) {
          b.deflected = true;
          b.body.velocity.set((Math.random() - 0.5) * 3, 2.2, -4.5);
          soundEngine.playShieldDeflect();
          vrRig.triggerHaptic(rDist < lDist ? 'right' : 'left', 0.9, 90);
          telemetry.score += 140;
        }

        if (!b.deflected && p.z > -0.15 && p.distanceTo(new THREE.Vector3(0, 1.15, 0)) < 0.5) {
          telemetry.hullIntegrity = Math.max(0, telemetry.hullIntegrity - 14);
          soundEngine.playError();
          b.ttl = 0;
        }

        if (b.ttl <= 0) {
          physics.world.removeBody(b.body);
          stageGroup.remove(b.mesh);
          bolts.splice(i, 1);
        }
      }

      attackTimer -= dt;
      if (attackTimer <= 0) {
        spawnBolt();
        attackTimer = wave === 1 ? 2.8 : 2.3;
      }

      actionCooldown = Math.max(0, actionCooldown - dt);
      const lp = vrRig.leftHand.root.position;
      const rp = vrRig.rightHand.root.position;

      const touchingRightPad = rp.distanceTo(rightPad.position) < 0.24 || lp.distanceTo(rightPad.position) < 0.24;
      const touchingLeftPad = lp.distanceTo(leftPad.position) < 0.24 || rp.distanceTo(leftPad.position) < 0.24;
      const dualPull =
        (lp.distanceTo(levers[0].pos) < 0.25 && rp.distanceTo(levers[1].pos) < 0.25) ||
        rp.distanceTo(new THREE.Vector3(0, 0.95, -0.42)) < 0.22 ||
        lp.distanceTo(new THREE.Vector3(0, 0.95, -0.42)) < 0.22;

      levers[0].pulled = THREE.MathUtils.damp(levers[0].pulled, lp.distanceTo(levers[0].pos) < 0.24 ? 1 : 0, 12, dt);
      levers[1].pulled = THREE.MathUtils.damp(levers[1].pulled, rp.distanceTo(levers[1].pos) < 0.24 ? 1 : 0, 12, dt);
      levers[0].handle.rotation.x = levers[0].pulled * 0.55;
      levers[1].handle.rotation.x = levers[1].pulled * 0.55;

      const rightShieldAction = vrRig.rightHand.shieldActive || touchingRightPad;
      const leftLaserAction = touchingLeftPad || (vrRig.leftHand.triggerPressed && !vrRig.rightHand.triggerPressed);
      const crossOK = !requireCrossBody || vrRig.kinematics.crossBodyDetected !== 'none' || touchingLeftPad || touchingRightPad;

      if (vrRig.kinematics.crossBodyDetected !== 'none') {
        telemetry.postureHint = 'حرکت متقاطع (Cross-Body) تشخیص داده شد!';
      } else {
        telemetry.postureHint = 'هماهنگی چشم و دست فعال';
      }

      if (actionCooldown <= 0) {
        let solved = false;
        let wrong = false;

        if (wave === 1) {
          if (currentColor === 'red' && rightShieldAction) solved = true;
          else if (currentColor === 'blue' && leftLaserAction) solved = true;
          else if (currentColor === 'yellow' && dualPull) solved = true;
          else if ((currentColor === 'red' && touchingLeftPad) || (currentColor === 'blue' && touchingRightPad)) {
            wrong = true;
          }
        } else {
          if (currentColor === 'red' && touchingLeftPad && crossOK) solved = true;
          else if (currentColor === 'blue' && rightShieldAction && crossOK) solved = true;
          else if (currentColor === 'yellow' && (dualPull || vrRig.kinematics.crossBodyDetected !== 'none')) solved = true;
          else if ((currentColor === 'red' && touchingRightPad) || (currentColor === 'blue' && touchingLeftPad)) {
            wrong = true;
          }
        }

        if (solved) {
          actionCooldown = 0.9;
          threatsCleared++;
          soundEngine.playSuccess();
          vrRig.triggerHaptic('left', 0.6, 50);
          vrRig.triggerHaptic('right', 0.6, 50);
          telemetry.score += 180;
          telemetry.progress = threatsCleared / totalThreats;

          if (threatsCleared === 4 && wave === 1) {
            wave = 2;
            soundEngine.playTone(620, 0.4, 'triangle', 0.3);
          }
          if (threatsCleared >= totalThreats) {
            finished = true;
            ctx.onComplete(Math.round(telemetry.timeLeft * 5));
            return;
          }
          pickNextThreat();
        } else if (wrong) {
          actionCooldown = 0.8;
          telemetry.errors++;
          telemetry.hullIntegrity = Math.max(0, telemetry.hullIntegrity - 10);
          soundEngine.playError();
        }
      }
    },
    dispose: () => {
      ocean.dispose();
      rightPadTex.dispose();
      leftPadTex.dispose();
    },
  };
}
