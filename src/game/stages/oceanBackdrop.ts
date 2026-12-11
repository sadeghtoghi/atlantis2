import * as THREE from 'three';
import { AtlantisMaterials } from '../materials';

export interface OceanBackdrop {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

function makeSandTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#122938';
  ctx.fillRect(0, 0, 512, 512);

  // Soft natural sand ripples
  for (let y = 0; y < 512; y += 8) {
    const shade = 18 + Math.sin(y * 0.14) * 8;
    ctx.fillStyle = `rgba(${shade + 10}, ${shade + 32}, ${shade + 44}, 0.22)`;
    ctx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120, 180, 200, 0.05)' : 'rgba(6, 16, 26, 0.14)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function makeGaugeDialTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#06121e';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 88 : 98;
    const r2 = 108;
    ctx.strokeStyle = i % 3 === 0 ? accent : '#475569';
    ctx.lineWidth = i % 3 === 0 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(188, 86);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGaugeDial(label: string, accent: string, materials: AtlantisMaterials): { group: THREE.Group; tex: THREE.CanvasTexture } {
  const group = new THREE.Group();
  const tex = makeGaugeDialTexture(label, accent);

  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.068, 0.022, 24),
    materials.brushedBrass
  );
  bezel.rotation.x = Math.PI / 2;
  group.add(bezel);

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.054, 24),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  face.position.z = 0.012;
  group.add(face);

  return { group, tex };
}

function createFishGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.16, 0); // nose
  shape.quadraticCurveTo(0.08, 0.055, -0.05, 0.032);
  shape.lineTo(-0.14, 0.065); // upper tail fin
  shape.lineTo(-0.10, 0);
  shape.lineTo(-0.14, -0.065); // lower tail fin
  shape.lineTo(-0.05, -0.032);
  shape.quadraticCurveTo(0.08, -0.055, 0.16, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export interface CockpitFrame {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * 360° Panoramic Bathysphere / Atlantis Observation Cockpit Frame:
 * Frames left, right, overhead, floor perimeter, and rear bulkhead around the player (radius ~1.78m)
 * while leaving the forward workspace (-Z) completely clear and unobstructed.
 */
export function createCockpitFrame(materials: AtlantisMaterials): CockpitFrame {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Circular Observation Deck Trim & Floor Perimeter Ring
  const deckGeo = new THREE.RingGeometry(1.52, 1.96, 48);
  deckGeo.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, materials.darkTitanium);
  deck.position.y = 0.015;
  group.add(deck);
  disposables.push(deckGeo);

  const innerFloorTrimGeo = new THREE.TorusGeometry(1.54, 0.024, 10, 48);
  innerFloorTrimGeo.rotateX(Math.PI / 2);
  const innerFloorTrim = new THREE.Mesh(innerFloorTrimGeo, materials.brushedBrass);
  innerFloorTrim.position.y = 0.028;
  group.add(innerFloorTrim);
  disposables.push(innerFloorTrimGeo);

  const cyanDeckGlowGeo = new THREE.TorusGeometry(1.88, 0.011, 8, 48);
  cyanDeckGlowGeo.rotateX(Math.PI / 2);
  const cyanDeckGlow = new THREE.Mesh(cyanDeckGlowGeo, materials.cyanGlow);
  cyanDeckGlow.position.y = 0.032;
  group.add(cyanDeckGlow);
  disposables.push(cyanDeckGlowGeo);

  // 2. Curved Side & Rear Waist Guardrail (open ±42° toward forward -Z workspace)
  const railGeo = new THREE.TorusGeometry(1.78, 0.028, 10, 44, Math.PI * 1.52);
  railGeo.rotateX(Math.PI / 2);
  railGeo.rotateY(-Math.PI * 0.26); // Leaves forward arc (-Z) wide open
  const rail = new THREE.Mesh(railGeo, materials.brushedBrass);
  rail.position.y = 0.74;
  group.add(rail);
  disposables.push(railGeo);

  const lowerRailGeo = new THREE.TorusGeometry(1.82, 0.016, 8, 44, Math.PI * 1.52);
  lowerRailGeo.rotateX(Math.PI / 2);
  lowerRailGeo.rotateY(-Math.PI * 0.26);
  const lowerRail = new THREE.Mesh(lowerRailGeo, materials.cyanGlow);
  lowerRail.position.y = 0.48;
  group.add(lowerRail);
  disposables.push(lowerRailGeo);

  // 3. Lateral & Rear Structural Dome Ribs arching overhead
  const ribAngles = [-Math.PI * 0.38, Math.PI * 0.38, -Math.PI * 0.72, Math.PI * 0.72];
  const ribGeo = new THREE.TorusGeometry(1.82, 0.032, 10, 32, Math.PI * 0.62);
  disposables.push(ribGeo);

  const postGeo = new THREE.CylinderGeometry(0.032, 0.04, 1.52, 10);
  disposables.push(postGeo);

  for (const ang of ribAngles) {
    const ribHolder = new THREE.Group();
    ribHolder.rotation.y = ang;

    const post = new THREE.Mesh(postGeo, materials.darkTitanium);
    post.position.set(0, 0.76, -1.78);
    ribHolder.add(post);

    const overheadRib = new THREE.Mesh(ribGeo, materials.darkTitanium);
    overheadRib.position.set(0, 1.25, 0);
    overheadRib.rotation.y = Math.PI / 2;
    ribHolder.add(overheadRib);

    group.add(ribHolder);
  }

  // 4. Overhead Canopy Crown Ring high above the player (y = 2.52m)
  const crownGeo = new THREE.TorusGeometry(0.88, 0.035, 10, 36);
  crownGeo.rotateX(Math.PI / 2);
  const crown = new THREE.Mesh(crownGeo, materials.brushedBrass);
  crown.position.y = 2.52;
  group.add(crown);
  disposables.push(crownGeo);

  const crownGlowGeo = new THREE.TorusGeometry(0.76, 0.012, 8, 36);
  crownGlowGeo.rotateX(Math.PI / 2);
  const crownGlow = new THREE.Mesh(crownGlowGeo, materials.cyanGlow);
  crownGlow.position.y = 2.51;
  group.add(crownGlow);
  disposables.push(crownGlowGeo);

  // 5. Rear Observation Bulkhead Porthole behind player (z = +1.76m)
  const portholeGroup = new THREE.Group();
  portholeGroup.position.set(0, 1.24, 1.78);

  const portholeOuterGeo = new THREE.TorusGeometry(0.46, 0.045, 12, 32);
  const portholeOuter = new THREE.Mesh(portholeOuterGeo, materials.brushedBrass);
  portholeGroup.add(portholeOuter);
  disposables.push(portholeOuterGeo);

  const portholeInnerGeo = new THREE.TorusGeometry(0.39, 0.012, 8, 32);
  const portholeInner = new THREE.Mesh(portholeInnerGeo, materials.cyanGlow);
  portholeGroup.add(portholeInner);
  disposables.push(portholeInnerGeo);

  // Side accent indicator strips at 90° left and right so turning head gives instant 3D cockpit parallax
  const sideFinGeo = new THREE.BoxGeometry(0.06, 0.42, 0.22);
  disposables.push(sideFinGeo);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(sideFinGeo, materials.brushedBrass);
    fin.position.set(side * 1.76, 1.15, 0.1);
    group.add(fin);
  }

  group.add(portholeGroup);

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Serene, natural, 360° immersive Atlantis ocean backdrop:
 * - 360° panoramic bathysphere cockpit enclosure around the player
 * - Sculpted sandy seabed with real animated caustic sunlight shimmer
 * - 360° perimeter sunken basalt rocks, Atlantean stone columns & swaying kelp
 * - Sculpted streamlined fish swimming calmly all around the player
 * - Delicate Lathe+Tube jellyfish & sunbeams in every quadrant
 */
export function createAtlantisOceanBackdrop(materials: AtlantisMaterials): OceanBackdrop {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 0. 360° Panoramic Observation Cockpit Frame
  const cockpit = createCockpitFrame(materials);
  group.add(cockpit.group);
  disposables.push(cockpit);

  // 1. Sculpted Seabed with Animated Underwater Caustics
  const sandTex = makeSandTexture();
  disposables.push(sandTex);
  const seabedGeo = new THREE.PlaneGeometry(68, 68, 52, 52);
  seabedGeo.rotateX(-Math.PI / 2);
  const pos = seabedGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const mound =
      dist > 4.8
        ? Math.sin(x * 0.18) * 0.55 + Math.cos(z * 0.16) * 0.55 + Math.min(2.2, (dist - 4.8) * 0.11)
        : 0;
    pos.setY(i, -0.42 + mound);
  }
  seabedGeo.computeVertexNormals();

  const causticUniforms = { uTime: { value: 0 } };
  const seabedMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    roughness: 0.94,
    metalness: 0.04,
  });
  seabedMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = causticUniforms.uTime;
    shader.vertexShader = 'varying vec3 vWorldPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `
    );
    shader.fragmentShader = 'uniform float uTime;\nvarying vec3 vWorldPos;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float c1 = sin(vWorldPos.x * 1.4 + uTime * 0.9) * cos(vWorldPos.z * 1.3 - uTime * 0.7);
      float c2 = sin((vWorldPos.x + vWorldPos.z) * 1.8 - uTime * 0.8);
      float caustic = smoothstep(0.45, 0.95, 0.5 + 0.5 * (c1 + c2) * 0.5);
      diffuseColor.rgb += vec3(0.06, 0.18, 0.24) * caustic;
      `
    );
  };

  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.receiveShadow = true;
  group.add(seabed);
  disposables.push(seabedGeo, seabedMat);

  // 2. Natural Muted Basalt Rocks distributed 360° around the outer perimeter (8.5m - 20m)
  const rockGeo = new THREE.DodecahedronGeometry(0.65, 1);
  const rockMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.06 });
  const rockCount = 36;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const rockPalette = [0x162a38, 0x1d3544, 0x243e49, 0x2c474d];

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + Math.random() * 0.2;
    const radius = 8.5 + Math.random() * 11;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    dummy.position.set(x, -0.2 + Math.random() * 0.35, z);
    dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    const s = 0.8 + Math.random() * 1.3;
    dummy.scale.set(s * 1.3, s * 0.65, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(rockPalette[i % rockPalette.length]);
    rocks.setColorAt(i, tmpColor);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);
  disposables.push(rockGeo, rockMat);

  // 2b. Distant Sunken Atlantean Columns in a 360° Ring (r = 10.5m..13.5m)
  const colShaftGeo = new THREE.CylinderGeometry(0.38, 0.46, 5.4, 12);
  const colMat = new THREE.MeshStandardMaterial({ color: 0x234252, roughness: 0.82, metalness: 0.14 });
  const colRingGeo = new THREE.TorusGeometry(0.42, 0.04, 8, 16);
  colRingGeo.rotateX(Math.PI / 2);
  disposables.push(colShaftGeo, colMat, colRingGeo);

  const colCount = 8;
  for (let i = 0; i < colCount; i++) {
    const ang = (i / colCount) * Math.PI * 2 + 0.38;
    const r = 10.8 + (i % 2) * 2.4;
    const colGrp = new THREE.Group();
    colGrp.position.set(Math.cos(ang) * r, 2.0, Math.sin(ang) * r);
    colGrp.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.04;

    const shaft = new THREE.Mesh(colShaftGeo, colMat);
    colGrp.add(shaft);

    const glowBand = new THREE.Mesh(colRingGeo, materials.cyanGlow);
    glowBand.position.y = 0.55;
    colGrp.add(glowBand);

    group.add(colGrp);
  }

  // 3. Soft Organic Kelp Ribbons distributed 360° along the outer reef
  const kelpGeo = new THREE.PlaneGeometry(0.24, 3.8, 1, 6);
  kelpGeo.translate(0, 1.9, 0);
  const kelpPos = kelpGeo.attributes.position;
  for (let i = 0; i < kelpPos.count; i++) {
    const y = kelpPos.getY(i);
    const taper = 1.0 - (y / 3.8) * 0.72;
    kelpPos.setX(i, kelpPos.getX(i) * taper);
  }
  kelpGeo.computeVertexNormals();

  const kelpMat = new THREE.MeshStandardMaterial({
    color: 0x0f473c,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const kelpCount = 32;
  const kelp = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
  kelp.frustumCulled = false;
  const kelpSeeds: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
  for (let i = 0; i < kelpCount; i++) {
    const angle = (i / kelpCount) * Math.PI * 2;
    const r = 8.4 + (i % 3) * 2.4;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const s = 0.8 + Math.random() * 0.7;
    kelpSeeds.push({ x, y: -0.45, z, s, phase: Math.random() * Math.PI * 2 });
    dummy.position.set(x, -0.45, z);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    kelp.setMatrixAt(i, dummy.matrix);
  }
  kelp.instanceMatrix.needsUpdate = true;
  group.add(kelp);
  disposables.push(kelpGeo, kelpMat);

  // 4. Sculpted Curved Fish Silhouettes orbiting 360° calmly around the player
  const fishGeo = createFishGeometry();
  const fishMat = new THREE.MeshStandardMaterial({
    color: 0x94c5d8,
    roughness: 0.35,
    metalness: 0.45,
  });
  const fishCount = 22;
  const fishes = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  fishes.frustumCulled = false;
  const fishSeeds: Array<{ radius: number; y: number; speed: number; offset: number }> = [];
  for (let i = 0; i < fishCount; i++) {
    fishSeeds.push({
      radius: 6.4 + (i % 5) * 1.25,
      y: 1.25 + (i % 5) * 0.48,
      speed: 0.11 + (i % 3) * 0.032,
      offset: (i / fishCount) * Math.PI * 2,
    });
    tmpColor.setHex(i % 2 === 0 ? 0x93c5fd : 0xcbd5e1);
    fishes.setColorAt(i, tmpColor);
  }
  if (fishes.instanceColor) fishes.instanceColor.needsUpdate = true;
  group.add(fishes);
  disposables.push(fishGeo, fishMat);

  // 5. Delicate Background Jellyfish in all 4 quadrants around the cockpit
  const jellies: Array<{ grp: THREE.Group; basePos: THREE.Vector3; phase: number }> = [];
  const jellyPositions = [
    new THREE.Vector3(-5.8, 3.1, -8.2),
    new THREE.Vector3(6.2, 3.4, -8.8),
    new THREE.Vector3(-7.4, 2.8, 6.2),
    new THREE.Vector3(7.0, 3.2, 6.8),
  ];
  const bellPoints = [
    new THREE.Vector2(0.0, 0.18),
    new THREE.Vector2(0.14, 0.16),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.21, -0.02),
  ];
  const jellyBellGeo = new THREE.LatheGeometry(bellPoints, 20);
  const jellyMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.45,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });
  const tentacleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.03, -0.2, 0.02),
    new THREE.Vector3(-0.02, -0.45, -0.02),
    new THREE.Vector3(0.02, -0.7, 0.01),
  ]);
  const tentacleGeo = new THREE.TubeGeometry(tentacleCurve, 10, 0.006, 6, false);
  disposables.push(jellyBellGeo, jellyMat, tentacleGeo);

  jellyPositions.forEach((jp, idx) => {
    const jGrp = new THREE.Group();
    jGrp.position.copy(jp);
    jGrp.add(new THREE.Mesh(jellyBellGeo, jellyMat));
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tentacle = new THREE.Mesh(tentacleGeo, jellyMat);
      tentacle.position.set(Math.cos(a) * 0.12, -0.01, Math.sin(a) * 0.12);
      jGrp.add(tentacle);
    }
    group.add(jGrp);
    jellies.push({ grp: jGrp, basePos: jp.clone(), phase: idx * 1.7 });
  });

  // 6. Soft Volumetric Sunbeams filtering gently from above in a 360° ring
  const beamGeo = new THREE.CylinderGeometry(0.65, 2.2, 11, 16, 1, true);
  disposables.push(beamGeo);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const beam = new THREE.Mesh(beamGeo, materials.causticLightBeam);
    beam.position.set(Math.cos(a) * 9.5, 4.6, Math.sin(a) * 9.5);
    beam.rotation.z = 0.08 * Math.cos(a);
    beam.rotation.x = 0.08 * Math.sin(a);
    group.add(beam);
  }

  return {
    group,
    update: (elapsed: number) => {
      causticUniforms.uTime.value = elapsed;

      for (let i = 0; i < kelpCount; i++) {
        const ks = kelpSeeds[i];
        dummy.position.set(ks.x, ks.y, ks.z);
        dummy.rotation.set(
          Math.sin(elapsed * 0.8 + ks.phase) * 0.09,
          ks.phase,
          Math.cos(elapsed * 0.7 + ks.phase) * 0.11
        );
        dummy.scale.setScalar(ks.s);
        dummy.updateMatrix();
        kelp.setMatrixAt(i, dummy.matrix);
      }
      kelp.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < fishCount; i++) {
        const fs = fishSeeds[i];
        const a = fs.offset + elapsed * fs.speed;
        const x = Math.cos(a) * fs.radius;
        const z = Math.sin(a) * fs.radius;
        const y = fs.y + Math.sin(elapsed * 1.4 + i) * 0.09;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, -a, Math.sin(elapsed * 5 + i) * 0.08);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        fishes.setMatrixAt(i, dummy.matrix);
      }
      fishes.instanceMatrix.needsUpdate = true;

      for (const j of jellies) {
        const pulse = Math.sin(elapsed * 1.4 + j.phase);
        j.grp.position.y = j.basePos.y + Math.sin(elapsed * 0.5 + j.phase) * 0.3;
        j.grp.scale.set(1 + pulse * 0.07, 1 - pulse * 0.07, 1 + pulse * 0.07);
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
