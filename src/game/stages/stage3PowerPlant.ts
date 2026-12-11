import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { soundEngine } from '../audio';
import {
  createAtlanteanColumn,
  createGearGeometry,
  createSeatedConsole,
  createTargetGuideBeacon,
  createUnderwaterParticles,
  makeLabelTexture,
} from './environmentProps';
import { createAtlantisOceanBackdrop } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

export function createStage3(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(true);
  soundEngine.setUnderwaterDepth(true);

  const ocean = createAtlantisOceanBackdrop(materials);
  stageGroup.add(ocean.group);

  createSeatedConsole(stageGroup, physics, materials);
  const particles = createUnderwaterParticles(stageGroup, 90, 10);
  const beacon = createTargetGuideBeacon(stageGroup);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
    materials.opticalGlass
  );
  dome.position.set(0, 0, -3.5);
  dome.renderOrder = 4;
  stageGroup.add(dome);

  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 1.8, -3.8);
  const coreColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.6, 20), materials.cyanGlow);
  const gimbal1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 12, 36), materials.brushedBrass);
  const gimbal2 = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.04, 12, 36), materials.darkTitanium);
  coreGroup.add(coreColumn, gimbal1, gimbal2);
  stageGroup.add(coreGroup);

  for (const x of [-3.4, 3.4]) {
    const col = createAtlanteanColumn(4.5, 0.3, materials);
    col.position.set(x, -0.3, -3.5);
    stageGroup.add(col);
  }

  const gearPositions = [
    new THREE.Vector3(-0.60, 1.05, -0.50),
    new THREE.Vector3(0.60, 1.05, -0.50),
    new THREE.Vector3(-0.30, 1.46, -0.52),
    new THREE.Vector3(0.30, 1.46, -0.52),
  ];
  const gearOrder = [0, 2, 1, 3];
  const gears: Array<{
    mesh: THREE.Mesh;
    body: CANNON.Body;
    activated: boolean;
    mat: THREE.MeshPhysicalMaterial;
  }> = [];

  gearPositions.forEach((pos, idx) => {
    const geo = createGearGeometry(0.16, 0.04, 12, 0.04);
    const mat = materials.brushedBrass.clone();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    stageGroup.add(mesh);

    const anchor = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, position: new CANNON.Vec3(pos.x, pos.y, pos.z) });
    physics.world.addBody(anchor);

    const body = new CANNON.Body({
      mass: 1.4,
      shape: new CANNON.Cylinder(0.16, 0.16, 0.05, 12),
      position: new CANNON.Vec3(pos.x, pos.y, pos.z),
      angularDamping: 0.45,
    });
    physics.addBinding({
      id: `turbine_gear_${idx}`,
      mesh,
      body,
      grabbable: true,
      buoyancy: 3.4,
    });
    physics.addConstraint(
      new CANNON.HingeConstraint(anchor, body, {
        pivotA: new CANNON.Vec3(0, 0, 0),
        axisA: new CANNON.Vec3(0, 0, 1),
        pivotB: new CANNON.Vec3(0, 0, 0),
        axisB: new CANNON.Vec3(0, 0, 1),
      })
    );

    gears.push({ mesh, body, activated: false, mat });
  });

  const cueTex = makeLabelTexture('گام ۱ از ۵ · چرخش تنه', 'به چپ و راست بچرخید یا چرخ‌دنده را لمس کنید', '#38bdf8');
  const cueSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.40),
    new THREE.MeshBasicMaterial({ map: cueTex })
  );
  cueSign.position.set(0, 0.92, -0.78);
  cueSign.rotation.x = -0.2;
  stageGroup.add(cueSign);

  let pilatesStep = 0;
  let stepProgress = 0;
  let twistLeftDone = false;
  let twistRightDone = false;
  let mermaidLeftDone = false;
  let mermaidRightDone = false;
  let circleAngleAccum = 0;
  let prevCircleAngle = 0;
  let finished = false;

  const updateStepPrompt = () => {
    switch (pilatesStep) {
      case 0:
        telemetry.objectiveText = 'پیلاتس ۱ از ۵ (چرخش ستون فقرات): تنه را به چپ و راست بچرخانید';
        telemetry.subHintText = 'یا کلیدهای Q و E را نگه دارید، یا چرخ‌دنده‌های پایین را لمس کنید';
        beacon.setTarget(gearPositions[0], 0x38bdf8);
        break;
      case 1:
        telemetry.objectiveText = 'پیلاتس ۲ از ۵ (کشش پهلو): به پهلو خم شوید و دست را بالا ببرید';
        telemetry.subHintText = 'با کلید A/D خم شوید و چرخ‌دنده‌های بالا را لمس کنید';
        beacon.setTarget(gearPositions[2], 0x22d3ee);
        break;
      case 2:
        telemetry.objectiveText = 'پیلاتس ۳ از ۵ (اره نشسته): به جلو خم شوید (W) و بچرخید';
        telemetry.subHintText = 'خم به جلو + چرخش تنه قفل مکانیکی را آزاد می‌کند';
        beacon.setTarget(gearPositions[1], 0xfacc15);
        break;
      case 3:
        telemetry.objectiveText = 'پیلاتس ۴ از ۵ (گشودن سینه): هر دو بازو را به طرفین باز کنید';
        telemetry.subHintText = 'تنه صاف در مرکز و دو دست از هم فاصله بگیرند (یا چرخ‌دنده ۴ را لمس کنید)';
        beacon.setTarget(gearPositions[3], 0x34d399);
        break;
      case 4:
        telemetry.objectiveText = 'پیلاتس ۵ از ۵ (چرخش بازوها): دست‌ها را دایره‌ای بچرخانید';
        telemetry.subHintText = 'تنه را ثابت نگه دارید و نشانگر/دست‌ها را حرکت دایره‌ای دهید';
        beacon.setTarget(new THREE.Vector3(0, 1.25, -0.48), 0xa78bfa);
        break;
    }
  };

  updateStepPrompt();

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      ocean.update(elapsed);
      particles.update(elapsed);
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      if (telemetry.timeLeft <= 0) {
        finished = true;
        ctx.onFail('فشار توربین بیش از حد بالا رفت! دوباره تلاش کنید.');
        return;
      }

      const activeCount = pilatesStep;
      gimbal1.rotation.x += dt * (0.4 + activeCount * 0.6);
      gimbal2.rotation.y += dt * (0.5 + activeCount * 0.7);
      coreColumn.scale.y = 0.8 + activeCount * 0.08 + Math.sin(elapsed * 3) * 0.03;

      for (let i = 0; i < gears.length; i++) {
        const g = gears[i];
        const isNextCue = gearOrder[Math.min(pilatesStep, 3)] === i;
        g.mat.emissive.setHex(g.activated ? 0x10b981 : isNextCue ? 0x22d3ee : 0x000000);
        g.mat.emissiveIntensity = g.activated ? 0.9 : isNextCue ? 0.85 + Math.sin(elapsed * 5) * 0.35 : 0;
        if (g.activated) g.body.angularVelocity.z = i % 2 === 0 ? 3.5 : -3.5;
      }

      const k = vrRig.kinematics;
      const lp = vrRig.leftHand.root.position;
      const rp = vrRig.rightHand.root.position;

      if (pilatesStep === 0) {
        if (k.trunkYaw > 0.22 || lp.distanceTo(gearPositions[0]) < 0.28 || rp.distanceTo(gearPositions[0]) < 0.28) {
          if (!twistLeftDone) {
            twistLeftDone = true;
            soundEngine.playMechanicalClunk(180);
            vrRig.triggerHaptic('left', 0.6, 70);
            if (!twistRightDone) beacon.setTarget(gearPositions[1], 0x38bdf8);
          }
        }
        if (k.trunkYaw < -0.22 || rp.distanceTo(gearPositions[1]) < 0.28 || lp.distanceTo(gearPositions[1]) < 0.28) {
          if (!twistRightDone) {
            twistRightDone = true;
            soundEngine.playMechanicalClunk(210);
            vrRig.triggerHaptic('right', 0.6, 70);
          }
        }
        stepProgress = (twistLeftDone ? 0.5 : 0) + (twistRightDone ? 0.5 : 0);
        telemetry.postureHint = `چرخش چپ: ${twistLeftDone ? '✓' : '…'} | چرخش راست: ${twistRightDone ? '✓' : '…'}`;
        if (twistLeftDone && twistRightDone) {
          gears[0].activated = true;
          pilatesStep = 1;
          stepProgress = 0;
          soundEngine.playSuccess();
          updateStepPrompt();
        }
      } else if (pilatesStep === 1) {
        if ((k.trunkLeanX < -0.12 && rp.y > 1.3) || rp.distanceTo(gearPositions[2]) < 0.28 || lp.distanceTo(gearPositions[2]) < 0.28) {
          if (!mermaidLeftDone) {
            mermaidLeftDone = true;
            soundEngine.playSensorChime(1);
            vrRig.triggerHaptic('right', 0.6, 60);
            if (!mermaidRightDone) beacon.setTarget(gearPositions[3], 0x22d3ee);
          }
        }
        if ((k.trunkLeanX > 0.12 && lp.y > 1.3) || lp.distanceTo(gearPositions[3]) < 0.28 || rp.distanceTo(gearPositions[3]) < 0.28) {
          if (!mermaidRightDone) {
            mermaidRightDone = true;
            soundEngine.playSensorChime(2);
            vrRig.triggerHaptic('left', 0.6, 60);
          }
        }
        stepProgress = (mermaidLeftDone ? 0.5 : 0) + (mermaidRightDone ? 0.5 : 0);
        telemetry.postureHint = `کشش چپ: ${mermaidLeftDone ? '✓' : '…'} | کشش راست: ${mermaidRightDone ? '✓' : '…'}`;
        if (mermaidLeftDone && mermaidRightDone) {
          gears[2].activated = true;
          pilatesStep = 2;
          stepProgress = 0;
          soundEngine.playSuccess();
          updateStepPrompt();
        }
      } else if (pilatesStep === 2) {
        const sawForm =
          (k.trunkLeanZ < -0.08 && Math.abs(k.trunkYaw) > 0.15) ||
          k.crossBodyDetected !== 'none' ||
          rp.distanceTo(gearPositions[1]) < 0.26;
        if (sawForm) {
          stepProgress = Math.min(1, stepProgress + dt * 0.6);
          telemetry.postureHint = 'فرم Seated Saw عالی است!';
        } else {
          telemetry.postureHint = 'به جلو خم شوید (W) و دست را به چرخ‌دنده برسانید';
        }
        if (stepProgress >= 1) {
          gears[1].activated = true;
          pilatesStep = 3;
          stepProgress = 0;
          soundEngine.playSuccess();
          updateStepPrompt();
        }
      } else if (pilatesStep === 3) {
        const spreadOK =
          (k.bilateralSpread > 0.85 && k.trunkStability > 0.72) ||
          rp.distanceTo(gearPositions[3]) < 0.26;
        if (spreadOK) {
          stepProgress = Math.min(1, stepProgress + dt * 0.6);
          telemetry.postureHint = `گشودن سینه و کنترل کتف (${Math.round(stepProgress * 100)}%)`;
        } else {
          telemetry.postureHint = 'دو بازو را باز کنید یا چرخ‌دنده ۴ را لمس کنید';
        }
        if (stepProgress >= 1) {
          gears[3].activated = true;
          pilatesStep = 4;
          stepProgress = 0;
          prevCircleAngle = Math.atan2(rp.y - 1.1, rp.z + 0.4);
          soundEngine.playSuccess();
          updateStepPrompt();
        }
      } else if (pilatesStep === 4) {
        const curAngle = Math.atan2(rp.y - 1.1, rp.x - 0.25);
        let dAngle = curAngle - prevCircleAngle;
        while (dAngle > Math.PI) dAngle -= Math.PI * 2;
        while (dAngle < -Math.PI) dAngle += Math.PI * 2;
        prevCircleAngle = curAngle;

        if (k.trunkStability > 0.65) {
          circleAngleAccum +=
            Math.min(0.25, Math.abs(dAngle)) +
            (vrRig.leftHand.velocity.length() + vrRig.rightHand.velocity.length()) * dt * 0.55;
          stepProgress = Math.min(1, circleAngleAccum / 3.8);
          telemetry.postureHint = `ثبات تنه: ${Math.round(k.trunkStability * 100)}% — به چرخش ادامه دهید`;
        } else {
          telemetry.postureHint = 'تنه را در مرکز ثابت نگه دارید';
        }

        if (stepProgress >= 1) {
          finished = true;
          telemetry.progress = 1;
          telemetry.score += 350;
          soundEngine.playSuccess();
          vrRig.triggerHaptic('left', 0.85, 120);
          vrRig.triggerHaptic('right', 0.85, 120);
          ctx.onComplete(Math.round(telemetry.timeLeft * 6));
          return;
        }
      }

      telemetry.progress = (pilatesStep + stepProgress) / 5;
      telemetry.score = Math.max(telemetry.score, Math.round(telemetry.progress * 500));
    },
    dispose: () => {
      ocean.dispose();
      cueTex.dispose();
    },
  };
}
