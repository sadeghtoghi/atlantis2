import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { soundEngine } from '../audio';
import {
  createAtlanteanColumn,
  createSeatedConsole,
  createTargetGuideBeacon,
  createUnderwaterParticles,
  makeLabelTexture,
} from './environmentProps';
import { createAtlantisOceanBackdrop } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

interface RuneCube {
  id: number;
  colorName: string;
  colorHex: number;
  mesh: THREE.Mesh;
  body: CANNON.Body;
  homePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
}

export function createStage4(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(true);
  soundEngine.setUnderwaterDepth(true);

  const ocean = createAtlantisOceanBackdrop(materials);
  stageGroup.add(ocean.group);

  createSeatedConsole(stageGroup, physics, materials);
  const particles = createUnderwaterParticles(stageGroup, 70, 9);
  const beacon = createTargetGuideBeacon(stageGroup);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const col = createAtlanteanColumn(5.2, 0.32, materials);
    col.position.set(Math.cos(angle) * 4.4, -0.3, Math.sin(angle) * 4.4 - 1.5);
    stageGroup.add(col);
  }

  for (const r of [1.2, 2.0, 2.8]) {
    const holoRing = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.04, 48), materials.cyanGlow);
    holoRing.rotation.x = -Math.PI / 2;
    holoRing.position.set(0, 0.02, -1.5);
    stageGroup.add(holoRing);
  }

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.8, 6, 1, true), materials.causticLightBeam);
  spire.position.set(0, 1.4, -2.2);
  stageGroup.add(spire);

  const cubeSpecs = [
    { id: 0, colorName: 'فیروزه‌ای', colorHex: 0x06b6d4, pos: new THREE.Vector3(-0.52, 1.05, -0.44) },
    { id: 1, colorName: 'طلایی', colorHex: 0xf59e0b, pos: new THREE.Vector3(0.52, 1.05, -0.44) },
    { id: 2, colorName: 'زمردی', colorHex: 0x10b981, pos: new THREE.Vector3(-0.34, 1.44, -0.52) },
    { id: 3, colorName: 'یاقوتی', colorHex: 0xf43f5e, pos: new THREE.Vector3(0.34, 1.44, -0.52) },
  ];

  const cubes: RuneCube[] = cubeSpecs.map((spec) => {
    const tex = makeLabelTexture(spec.colorName, `نماد ${spec.id + 1}`, `#${spec.colorHex.toString(16).padStart(6, '0')}`);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: spec.colorHex,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.4,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mat);
    mesh.position.copy(spec.pos);
    stageGroup.add(mesh);

    const body = new CANNON.Body({
      mass: 0.5,
      shape: new CANNON.Box(new CANNON.Vec3(0.075, 0.075, 0.075)),
      position: new CANNON.Vec3(spec.pos.x, spec.pos.y, spec.pos.z),
      linearDamping: 0.72,
      angularDamping: 0.72,
    });

    physics.addBinding({
      id: `cipher_cube_${spec.id}`,
      mesh,
      body,
      grabbable: true,
      buoyancy: 3.4,
    });

    return { ...spec, mesh, body, homePos: spec.pos.clone(), targetPos: spec.pos.clone(), mat };
  });

  const cipherCode = [0, 2, 1, 3];
  for (let i = cipherCode.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cipherCode[i], cipherCode[j]] = [cipherCode[j], cipherCode[i]];
  }
  telemetry.archiveCipherCode = [...cipherCode];
  const routes: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
  telemetry.archiveSafeRoute = routes[Math.floor(Math.random() * routes.length)];

  const routePersian =
    telemetry.archiveSafeRoute === 'left' ? 'مسیر چپ' : telemetry.archiveSafeRoute === 'center' ? 'مسیر وسط' : 'مسیر راست';

  let phase: 'show_pattern' | 'shuffle' | 'round1_input' | 'rule_switch_show' | 'round2_input' = 'show_pattern';
  let timer = 0.7;
  let showIdx = 0;
  let inputIdx = 0;
  let touchCooldown = 0;
  let finished = false;

  const shuffleTargets = () => {
    const slots = cubeSpecs.map((c) => c.pos.clone());
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    cubes.forEach((c, idx) => c.targetPos.copy(slots[idx]));
  };

  telemetry.objectiveText = 'ابتدا ترتیب روشن شدن ۴ مکعب رنگی را به خاطر بسپارید';
  telemetry.subHintText = 'پس از جابه‌جایی مکعب‌ها، باید با دست آن‌ها را به ترتیب درست لمس کنید';

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      ocean.update(elapsed);
      particles.update(elapsed);
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      if (telemetry.timeLeft <= 0) {
        finished = true;
        ctx.onFail('زمان دسترسی به آرشیو پایان یافت!');
        return;
      }

      for (const c of cubes) {
        const isHeld =
          physics.getHeld('left')?.id === `cipher_cube_${c.id}` ||
          physics.getHeld('right')?.id === `cipher_cube_${c.id}`;
        if (!isHeld) {
          const fx = (c.targetPos.x - c.body.position.x) * 18 - c.body.velocity.x * 4;
          const fy = (c.targetPos.y + Math.sin(elapsed * 2 + c.id) * 0.025 - c.body.position.y) * 18 - c.body.velocity.y * 4;
          const fz = (c.targetPos.z - c.body.position.z) * 18 - c.body.velocity.z * 4;
          c.body.applyForce(new CANNON.Vec3(fx * c.body.mass, fy * c.body.mass, fz * c.body.mass), c.body.position);
        }
        c.mat.emissiveIntensity = THREE.MathUtils.damp(c.mat.emissiveIntensity, 0.25, 8, dt);
      }

      if (phase === 'show_pattern') {
        beacon.setTarget(null);
        timer -= dt;
        if (timer <= 0) {
          if (showIdx < cipherCode.length) {
            const cube = cubes[cipherCode[showIdx]];
            cube.mat.emissiveIntensity = 3.0;
            soundEngine.playSensorChime(cube.id);
            showIdx++;
            timer = 1.0;
          } else {
            shuffleTargets();
            phase = 'shuffle';
            timer = 1.3;
            telemetry.objectiveText = 'مکعب‌ها جابه‌جا شدند — مکان جدیدشان را دنبال کنید!';
          }
        }
      } else if (phase === 'shuffle') {
        timer -= dt;
        if (timer <= 0) {
          phase = 'round1_input';
          inputIdx = 0;
          const nextCube = cubes[cipherCode[0]];
          beacon.setTarget(nextCube.mesh.position, nextCube.colorHex);
          telemetry.objectiveText = `دور ۱: مکعب ${nextCube.colorName} را لمس کنید`;
        }
      } else if (phase === 'round1_input' || phase === 'round2_input') {
        const expectedOrder = phase === 'round1_input' ? cipherCode : [...cipherCode].reverse();
        const targetCube = cubes[expectedOrder[inputIdx]];
        beacon.setTarget(targetCube.mesh.position, targetCube.colorHex);
        touchCooldown = Math.max(0, touchCooldown - dt);

        if (touchCooldown <= 0) {
          const lp = vrRig.leftHand.root.position;
          const rp = vrRig.rightHand.root.position;

          for (const c of cubes) {
            const touched =
              lp.distanceTo(c.mesh.position) < 0.22 ||
              rp.distanceTo(c.mesh.position) < 0.22 ||
              physics.getHeld('left')?.id === `cipher_cube_${c.id}` ||
              physics.getHeld('right')?.id === `cipher_cube_${c.id}`;

            if (touched) {
              touchCooldown = 0.65;
              c.mat.emissiveIntensity = 2.6;
              vrRig.triggerHaptic(rp.distanceTo(c.mesh.position) < 0.22 ? 'right' : 'left', 0.65, 60);

              if (c.id === expectedOrder[inputIdx]) {
                soundEngine.playSensorChime(c.id);
                inputIdx++;
                telemetry.score += 140;
                const done = (phase === 'round1_input' ? 0 : 4) + inputIdx;
                telemetry.progress = done / 8;

                if (inputIdx >= expectedOrder.length) {
                  if (phase === 'round1_input') {
                    soundEngine.playSuccess();
                    shuffleTargets();
                    phase = 'rule_switch_show';
                    timer = 1.8;
                    telemetry.objectiveText = 'تغییر قانون! روش قبلی را کنار بگذارید';
                    telemetry.subHintText = 'دور ۲: اکنون رمز را به ترتیب معکوس (برعکس) انتخاب کنید!';
                  } else {
                    finished = true;
                    telemetry.progress = 1;
                    soundEngine.playSuccess();
                    telemetry.postureHint = `مسیر امن بعدی کشف شد: ${routePersian}`;
                    ctx.onComplete(Math.round(telemetry.timeLeft * 5));
                    return;
                  }
                } else {
                  const nextCube = cubes[expectedOrder[inputIdx]];
                  telemetry.objectiveText = `${phase === 'round1_input' ? 'دور ۱' : 'دور ۲ (معکوس)'}: مکعب ${nextCube.colorName} را لمس کنید`;
                }
              } else {
                soundEngine.playError();
                telemetry.errors++;
                telemetry.timeLeft = Math.max(5, telemetry.timeLeft - 6);
                inputIdx = 0;
                telemetry.subHintText = 'مکعب اشتباه بود — دوباره از اولین مکعب شروع کنید';
              }
              break;
            }
          }
        }
      } else if (phase === 'rule_switch_show') {
        beacon.setTarget(null);
        timer -= dt;
        if (timer <= 0) {
          phase = 'round2_input';
          inputIdx = 0;
          const firstRev = cubes[[...cipherCode].reverse()[0]];
          telemetry.objectiveText = `دور ۲ (ترتیب معکوس): مکعب ${firstRev.colorName} را لمس کنید`;
        }
      }
    },
    dispose: () => {
      ocean.dispose();
      cubes.forEach((c) => {
        (c.mat.map as THREE.Texture | null)?.dispose();
      });
    },
  };
}
