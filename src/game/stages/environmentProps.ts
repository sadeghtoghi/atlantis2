import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { AtlantisMaterials } from '../materials';
import { PhysicsEngine } from '../physics';
import { createGaugeDial } from './oceanBackdrop';

export function createGearGeometry(outerRadius: number, innerRadius: number, teeth: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;
    const rBase = outerRadius * 0.82;

    if (i === 0) shape.moveTo(Math.cos(a0) * rBase, Math.sin(a0) * rBase);
    else shape.lineTo(Math.cos(a0) * rBase, Math.sin(a0) * rBase);

    shape.lineTo(Math.cos(a1) * rBase, Math.sin(a1) * rBase);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rBase, Math.sin(a4) * rBase);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export interface TargetGuideBeacon {
  group: THREE.Group;
  setTarget: (pos: THREE.Vector3 | null, colorHex?: number) => void;
  update: (elapsed: number) => void;
}

export function createTargetGuideBeacon(stageGroup: THREE.Group): TargetGuideBeacon {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.132, 32), mat);
  group.add(ring);

  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.07, 10), mat);
  arrow.rotation.x = Math.PI;
  arrow.position.y = 0.2;
  group.add(arrow);

  group.visible = false;
  stageGroup.add(group);

  let targetPos: THREE.Vector3 | null = null;

  return {
    group,
    setTarget: (pos: THREE.Vector3 | null, colorHex = 0xfacc15) => {
      targetPos = pos ? pos.clone() : null;
      mat.color.setHex(colorHex);
      group.visible = Boolean(targetPos);
      if (targetPos) {
        group.position.copy(targetPos);
      }
    },
    update: (elapsed: number) => {
      if (!targetPos) return;
      ring.lookAt(0, 1.25, 0);
      const scale = 1.0 + Math.sin(elapsed * 4.5) * 0.1;
      ring.scale.setScalar(scale);
      arrow.position.y = 0.2 + Math.sin(elapsed * 4.5) * 0.024;
      arrow.rotation.y = elapsed * 1.8;
    },
  };
}

/**
 * Natural multi-part Crystal Sensor Chalice (Lathe base, brushed brass collar, 3 curved claws, faceted gem).
 */
export function createCrystalSensorChalice(
  colorHex: number,
  materials: AtlantisMaterials
): { group: THREE.Group; crystal: THREE.Mesh; crystalMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const pedestalPoints = [
    new THREE.Vector2(0, -0.115),
    new THREE.Vector2(0.078, -0.115),
    new THREE.Vector2(0.068, -0.095),
    new THREE.Vector2(0.045, -0.07),
    new THREE.Vector2(0.062, -0.055),
    new THREE.Vector2(0, -0.055),
  ];
  const pedestalGeo = new THREE.LatheGeometry(pedestalPoints, 24);
  group.add(new THREE.Mesh(pedestalGeo, materials.darkTitanium));

  const brassCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.064, 0.009, 10, 24),
    materials.brushedBrass
  );
  brassCollar.rotation.x = Math.PI / 2;
  brassCollar.position.y = -0.055;
  group.add(brassCollar);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.06, -0.055, Math.sin(a) * 0.06),
      new THREE.Vector3(Math.cos(a) * 0.085, 0.0, Math.sin(a) * 0.085),
      new THREE.Vector3(Math.cos(a) * 0.058, 0.055, Math.sin(a) * 0.058),
    ]);
    const clawGeo = new THREE.TubeGeometry(curve, 8, 0.007, 6, false);
    group.add(new THREE.Mesh(clawGeo, materials.brushedBrass));
  }

  const crystalMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.22,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), crystalMat);
  crystal.scale.set(0.82, 1.32, 0.82);
  group.add(crystal);

  return { group, crystal, crystalMat };
}

export function createOxygenCanister(materials: AtlantisMaterials): THREE.Group {
  const group = new THREE.Group();
  const points = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.048, 0),
    new THREE.Vector2(0.052, 0.02),
    new THREE.Vector2(0.052, 0.18),
    new THREE.Vector2(0.028, 0.22),
    new THREE.Vector2(0.018, 0.24),
    new THREE.Vector2(0, 0.24),
  ];
  const tankGeo = new THREE.LatheGeometry(points, 20);
  tankGeo.center();
  group.add(new THREE.Mesh(tankGeo, materials.emeraldGlow));

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.03, 14), materials.brushedBrass);
  collar.position.y = 0.125;
  group.add(collar);

  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), materials.darkTitanium);
  valveWheel.rotation.x = Math.PI / 2;
  valveWheel.position.y = 0.145;
  group.add(valveWheel);

  return group;
}

export function createAtlanteanColumn(
  height: number,
  radius: number,
  materials: AtlantisMaterials
): THREE.Group {
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.8, height * 0.08, radius * 2.8),
    materials.atlanteanStone
  );
  plinth.position.y = height * 0.04;
  group.add(plinth);

  const torusBase = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.12, radius * 0.16, 10, 20),
    materials.brushedBrass
  );
  torusBase.rotation.x = Math.PI / 2;
  torusBase.position.y = height * 0.09;
  group.add(torusBase);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius, height * 0.78, 18),
    materials.atlanteanStone
  );
  shaft.position.y = height * 0.49;
  group.add(shaft);

  const ringAccent = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.94, radius * 0.06, 8, 20),
    materials.brushedBrass
  );
  ringAccent.rotation.x = Math.PI / 2;
  ringAccent.position.y = height * 0.86;
  group.add(ringAccent);

  const capital = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.6, height * 0.1, radius * 2.6),
    materials.atlanteanStone
  );
  capital.position.y = height * 0.94;
  group.add(capital);

  return group;
}

