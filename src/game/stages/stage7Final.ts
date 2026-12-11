import * as THREE from 'three';
import { soundEngine } from '../audio';
import {
  createAtlanteanColumn,
  createCrystalSensorChalice,
  createSeatedConsole,
  createSecurityDrone,
  createTargetGuideBeacon,
  createUnderwaterParticles,
  makeLabelTexture,
} from './environmentProps';
import { createAtlantisOceanBackdrop } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

export function createStage7(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(true);
  soundEngine.setUnderwaterDepth(true);

  const ocean = createAtlantisOceanBackdrop(materials);
  stageGroup.add(ocean.group);

  createSeatedConsole(stageGroup, physics, materials);
  const particles = createUnderwaterParticles(stageGroup, 110, 10);
  const beacon = createTargetGuideBeacon(stageGroup);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const col = createAtlanteanColumn(5.6, 0.34, materials);
    col.position.set(Math.cos(angle) * 4.8, -0.3, Math.sin(angle) * 4.8 - 2);
    stageGroup.add(col);
  }

  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 14, 48), materials.cyanGlow);
  reactorRing.position.set(0, 1.9, -3.4);
  stageGroup.add(reactorRing);

  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 7, 20, 20), materials.risingWater);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 0.04, -1);
  stageGroup.add(waterMesh);

  const drone = createSecurityDrone(0xef4444, materials);
  drone.group.position.set(0, 2.0, -3.0);
  stageGroup.add(drone.group);

  // Sub-challenge 1: 4 Crystal Chalices recalling Stage 4 Cipher
  const cipherColors = [
    { id: 0, name: 'فیروزه‌ای', hex: 0x06b6d4, pos: new THREE.Vector3(-0.48, 1.0, -0.45) },
    { id: 1, name: 'طلایی', hex: 0xf59e0b, pos: new THREE.Vector3(-0.16, 1.0, -0.45) },
    { id: 2, name: 'زمردی', hex: 0x10b981, pos: new THREE.Vector3(0.16, 1.0, -0.45) },
    { id: 3, name: 'یاقوتی', hex: 0xf43f5e, pos: new THREE.Vector3(0.48, 1.0, -0.45) },
  ];
  const cipherMeshes = cipherColors.map((c) => {
    const ch = createCrystalSensorChalice(c.hex, materials);
    ch.group.position.copy(c.pos);
    stageGroup.add(ch.group);
    return { ...c, mesh: ch.group, crystal: ch.crystal };
  });

  // Sub-challenge 2: 3 Spatial Levers
  const leverPositions = [
    new THREE.Vector3(-0.58, 1.15, -0.42),
    new THREE.Vector3(0.0, 1.56, -0.46),
    new THREE.Vector3(0.58, 1.15, -0.42),
  ];
  const leverMeshes = leverPositions.map((p) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 12), materials.amberGlow);
    m.position.copy(p);
    m.visible = false;
    stageGroup.add(m);
    return { mesh: m, pos: p, active: false };
  });

  // Sub-challenge 3: Energy Stabilization Node
  const stabNode = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), materials.emeraldGlow);
  stabNode.position.set(0, 1.25, -0.5);
  stabNode.visible = false;
  stageGroup.add(stabNode);

  // Sub-challenge 4: Final Dual Switches
  const shutdownTex = makeLabelTexture('خاموش‌سازی سامانه مخرب', 'کلید ۱ از ۲', '#ef4444');
  const rescueTex = makeLabelTexture('فعال‌سازی سیستم نجات', 'کلید ۲ از ۲', '#10b981');
  const finalLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.18, 0.05),
    new THREE.MeshStandardMaterial({ map: shutdownTex })
  );
  finalLeft.position.set(-0.34, 1.12, -0.48);
  finalLeft.visible = false;

  const finalRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.18, 0.05),
    new THREE.MeshStandardMaterial({ map: rescueTex })
  );
  finalRight.position.set(0.34, 1.12, -0.48);
  finalRight.visible = false;
  stageGroup.add(finalLeft, finalRight);

  const expectedCipher = telemetry.archiveCipherCode.length === 4 ? telemetry.archiveCipherCode : [0, 2, 1, 3];
  const cipherHintNames = expectedCipher.map((i) => cipherColors[i].name).join(' ← ');

  let subStage: 1 | 2 | 3 | 4 = 1;
  let cipherIdx = 0;
  let stabProgress = 0;
  let leftFinalDone = false;
  let rightFinalDone = false;
  let touchCooldown = 0;
  let finished = false;

  telemetry.waterLevel = 0.08;
  telemetry.objectiveText = `گام ۱ از ۴: کریستال ${cipherColors[expectedCipher[0]].name} را لمس کنید`;
  telemetry.subHintText = `رمز بازیابی‌شده آرشیو: ${cipherHintNames}`;

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      ocean.update(elapsed);
      particles.update(elapsed);
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      telemetry.waterLevel = Math.min(1, telemetry.waterLevel + dt * 0.006);
      waterMesh.position.y = 0.04 + telemetry.waterLevel * 0.9;

      reactorRing.rotation.z += dt * 1.4;
      drone.group.position.x = Math.sin(elapsed * 2.2) * 1.6;
      drone.group.lookAt(0, 1.2, 0);

      if (telemetry.timeLeft <= 0 || telemetry.waterLevel >= 0.99) {
        finished = true;
        ctx.onFail('هسته مرکزی سقوط کرد! از همین چک‌پوینت دوباره تلاش کنید.');
        return;
      }

      const lp = vrRig.leftHand.root.position;
      const rp = vrRig.rightHand.root.position;
      const k = vrRig.kinematics;
      touchCooldown = Math.max(0, touchCooldown - dt);

      if (subStage === 1) {
        cipherMeshes.forEach((c) => (c.crystal.rotation.y += dt * 1.6));
        const nextExpected = cipherColors[expectedCipher[cipherIdx]];
        beacon.setTarget(nextExpected.pos, nextExpected.hex);

        if (touchCooldown <= 0) {
          for (const c of cipherMeshes) {
            if (lp.distanceTo(c.pos) < 0.21 || rp.distanceTo(c.pos) < 0.21) {
              touchCooldown = 0.55;
              if (c.id === expectedCipher[cipherIdx]) {
                soundEngine.playSensorChime(c.id);
                vrRig.triggerHaptic('right', 0.6, 50);
                cipherIdx++;
                telemetry.score += 140;
                if (cipherIdx >= 4) {
                  subStage = 2;
                  cipherMeshes.forEach((cm) => (cm.mesh.visible = false));
                  leverMeshes.forEach((lm) => (lm.mesh.visible = true));
                  soundEngine.playSuccess();
                  telemetry.objectiveText = 'گام ۲ از ۴: هر ۳ اهرم طلایی را به نوبت لمس کنید!';
                  telemetry.subHintText = 'فلش راهنما اهرم بعدی را نشان می‌دهد';
                } else {
                  const nx = cipherColors[expectedCipher[cipherIdx]];
                  telemetry.objectiveText = `گام ۱ از ۴: حالا کریستال ${nx.name} را لمس کنید`;
                }
              } else {
                soundEngine.playError();
                telemetry.errors++;
                cipherIdx = 0;
              }
              break;
            }
          }
        }
        telemetry.progress = (cipherIdx / 4) * 0.25;
      } else if (subStage === 2) {
        let doneCount = 0;
        let nextTarget: THREE.Vector3 | null = null;
        for (const lm of leverMeshes) {
          if (!lm.active && (lp.distanceTo(lm.pos) < 0.24 || rp.distanceTo(lm.pos) < 0.24)) {
            lm.active = true;
            lm.mesh.rotation.x = 0.6;
            soundEngine.playMechanicalClunk(190);
            vrRig.triggerHaptic('left', 0.65, 65);
            telemetry.score += 160;
          }
          if (lm.active) doneCount++;
          else if (!nextTarget) nextTarget = lm.pos;
        }
        beacon.setTarget(nextTarget, 0xf59e0b);
        telemetry.progress = 0.25 + (doneCount / 3) * 0.25;
        if (doneCount === 3) {
          subStage = 3;
          leverMeshes.forEach((lm) => (lm.mesh.visible = false));
          stabNode.visible = true;
          soundEngine.playSuccess();
          telemetry.objectiveText = 'گام ۳ از ۴: گوی سبز در حال حرکت را با دست دنبال و لمس کنید!';
          telemetry.subHintText = 'تعادل نشسته خود را در مرکز حفظ کنید';
        }
      } else if (subStage === 3) {
        stabNode.position.x = Math.sin(elapsed * 1.3) * 0.34;
        beacon.setTarget(stabNode.position, 0x34d399);
        const touching = lp.distanceTo(stabNode.position) < 0.27 || rp.distanceTo(stabNode.position) < 0.27;
        if (touching && k.trunkStability > 0.65) {
          stabProgress = Math.min(1, stabProgress + dt * 0.5);
          telemetry.postureHint = `تثبیت انرژی (${Math.round(stabProgress * 100)}%)`;
        } else {
          telemetry.postureHint = 'گوی سبز را لمس کنید و تنه را صاف نگه دارید';
        }
        telemetry.progress = 0.5 + stabProgress * 0.25;
        if (stabProgress >= 1) {
          subStage = 4;
          stabNode.visible = false;
          finalLeft.visible = true;
          finalRight.visible = true;
          soundEngine.playSuccess();
          telemetry.objectiveText = 'گام نهایی ۴ از ۴: هر دو کلید نجات آتلانتیس را بزنید!';
          telemetry.subHintText = 'ابتدا کلید چپ و سپس کلید راست را لمس کنید';
        }
      } else if (subStage === 4) {
        if (!leftFinalDone) beacon.setTarget(finalLeft.position, 0xef4444);
        else if (!rightFinalDone) beacon.setTarget(finalRight.position, 0x10b981);

        if (!leftFinalDone && (lp.distanceTo(finalLeft.position) < 0.25 || rp.distanceTo(finalLeft.position) < 0.25)) {
          leftFinalDone = true;
          finalLeft.scale.setScalar(1.12);
          soundEngine.playMechanicalClunk(240);
          vrRig.triggerHaptic('left', 0.8, 90);
        }
        if (!rightFinalDone && (rp.distanceTo(finalRight.position) < 0.25 || lp.distanceTo(finalRight.position) < 0.25)) {
          rightFinalDone = true;
          finalRight.scale.setScalar(1.12);
          soundEngine.playSensorChime(3);
          vrRig.triggerHaptic('right', 0.8, 90);
        }
        telemetry.progress = 0.75 + ((leftFinalDone ? 1 : 0) + (rightFinalDone ? 1 : 0)) * 0.125;

        if (leftFinalDone && rightFinalDone) {
          finished = true;
          telemetry.progress = 1;
          telemetry.score += 750;
          soundEngine.playSuccess();
          vrRig.triggerHaptic('left', 1.0, 200);
          vrRig.triggerHaptic('right', 1.0, 200);
          ctx.onComplete(Math.round(telemetry.timeLeft * 10));
        }
      }
    },
    dispose: () => {
      ocean.dispose();
      shutdownTex.dispose();
      rescueTex.dispose();
    },
  };
}
