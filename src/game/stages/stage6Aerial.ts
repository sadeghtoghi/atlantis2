import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { soundEngine } from '../audio';
import { voiceGuide } from '../voiceGuide';
import {
  createSeatedConsole,
  createSecurityDrone,
  createTargetGuideBeacon,
  makeLabelTexture,
} from './environmentProps';
import { createCockpitFrame } from './oceanBackdrop';
import { StageContext, StageController } from './stageTypes';

type AttackDir = 'left' | 'top' | 'right';

interface Missile {
  mesh: THREE.Mesh;
  body: CANNON.Body;
  dir: AttackDir;
  blocked: boolean;
  ttl: number;
}

export function createStage6(ctx: StageContext): StageController {
  const { stageGroup, physics, materials, vrRig, telemetry } = ctx;
  physics.setUnderwater(false);
  soundEngine.setUnderwaterDepth(false);

  createSeatedConsole(stageGroup, physics, materials);
  const cockpit = createCockpitFrame(materials);
  stageGroup.add(cockpit.group);
  const beacon = createTargetGuideBeacon(stageGroup);

  // Shimmering 360° ocean surface below & dramatic layered canyon spires
  const oceanPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.22, metalness: 0.55 })
  );
  oceanPlane.rotation.x = -Math.PI / 2;
  oceanPlane.position.set(0, -8, 0);
  stageGroup.add(oceanPlane);

  const pillarGeo = new THREE.CylinderGeometry(1.1, 2.2, 20, 8);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3f4e63, roughness: 0.85, metalness: 0.12 });
  const pillarCount = 26;
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount);
  pillars.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const pillarData: Array<{ x: number; z: number; scaleY: number }> = [];
  for (let i = 0; i < pillarCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (6 + Math.random() * 14);
    const z = -6 - i * 2.5;
    const scaleY = 0.7 + Math.random() * 0.9;
    pillarData.push({ x, z, scaleY });
    dummy.position.set(x, -1, z);
    dummy.scale.set(1, scaleY, 1);
    dummy.updateMatrix();
    pillars.setMatrixAt(i, dummy.matrix);
  }
  pillars.instanceMatrix.needsUpdate = true;
  pillars.computeBoundingSphere();
  stageGroup.add(pillars);

  // Rescue Flyer canopy wings & Flight Yoke
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.45), materials.darkTitanium);
    wing.position.set(side * 1.45, 0.72, -1.1);
    wing.rotation.z = side * 0.12;
    stageGroup.add(wing);
  }

  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 10, 20, Math.PI * 1.4), materials.brushedBrass);
  yoke.position.set(0.28, 0.92, -0.45);
  stageGroup.add(yoke);

  const energyOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), materials.emeraldGlow);
  energyOrb.position.set(-0.45, 1.42, -0.45);
  stageGroup.add(energyOrb);

  const droneAnchors: Record<AttackDir, THREE.Vector3> = {
    left: new THREE.Vector3(-2.1, 1.35, -3.5),
    top: new THREE.Vector3(0.0, 2.30, -3.5),
    right: new THREE.Vector3(2.1, 1.35, -3.5),
  };
  const drones: Record<AttackDir, { group: THREE.Group; eyeMat: THREE.MeshStandardMaterial }> = {
    left: createSecurityDrone(0xf43f5e, materials),
    top: createSecurityDrone(0xf59e0b, materials),
    right: createSecurityDrone(0x38bdf8, materials),
  };
  (Object.keys(drones) as AttackDir[]).forEach((k) => {
    drones[k].group.position.copy(droneAnchors[k]);
    stageGroup.add(drones[k].group);
  });

  const patternTex = makeLabelTexture('الگوی حمله: چپ ← راست ← بالا', 'سپر (F) را جلوی موشک بگیرید یا با A/D جاخالی دهید', '#facc15');
  const patternBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.34),
    new THREE.MeshBasicMaterial({ map: patternTex })
  );
  patternBoard.position.set(0, 0.96, -0.78);
  patternBoard.rotation.x = -0.22;
  stageGroup.add(patternBoard);

  const attackPattern: AttackDir[] = ['left', 'right', 'top', 'left', 'right', 'top'];
  let waveIndex = 0;
  let missilesBlocked = 0;
  const targetWaves = 6;
  let fireTimer = 1.6;
  let orbActive = false;
  const missiles: Missile[] = [];
  let finished = false;

  const spawnMissile = (dir: AttackDir) => {
    const start = droneAnchors[dir].clone();
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 10), materials.crimsonGlow);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(start);
    stageGroup.add(mesh);

    const body = new CANNON.Body({
      mass: 0.3,
      shape: new CANNON.Sphere(0.09),
      position: new CANNON.Vec3(start.x, start.y, start.z),
      linearDamping: 0.01,
    });
    const vel = new THREE.Vector3(0, 1.15, -0.35).sub(start).normalize().multiplyScalar(2.3);
    body.velocity.set(vel.x, vel.y, vel.z);

    physics.addBinding({
      id: `missile_${Date.now()}_${Math.random()}`,
      mesh,
      body,
      buoyancy: 9.82,
    });
    missiles.push({ mesh, body, dir, blocked: false, ttl: 5 });
  };

  telemetry.objectiveText = 'با سپر دفاعی (کلید F یا تریگر) موشک‌های پهپادها را دفع کنید!';
  telemetry.subHintText = 'الگو: چپ ← راست ← بالا — فلش راهنما گوی انرژی یا مسیر حمله را نشان می‌دهد';
  telemetry.waterLevel = 0;

  return {
    update: (dt: number, elapsed: number) => {
      if (finished) return;
      beacon.update(elapsed);

      telemetry.timeLeft = Math.max(0, telemetry.timeLeft - dt);
      if (telemetry.timeLeft <= 0 || telemetry.hullIntegrity <= 0) {
        finished = true;
        ctx.onFail('پرنده نجات آسیب دید! سپر (F) را نگه دارید یا با A/D/W جاخالی دهید.');
        return;
      }

      for (let i = 0; i < pillarCount; i++) {
        const pd = pillarData[i];
        pd.z += dt * 14;
        if (pd.z > 6) pd.z -= 60;
        dummy.position.set(pd.x, -1, pd.z);
        dummy.scale.set(1, pd.scaleY, 1);
        dummy.updateMatrix();
        pillars.setMatrixAt(i, dummy.matrix);
      }
      pillars.instanceMatrix.needsUpdate = true;

      const k = vrRig.kinematics;
      yoke.rotation.z = -k.trunkLeanX * 2.4;
      const lp = vrRig.leftHand.root.position;
      const rp = vrRig.rightHand.root.position;

      if (orbActive) {
        energyOrb.visible = true;
        energyOrb.rotation.y += dt * 3;
        beacon.setTarget(energyOrb.position, 0x34d399);
        if (rp.distanceTo(energyOrb.position) < 0.26 || lp.distanceTo(energyOrb.position) < 0.26) {
          orbActive = false;
          energyOrb.visible = false;
          beacon.setTarget(null);
          telemetry.hullIntegrity = Math.min(100, telemetry.hullIntegrity + 15);
          telemetry.score += 180;
          soundEngine.playSensorChime(3);
          vrRig.triggerHaptic('right', 0.6, 70);
        }
      } else {
        energyOrb.visible = false;
      }

      fireTimer -= dt;
      if (fireTimer <= 0 && waveIndex < targetWaves) {
        const dir = attackPattern[waveIndex % attackPattern.length];
        spawnMissile(dir);
        drones[dir].eyeMat.emissiveIntensity = 3.5;
        soundEngine.playTone(320 + waveIndex * 40, 0.2, 'sawtooth', 0.18);
        voiceGuide.speakClip(dir === 'left' ? 's6_left' : dir === 'right' ? 's6_right' : 's6_up', 'normal');
        waveIndex++;
        fireTimer = 2.6;
        if (waveIndex % 2 === 0) {
          orbActive = true;
          energyOrb.position.set(waveIndex % 4 === 0 ? -0.45 : 0.45, 1.44, -0.45);
        }
      }

      let nearestActiveMissile: Missile | null = null;
      for (let i = missiles.length - 1; i >= 0; i--) {
        const m = missiles[i];
        m.ttl -= dt;
        const pos = m.mesh.position;
        if (!m.blocked && !nearestActiveMissile) nearestActiveMissile = m;

        const shieldNear =
          (vrRig.leftHand.shieldActive && lp.distanceTo(pos) < 0.45) ||
          (vrRig.rightHand.shieldActive && rp.distanceTo(pos) < 0.45) ||
          lp.distanceTo(pos) < 0.28 ||
          rp.distanceTo(pos) < 0.28;
        const dodgedWithTrunk =
          (m.dir === 'left' && k.trunkLeanX > 0.1) ||
          (m.dir === 'right' && k.trunkLeanX < -0.1) ||
          (m.dir === 'top' && k.trunkLeanZ < -0.08);

        if (!m.blocked && (shieldNear || (pos.z > -0.8 && dodgedWithTrunk))) {
          m.blocked = true;
          m.body.velocity.set((Math.random() - 0.5) * 4, 3, -6);
          missilesBlocked++;
          telemetry.score += 200;
          telemetry.progress = missilesBlocked / targetWaves;
          soundEngine.playShieldDeflect();
          vrRig.triggerHaptic('left', 0.85, 80);
          telemetry.postureHint = dodgedWithTrunk ? 'جاخالی دقیق با تنه!' : 'موشک با سپر دفع شد!';

          if (missilesBlocked >= targetWaves) {
            finished = true;
            telemetry.progress = 1;
            soundEngine.playSuccess();
            ctx.onComplete(Math.round(telemetry.timeLeft * 6));
            return;
          }
        }

        if (!m.blocked && pos.z > -0.1) {
          telemetry.hullIntegrity = Math.max(0, telemetry.hullIntegrity - 16);
          telemetry.errors++;
          soundEngine.playError();
          m.ttl = 0;
        }

        if (m.ttl <= 0) {
          physics.world.removeBody(m.body);
          stageGroup.remove(m.mesh);
          missiles.splice(i, 1);
        }
      }

      if (!orbActive && nearestActiveMissile) {
        beacon.setTarget(nearestActiveMissile.mesh.position, 0xef4444);
      }

      const nextExpected = attackPattern[Math.min(waveIndex, attackPattern.length - 1)];
      const nextFa = nextExpected === 'left' ? 'چپ' : nextExpected === 'right' ? 'راست' : 'بالا';
      telemetry.subHintText = `حمله بعدی از سمت ${nextFa} است (${missilesBlocked}/${targetWaves} دفع شده)`;
    },
    dispose: () => {
      patternTex.dispose();
      cockpit.dispose();
    },
  };
}