export function createSecurityDrone(
  colorHex: number,
  materials: AtlantisMaterials
): { group: THREE.Group; eyeMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 18), materials.darkTitanium);
  group.add(hull);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 10, 24), materials.brushedBrass);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.2,
  });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), eyeMat);
  eye.position.set(0, 0, 0.14);
  group.add(eye);

  for (const dir of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.22, 12), materials.darkTitanium);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(dir * 0.26, 0.02, -0.02);
    group.add(pod);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 0.12), materials.brushedBrass);
    fin.position.set(dir * 0.31, 0.05, -0.04);
    group.add(fin);
  }

  return { group, eyeMat };
}

export function makeLabelTexture(
  title: string,
  subtitle: string,
  accentColor = '#22d3ee',
  bgHex = '#071422'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(title, 256, 118);

  if (subtitle) {
    ctx.fillStyle = accentColor;
    ctx.font = '600 28px sans-serif';
    ctx.fillText(subtitle, 256, 184);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean, beveled ergonomic submarine cockpit console with curved titanium desk,
 * brushed brass trim, and two calibrated analog instrument dials.
 */
export function createSeatedConsole(
  group: THREE.Group,
  physics: PhysicsEngine,
  materials: AtlantisMaterials
) {
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.16, 36), materials.engravedFloor);
  floor.position.set(0, -0.08, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const floorRing = new THREE.Mesh(new THREE.TorusGeometry(2.48, 0.04, 10, 48), materials.brushedBrass);
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.set(0, 0.01, 0);
  group.add(floorRing);

  const floorBody = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.STATIC,
    shape: new CANNON.Box(new CANNON.Vec3(6, 0.2, 6)),
    position: new CANNON.Vec3(0, -0.2, 0),
  });
  physics.world.addBody(floorBody);

  // Sculpted beveled console slab
  const deskShape = new THREE.Shape();
  deskShape.moveTo(-0.62, -0.18);
  deskShape.lineTo(0.62, -0.18);
  deskShape.quadraticCurveTo(0.68, 0, 0.56, 0.20);
  deskShape.lineTo(-0.56, 0.20);
  deskShape.quadraticCurveTo(-0.68, 0, -0.62, -0.18);

  const deskGeo = new THREE.ExtrudeGeometry(deskShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  deskGeo.center();
  deskGeo.rotateX(Math.PI / 2 + 0.16);
  const desk = new THREE.Mesh(deskGeo, materials.darkTitanium);
  desk.position.set(0, 0.72, -0.58);
  desk.castShadow = true;
  desk.receiveShadow = true;
  group.add(desk);

  const depthGauge = createGaugeDial('عمق', '#22d3ee', materials);
  depthGauge.group.position.set(-0.44, 0.80, -0.68);
  depthGauge.group.rotation.x = -0.35;
  group.add(depthGauge.group);

  const pressureGauge = createGaugeDial('فشار', '#f59e0b', materials);
  pressureGauge.group.position.set(0.44, 0.80, -0.68);
  pressureGauge.group.rotation.x = -0.35;
  group.add(pressureGauge.group);

  for (const xSide of [-0.52, 0.52]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.72, 14), materials.darkTitanium);
    leg.position.set(xSide, 0.36, -0.56);
    group.add(leg);
  }

  const deskBody = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.STATIC,
    shape: new CANNON.Box(new CANNON.Vec3(0.62, 0.05, 0.22)),
    position: new CANNON.Vec3(0, 0.71, -0.58),
  });
  deskBody.quaternion.setFromEuler(0.16, 0, 0);
  physics.world.addBody(deskBody);

  for (const xOff of [-1.05, 1.05]) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.036, 10, 28, Math.PI * 0.65),
      materials.brushedBrass
    );
    rib.position.set(xOff, 0.85, -0.2);
    rib.rotation.y = Math.PI / 2 + (xOff > 0 ? -0.22 : 0.22);
    rib.rotation.z = 0.45;
    group.add(rib);
  }
}

/**
 * Delicate micro-motes so the underwater scene feels atmospheric without obscuring vision.
 */
export function createUnderwaterParticles(
  group: THREE.Group,
  _count = 36,
  radius = 9
): { mesh: THREE.InstancedMesh; update: (elapsed: number) => void } {
  const count = Math.min(_count, 38);
  const geo = new THREE.SphereGeometry(0.012, 6, 6);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.32,
    roughness: 0.2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const seeds: Array<{ x: number; y: number; z: number; s: number; speed: number }> = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * radius * 2;
    const y = Math.random() * 4.5;
    const z = -1.5 - Math.random() * radius;
    const s = 0.6 + Math.random() * 0.8;
    const speed = 0.14 + Math.random() * 0.22;
    seeds.push({ x, y, z, s, speed });
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);

  return {
    mesh,
    update: (elapsed: number) => {
      for (let i = 0; i < count; i++) {
        const seed = seeds[i];
        const y = ((seed.y + elapsed * seed.speed) % 4.8) - 0.2;
        const x = seed.x + Math.sin(elapsed * 0.7 + i) * 0.08;
        dummy.position.set(x, y, seed.z);
        dummy.scale.setScalar(seed.s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
