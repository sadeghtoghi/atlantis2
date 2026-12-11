import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { soundEngine } from '../audio';
import {
  createOxygenCanister,
  createSeatedConsole,
  createTargetGuideBeacon,
  createUnderwaterParticles,
  makeLabelTexture,
} from './environmentProps';
import { createAtlantisOceanBackdrop } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

export function createStage5(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(true);
  soundEngine.setUnderwaterDepth(true);

  const ocean = createAtlantisOceanBackdrop(materials);
  stageGroup.add(ocean.group);

  createSeatedConsole(stageGroup, physics, materials);
  const particles = createUnderwaterParticles(stageGroup, 85, 9);
  const beacon = createTargetGuideBeacon(stageGroup);

  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7, 24, 24),
    materials.risingWater
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 0.06, -1);
  stageGroup.add(waterMesh);

  const strobeLight = new THREE.PointLight(0xef4444, 2.2, 8);
  strobeLight.position.set(0, 2.5, -1.2);
  stageGroup.add(strobeLight);

  // 1. Physical Multi-Link Emergency Rope
  const ropeAnchor = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.STATIC,
    position: new CANNON.Vec3(-0.38, 1.95, -0.45),
  });
  physics.world.addBody(ropeAnchor);

  let prevBody = ropeAnchor;
  let ropeHandleBody!: CANNON.Body;
  let ropeHandleMesh!: THREE.Mesh;

  for (let i = 0; i < 4; i++) {
    const isLast = i === 3;
    const segMesh = new THREE.Mesh(
      isLast ? new THREE.TorusGeometry(0.07, 0.02, 10, 20) : new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8),
      isLast ? materials.amberGlow : materials.ropeMaterial
    );
    const yPos = 1.78 - i * 0.16;
    segMesh.position.set(-0.38, yPos, -0.45);
    stageGroup.add(segMesh);

    const segBody = new CANNON.Body({
      mass: isLast ? 0.6 : 0.3,
      shape: new CANNON.Sphere(isLast ? 0.075 : 0.03),
      position: new CANNON.Vec3(-0.38, yPos, -0.45),
      linearDamping: 0.6,
    });
    physics.addBinding({
      id: `rope_seg_${i}`,
      mesh: segMesh,
      body: segBody,
      grabbable: isLast,
      buoyancy: 1.5,
    });
    physics.addConstraint(new CANNON.DistanceConstraint(prevBody, segBody, 0.16));
    prevBody = segBody;
    if (isLast) {
      ropeHandleBody = segBody;
      ropeHandleMesh = segMesh;
    }
  }

  // 2. Large Two-Handed Brass Valve Wheel (HingeConstraint)
  const wheelGroup = new THREE.Group();
  const wheelOuter = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 12, 28), materials.brushedBrass);
  const spoke1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), materials.darkTitanium);
  const spoke2 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), materials.darkTitanium);
  spoke2.rotation.z = Math.PI / 2;
  wheelGroup.add(wheelOuter, spoke1, spoke2);
  wheelGroup.position.set(0.32, 1.1, -0.48);
  stageGroup.add(wheelGroup);

  const wheelAnchor = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, position: new CANNON.Vec3(0.32, 1.1, -0.48) });
  physics.world.addBody(wheelAnchor);
  const wheelBody = new CANNON.Body({
    mass: 1.8,
    shape: new CANNON.Cylinder(0.22, 0.22, 0.05, 16),
    position: new CANNON.Vec3(0.32, 1.1, -0.48),
    angularDamping: 0.5,
  });
  physics.addBinding({
    id: 'stage5_valve_wheel',
    mesh: wheelGroup,
    body: wheelBody,
    grabbable: true,
    buoyancy: 3.4,
  });
  physics.addConstraint(
    new CANNON.HingeConstraint(wheelAnchor, wheelBody, {
      pivotA: new CANNON.Vec3(0, 0, 0),
      axisA: new CANNON.Vec3(0, 0, 1),
      pivotB: new CANNON.Vec3(0, 0, 0),
      axisB: new CANNON.Vec3(0, 0, 1),
    })
  );

  // 3. Realistic Lathe Oxygen Canisters
  const gearLeft = createOxygenCanister(materials);
  gearLeft.position.set(-0.62, 0.94, -0.42);
  stageGroup.add(gearLeft);
  const gearRight = createOxygenCanister(materials);
  gearRight.position.set(0.62, 0.94, -0.42);
  stageGroup.add(gearRight);

  // 4. Overhead falling beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.22), materials.darkTitanium);
  beam.position.set(0, 1.85, -0.32);
  beam.visible = false;
  stageGroup.add(beam);

  // 5. Three Exit Airlock Doors
  const safeRoute = telemetry.archiveSafeRoute;
  const routeDefs: Array<{ key: 'left' | 'center' | 'right'; x: number; title: string; sub: string; color: string }> = [
    {
      key: 'left',
      x: -0.52,
      title: 'خروجی چپ',
      sub: safeRoute === 'left' ? 'اکسیژن ۹۸٪ · امن' : safeRoute === 'center' ? 'مسیر مسدود!' : 'کمبود اکسیژن!',
      color: safeRoute === 'left' ? '#34d399' : '#f87171',
    },
    {
      key: 'center',
      x: 0.0,
      title: 'خروجی وسط',
      sub: safeRoute === 'center' ? 'اکسیژن ۹۸٪ · امن' : safeRoute === 'right' ? 'مسیر مسدود!' : 'کمبود اکسیژن!',
      color: safeRoute === 'center' ? '#34d399' : '#f87171',
    },
    {
      key: 'right',
      x: 0.52,
      title: 'خروجی راست',
      sub: safeRoute === 'right' ? 'اکسیژن ۹۸٪ · امن' : safeRoute === 'left' ? 'مسیر مسدود!' : 'کمبود اکسیژن!',
      color: safeRoute === 'right' ? '#34d399' : '#f87171',
    },
  ];

  const doorMeshes = routeDefs.map((rd) => {
    const tex = makeLabelTexture(rd.title, rd.sub, rd.color);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.06),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3 })
    );
    mesh.position.set(rd.x, 1.24, -0.58);
    mesh.visible = false;
    stageGroup.add(mesh);
    return { key: rd.key, mesh, tex };
  });

  const waterSpeed = telemetry.enduranceIntensity === 'gentle' ? 0.005 : telemetry.enduranceIntensity === 'intensive' ? 0.01 : 0.0075;
  let step: 'rope' | 'wheel' | 'equipment' | 'duck' | 'choose_exit' = 'rope';
  let stepMeter = 0;
  let leftGearGot = false;
  let rightGearGot = false;
  let finished = false;

  telemetry.waterLevel = 0.08;
  telemetry.objectiveText = 'گام ۱ از ۵: حلقه طناب طلایی سمت چپ را لمس یا بکشید!';
  telemetry.subHintText = 'فلش راهنما روی حلقه طناب قرار دارد';

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      ocean.update(elapsed);
      particles.update(elapsed);
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      telemetry.waterLevel = Math.min(1, telemetry.waterLevel + dt * waterSpeed);
      waterMesh.position.y = 0.06 + telemetry.waterLevel * 0.95;
      strobeLight.intensity = 1.0 + Math.sin(elapsed * 8) * 1.4;

      if (telemetry.timeLeft <= 0 || telemetry.waterLevel >= 0.99) {
        finished = true;
        ctx.onFail('سطح آب به سقف رسید! دوباره با سرعت و ریتم متناوب تلاش کنید.');
        return;
      }

      const lp = vrRig.leftHand.root.position;
      const rp = vrRig.rightHand.root.position;
      const k = vrRig.kinematics;

      if (step === 'rope') {
        beacon.setTarget(ropeHandleMesh.position, 0xf59e0b);
        const nearHandle =
          lp.distanceTo(ropeHandleMesh.position) < 0.25 ||
          rp.distanceTo(ropeHandleMesh.position) < 0.25 ||
          physics.getHeld('left')?.id === 'rope_seg_3' ||
          physics.getHeld('right')?.id === 'rope_seg_3';
        if (nearHandle) {
          ropeHandleBody.applyForce(new CANNON.Vec3(0, -14, 0), ropeHandleBody.position);
          stepMeter = Math.min(1, stepMeter + dt * 0.72);
          telemetry.postureHint = `در حال کشیدن طناب اضطراری (${Math.round(stepMeter * 100)}%)`;
        }
        if (stepMeter >= 1) {
          step = 'wheel';
          stepMeter = 0;
          soundEngine.playSuccess();
          vrRig.triggerHaptic('left', 0.7, 80);
          telemetry.objectiveText = 'گام ۲ از ۵: فلکه برنجی سمت راست را بچرخانید!';
          telemetry.subHintText = 'دست‌ها را نزدیک فلکه نگه دارید تا باز شود';
        }
      } else if (step === 'wheel') {
        beacon.setTarget(wheelGroup.position, 0xfbbf24);
        const lDist = lp.distanceTo(wheelGroup.position);
        const rDist = rp.distanceTo(wheelGroup.position);
        if (lDist < 0.45 || rDist < 0.45) {
          wheelBody.angularVelocity.z = 4.2;
          const bonus = lDist < 0.45 && rDist < 0.45 ? 0.7 : 0.42;
          stepMeter = Math.min(1, stepMeter + dt * bonus);
          telemetry.postureHint = `چرخش فلکه (${Math.round(stepMeter * 100)}%)`;
        }
        if (stepMeter >= 1) {
          step = 'equipment';
          stepMeter = 0;
          soundEngine.playSuccess();
          telemetry.objectiveText = 'گام ۳ از ۵: کپسول‌های اکسیژن سبز چپ و راست را بردارید!';
          telemetry.subHintText = 'ابتدا کپسول چپ و سپس کپسول راست را لمس کنید';
        }
      } else if (step === 'equipment') {
        if (!leftGearGot) beacon.setTarget(gearLeft.position, 0x34d399);
        else if (!rightGearGot) beacon.setTarget(gearRight.position, 0x34d399);

        if (!leftGearGot && (lp.distanceTo(gearLeft.position) < 0.25 || rp.distanceTo(gearLeft.position) < 0.25)) {
          leftGearGot = true;
          gearLeft.visible = false;
          soundEngine.playSensorChime(1);
          vrRig.triggerHaptic('left', 0.6, 60);
        }
        if (!rightGearGot && (rp.distanceTo(gearRight.position) < 0.25 || lp.distanceTo(gearRight.position) < 0.25)) {
          rightGearGot = true;
          gearRight.visible = false;
          soundEngine.playSensorChime(2);
          vrRig.triggerHaptic('right', 0.6, 60);
        }
        telemetry.postureHint = `کپسول چپ: ${leftGearGot ? '✓' : '…'} | کپسول راست: ${rightGearGot ? '✓' : '…'}`;
        if (leftGearGot && rightGearGot) {
          step = 'duck';
          stepMeter = 0;
          beam.visible = true;
          beacon.setTarget(null);
          soundEngine.playMechanicalClunk(130);
          telemetry.objectiveText = 'گام ۴ از ۵: تیرآهن سقوط کرد! به جلو خم شوید (کلید W)';
          telemetry.subHintText = 'سر و تنه را کمی به جلو خم کنید تا از زیر تیرآهن عبور کنید';
        }
      } else if (step === 'duck') {
        beam.position.y = THREE.MathUtils.damp(beam.position.y, 1.38, 6, dt);
        if (k.trunkLeanZ < -0.09) {
          stepMeter = Math.min(1, stepMeter + dt * 0.9);
          telemetry.postureHint = 'خم شدن کنترل‌شده به جلو ثبت شد!';
        } else {
          telemetry.postureHint = 'سر و تنه را کمی به جلو خم کنید (W)';
        }
        if (stepMeter >= 1) {
          step = 'choose_exit';
          beam.visible = false;
          doorMeshes.forEach((d) => (d.mesh.visible = true));
          const safeDoor = doorMeshes.find((d) => d.key === safeRoute)!;
          beacon.setTarget(safeDoor.mesh.position, 0x34d399);
          soundEngine.playSuccess();
          telemetry.objectiveText = 'گام ۵ از ۵: در خروجی سبز رنگ (اکسیژن ۹۸٪) را لمس کنید!';
          telemetry.subHintText = 'فلش راهنما روی مسیر امن قرار دارد';
        }
      } else if (step === 'choose_exit') {
        for (const d of doorMeshes) {
          const hit = lp.distanceTo(d.mesh.position) < 0.24 || rp.distanceTo(d.mesh.position) < 0.24;
          if (hit) {
            if (d.key === safeRoute) {
              finished = true;
              telemetry.progress = 1;
              telemetry.score += 420;
              soundEngine.playSuccess();
              vrRig.triggerHaptic('right', 0.9, 120);
              ctx.onComplete(Math.round(telemetry.timeLeft * 5));
              return;
            } else {
              soundEngine.playError();
              telemetry.errors++;
              telemetry.waterLevel = Math.min(0.92, telemetry.waterLevel + 0.12);
              telemetry.subHintText = 'این مسیر مسدود یا کم‌اکسیژن است! تابلوی سبز امن را بزنید';
              vrRig.triggerHaptic('left', 0.8, 120);
            }
          }
        }
      }

      const stepMap = { rope: 0, wheel: 1, equipment: 2, duck: 3, choose_exit: 4 };
      telemetry.progress = (stepMap[step] + stepMeter) / 5;
    },
    dispose: () => {
      ocean.dispose();
      doorMeshes.forEach((d) => d.tex.dispose());
    },
  };
}
