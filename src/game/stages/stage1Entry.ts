import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { soundEngine } from '../audio';
import { voiceGuide } from '../voiceGuide';
import {
  createAtlanteanColumn,
  createCrystalSensorChalice,
  createSeatedConsole,
  createTargetGuideBeacon,
  createUnderwaterParticles,
  makeLabelTexture,
} from './environmentProps';
import { createAtlantisOceanBackdrop } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

interface SensorPad {
  index: number;
  label: string;
  colorHex: number;
  basePos: THREE.Vector3;
  group: THREE.Group;
  crystal: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  body: CANNON.Body;
  labelTex: THREE.CanvasTexture;
  pressDepth: number;
  litTimer: number;
}

export function createStage1(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(true);
  soundEngine.setUnderwaterDepth(true);

  const ocean = createAtlantisOceanBackdrop(materials);
  stageGroup.add(ocean.group);

  createSeatedConsole(stageGroup, physics, materials);
  const particles = createUnderwaterParticles(stageGroup, 100, 10);
  const beacon = createTargetGuideBeacon(stageGroup);

  // Monumental Atlantis Ring Gate & sunken colonnade
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 2.2, -7.0);
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.8, 0.28, 16, 48),
    materials.atlanteanStone
  );
  gateGroup.add(outerRing);

  const innerEnergyRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.08, 12, 48),
    materials.cyanGlow
  );
  gateGroup.add(innerEnergyRing);

  const gatePortal = new THREE.Mesh(
    new THREE.CircleGeometry(2.35, 36),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    })
  );
  gateGroup.add(gatePortal);
  stageGroup.add(gateGroup);

  for (const [cx, cz] of [
    [-4.2, -5.5],
    [4.2, -5.5],
    [-5.8, -8.5],
    [5.8, -8.5],
  ]) {
    const col = createAtlanteanColumn(5.0, 0.36, materials);
    col.position.set(cx, -0.3, cz);
    stageGroup.add(col);
  }

  // Rising water plane inside the submarine cabin
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 5.2, 24, 24),
    materials.risingWater
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 0.02, 0);
  stageGroup.add(waterMesh);

  // 4 Ornate Crystal Sensor Pedestals with crisp Persian labels
  const sensorConfigs = [
    { index: 0, label: 'حسگر ۱ · راست', sub: 'دست راست + خم راست', colorHex: 0xf59e0b, pos: new THREE.Vector3(0.55, 1.02, -0.44) },
    { index: 1, label: 'حسگر ۲ · چپ', sub: 'دست چپ + خم چپ', colorHex: 0x06b6d4, pos: new THREE.Vector3(-0.55, 1.02, -0.44) },
    { index: 2, label: 'حسگر ۳ · بالا', sub: 'کشش دست به بالا', colorHex: 0x10b981, pos: new THREE.Vector3(0.0, 1.50, -0.48) },
    { index: 3, label: 'حسگر ۴ · مورب', sub: 'چرخش و دست مخالف', colorHex: 0xf43f5e, pos: new THREE.Vector3(-0.36, 1.28, -0.34) },
  ];

  const sensors: SensorPad[] = sensorConfigs.map((cfg) => {
    const chalice = createCrystalSensorChalice(cfg.colorHex, materials);
    chalice.group.position.copy(cfg.pos);
    stageGroup.add(chalice.group);

    const labelTex = makeLabelTexture(cfg.label, cfg.sub, `#${cfg.colorHex.toString(16).padStart(6, '0')}`);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.095),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    plaque.position.set(0, -0.14, 0.04);
    chalice.group.add(plaque);

    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      shape: new CANNON.Sphere(0.11),
      position: new CANNON.Vec3(cfg.pos.x, cfg.pos.y, cfg.pos.z),
    });
    physics.world.addBody(body);

    return {
      index: cfg.index,
      label: cfg.label,
      colorHex: cfg.colorHex,
      basePos: cfg.pos.clone(),
      group: chalice.group,
      crystal: chalice.crystal,
      mat: chalice.crystalMat,
      body,
      labelTex,
      pressDepth: 0,
      litTimer: 0,
    };
  });

  // Physical Reward Keycard that spawns on completion
  const cardTex = makeLabelTexture('کارت دسترسی مرکزی', 'برای مرحله ۲ بردارید', '#22d3ee');
  const cardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.12, 0.016),
    new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.25, metalness: 0.6 })
  );
  cardMesh.visible = false;
  stageGroup.add(cardMesh);
  const cardBody = new CANNON.Body({
    mass: 0.4,
    shape: new CANNON.Box(new CANNON.Vec3(0.1, 0.06, 0.01)),
    position: new CANNON.Vec3(0, 1.15, -0.48),
  });
  let cardSpawned = false;

  let round = 1;
  let sequence: number[] = [0, 1, 2];
  let phase: 'showing' | 'input' | 'claim_card' = 'showing';
  let showIndex = 0;
  let showTimer = 0.6;
  let inputIndex = 0;
  let touchCooldown = 0;
  let gateOpenProgress = 0;
  let finished = false;

  const generateRound2 = () => {
    const pool = [0, 1, 2, 3];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    sequence = pool;
    round = 2;
    phase = 'showing';
    showIndex = 0;
    showTimer = 0.7;
    inputIndex = 0;
  };

  telemetry.objectiveText = 'ابتدا به ترتیب روشن شدن کریستال‌ها دقت کنید';
  telemetry.subHintText = 'بعد از خاموش شدن نورها، فلش راهنما ترتیب را به شما یادآوری می‌کند';
  telemetry.waterLevel = 0.05;
  telemetry.progress = 0;

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      ocean.update(elapsed);
      particles.update(elapsed);
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      telemetry.waterLevel = Math.min(1, telemetry.waterLevel + dt * 0.0085);
      waterMesh.position.y = 0.02 + telemetry.waterLevel * 0.92;

      if (telemetry.timeLeft <= 0 || telemetry.waterLevel >= 0.99) {
        finished = true;
        ctx.onFail('آب کابین پر شد! نگران نباشید، می‌توانید دوباره تلاش کنید.');
        return;
      }

      const k = vrRig.kinematics;
      if (Math.abs(k.trunkLeanX) > 0.08) {
        telemetry.postureHint = k.trunkLeanX > 0 ? 'انتقال وزن به راست ثبت شد' : 'انتقال وزن به چپ ثبت شد';
      } else if (k.overheadDetected) {
        telemetry.postureHint = 'کشش دست به بالا ثبت شد';
      } else if (k.crossBodyDetected !== 'none') {
        telemetry.postureHint = 'چرخش تنه و دسترسی مورب ثبت شد';
      } else {
        telemetry.postureHint = 'تعادل نشسته متعادل است';
      }

      for (const s of sensors) {
        s.crystal.rotation.y += dt * 1.4;
        s.pressDepth = THREE.MathUtils.damp(s.pressDepth, 0, 10, dt);
        s.litTimer = Math.max(0, s.litTimer - dt);
        const lit = s.litTimer > 0;
        s.mat.emissiveIntensity = THREE.MathUtils.damp(s.mat.emissiveIntensity, lit ? 3.2 : 0.28, 12, dt);
        const scale = lit ? 1.25 : 1.0 - s.pressDepth * 0.14;
        s.crystal.scale.set(0.85 * scale, 1.3 * scale, 0.85 * scale);
      }

      if (phase === 'showing') {
        beacon.setTarget(null);
        telemetry.objectiveText = `گام ${round} از ۲: ترتیب نورانی کریستال‌ها را تماشا کنید`;
        showTimer -= dt;
        if (showTimer <= 0) {
          if (showIndex < sequence.length) {
            const targetId = sequence[showIndex];
            sensors[targetId].litTimer = 0.85;
            soundEngine.playSensorChime(targetId);
            showIndex++;
            showTimer = 1.05;
          } else {
            phase = 'input';
            const expected = sensors[sequence[0]];
            beacon.setTarget(expected.basePos, expected.colorHex);
            telemetry.objectiveText = `نوبت شماست! اکنون ${expected.label} را لمس کنید`;
            telemetry.subHintText = `گام ${inputIndex + 1} از ${sequence.length} — دست یا نشانگر را روی کریستال نشانه‌گذاری‌شده ببرید`;
          }
        }
      } else if (phase === 'input') {
        touchCooldown = Math.max(0, touchCooldown - dt);
        const expectedSensor = sensors[sequence[inputIndex]];
        beacon.setTarget(expectedSensor.basePos, expectedSensor.colorHex);

        if (touchCooldown <= 0) {
          const leftPos = vrRig.leftHand.root.position;
          const rightPos = vrRig.rightHand.root.position;

          for (const s of sensors) {
            const hitLeft = leftPos.distanceTo(s.basePos) < 0.23;
            const hitRight = rightPos.distanceTo(s.basePos) < 0.23;
            if (hitLeft || hitRight) {
              touchCooldown = 0.55;
              s.pressDepth = 1;
              s.litTimer = 0.45;
              vrRig.triggerHaptic(hitRight ? 'right' : 'left', 0.65, 65);

              if (s.index === sequence[inputIndex]) {
                soundEngine.playSensorChime(s.index);
                inputIndex++;
                telemetry.score += 120;
                const doneSteps = (round === 1 ? 0 : 3) + inputIndex;
                telemetry.progress = doneSteps / 7;

                if (inputIndex >= sequence.length) {
                  if (round === 1) {
                    soundEngine.playSuccess();
                    generateRound2();
                  } else {
                    phase = 'claim_card';
                    soundEngine.playSuccess();
                    cardMesh.visible = true;
                    physics.addBinding({
                      id: 'stage1_keycard',
                      mesh: cardMesh,
                      body: cardBody,
                      grabbable: true,
                      buoyancy: 2.2,
                    });
                    cardBody.applyImpulse(new CANNON.Vec3(0, 0.9, 0.25));
                    cardSpawned = true;
                    telemetry.objectiveText = 'عالی! دروازه باز شد — کارت دسترسی جلوی شما را لمس کنید';
                    telemetry.subHintText = 'کارت فیزیکی درخشان را بگیرید تا وارد ایستگاه مرکزی شوید';
                  }
                } else {
                  const nextS = sensors[sequence[inputIndex]];
                  telemetry.objectiveText = `آفرین! حالا ${nextS.label} را لمس کنید`;
                  telemetry.subHintText = `گام ${inputIndex + 1} از ${sequence.length}`;
                }
              } else {
                soundEngine.playError();
                voiceGuide.speakClip('s1_wrong', 'high');
                telemetry.errors += 1;
                telemetry.waterLevel = Math.min(0.92, telemetry.waterLevel + 0.1);
                telemetry.timeLeft = Math.max(5, telemetry.timeLeft - 5);
                telemetry.subHintText = 'کریستال اشتباه بود! ترتیب نورانی دوباره نمایش داده می‌شود';
                phase = 'showing';
                showIndex = 0;
                showTimer = 0.9;
                inputIndex = 0;
              }
              break;
            }
          }
        }
      } else if (phase === 'claim_card') {
        gateOpenProgress = Math.min(1, gateOpenProgress + dt * 0.85);
        innerEnergyRing.rotation.z += dt * 3.0;
        gatePortal.scale.setScalar(1 + gateOpenProgress * 0.4);
        (gatePortal.material as THREE.MeshBasicMaterial).opacity = 0.25 + gateOpenProgress * 0.45;
        beacon.setTarget(cardMesh.position, 0x22d3ee);

        if (cardSpawned) {
          const dLeft = vrRig.leftHand.root.position.distanceTo(cardMesh.position);
          const dRight = vrRig.rightHand.root.position.distanceTo(cardMesh.position);
          const grabbed =
            physics.getHeld('left')?.id === 'stage1_keycard' ||
            physics.getHeld('right')?.id === 'stage1_keycard' ||
            dLeft < 0.25 ||
            dRight < 0.25;

          if (grabbed && gateOpenProgress > 0.65) {
            finished = true;
            telemetry.progress = 1;
            vrRig.triggerHaptic('right', 0.8, 120);
            ctx.onComplete(Math.round(telemetry.timeLeft * 5));
          }
        }
      }
    },
    dispose: () => {
      ocean.dispose();
      cardTex.dispose();
      sensors.forEach((s) => s.labelTex.dispose());
    },
  };
}
