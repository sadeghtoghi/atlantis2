import * as THREE from 'three';

export interface AtlantisMaterials {
  brushedBrass: THREE.MeshPhysicalMaterial;
  darkTitanium: THREE.MeshPhysicalMaterial;
  atlanteanStone: THREE.MeshStandardMaterial;
  engravedFloor: THREE.MeshStandardMaterial;
  opticalGlass: THREE.MeshPhysicalMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  crimsonGlow: THREE.MeshStandardMaterial;
  emeraldGlow: THREE.MeshStandardMaterial;
  risingWater: THREE.MeshStandardMaterial;
  causticLightBeam: THREE.ShaderMaterial;
  hologramShield: THREE.ShaderMaterial;
  ropeMaterial: THREE.MeshStandardMaterial;
  updateUniforms: (elapsed: number) => void;
  dispose: () => void;
}

function makeBrushedMetalTexture(baseHex: string, streakHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 512;
    const len = 60 + Math.random() * 240;
    const x = Math.random() * 512;
    ctx.strokeStyle = streakHex;
    ctx.globalAlpha = 0.04 + Math.random() * 0.09;
    ctx.lineWidth = 0.7 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 2);
    ctx.stroke();
  }

  // Subtle panel rivets/seams
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = '#0a0f18';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 496, 496);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStoneTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = 512;
  albedoCanvas.height = 512;
  const actx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d')!;

  actx.fillStyle = '#182b3a';
  actx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle marble grain + mineral patches
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 4 + Math.random() * 26;
    actx.fillStyle = Math.random() > 0.5 ? 'rgba(34, 64, 84, 0.16)' : 'rgba(11, 22, 33, 0.22)';
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();

    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(200,200,200,0.08)' : 'rgba(50,50,50,0.08)';
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Carved Atlantean geometric grooves
  actx.strokeStyle = 'rgba(182, 148, 86, 0.45)';
  actx.lineWidth = 3;
  bctx.strokeStyle = '#202020';
  bctx.lineWidth = 5;

  for (let gx = 64; gx < 512; gx += 128) {
    actx.strokeRect(gx - 48, 16, 96, 480);
    bctx.strokeRect(gx - 48, 16, 96, 480);
    // Concentric Atlantean circle motif
    actx.beginPath();
    actx.arc(gx, 256, 32, 0, Math.PI * 2);
    actx.stroke();
    bctx.beginPath();
    bctx.arc(gx, 256, 32, 0, Math.PI * 2);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  return { map, bump };
}

function makeDeckGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d1926';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#1d3b54';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle cyan circuit lines
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 180, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 256, 96, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createAtlantisMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): AtlantisMaterials {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const brassTex = makeBrushedMetalTexture('#a87e42', '#e9c786');
  brassTex.anisotropy = maxAniso;
  textures.push(brassTex);

  const tiTex = makeBrushedMetalTexture('#1c2734', '#4d657d');
  tiTex.anisotropy = maxAniso;
  textures.push(tiTex);

  const stone = makeStoneTexture();
  stone.map.anisotropy = maxAniso;
  stone.bump.anisotropy = maxAniso;
  textures.push(stone.map, stone.bump);

  const deckTex = makeDeckGridTexture();
  deckTex.anisotropy = maxAniso;
  textures.push(deckTex);

  const brushedBrass = new THREE.MeshPhysicalMaterial({
    map: brassTex,
    metalness: 0.92,
    roughness: 0.24,
    anisotropy: 0.8,
    clearcoat: 0.3,
  });

  const darkTitanium = new THREE.MeshPhysicalMaterial({
    map: tiTex,
    metalness: 0.85,
    roughness: 0.34,
    anisotropy: 0.65,
  });

  const atlanteanStone = new THREE.MeshStandardMaterial({
    map: stone.map,
    bumpMap: stone.bump,
    bumpScale: 0.035,
    roughness: 0.72,
    metalness: 0.12,
  });

  const engravedFloor = new THREE.MeshStandardMaterial({
    map: deckTex,
    roughness: 0.48,
    metalness: 0.45,
  });

  const opticalGlass = new THREE.MeshPhysicalMaterial({
    color: 0xa5e8ff,
    metalness: 0.05,
    roughness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.86,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 1,
    ior: 1.49,
    thickness: 0.4,
    attenuationColor: new THREE.Color(0x0b5269),
    attenuationDistance: 4.5,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const cyanGlow = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.3,
  });

  const amberGlow = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.3,
    roughness: 0.25,
    metalness: 0.3,
  });

  const crimsonGlow = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xdc2626,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.3,
  });

  const emeraldGlow = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.3,
  });

  const waterUniforms = { uTime: { value: 0 } };
  const risingWater = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  risingWater.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float wave1 = sin(position.x * 3.8 + uTime * 2.6) * 0.022;
      float wave2 = cos(position.z * 4.4 - uTime * 2.1) * 0.018;
      transformed.y += wave1 + wave2;
      `
    );
  };

  const causticLightBeam = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.65 + 0.35 * sin(vUv.x * 18.0 + uTime * 1.4) * cos(vUv.y * 8.0 - uTime * 0.9);
        float edge = pow(abs(dot(normalize(vViewPos), normalize(vNormal))), 1.4);
        float alpha = verticalFade * shimmer * edge * 0.16;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const hologramShield = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uColor: { value: new THREE.Color(0x22d3ee) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uActive;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vViewPos), normalize(vNormal)));
        float hexWave = 0.5 + 0.5 * sin((vUv.x + vUv.y) * 32.0 - uTime * 6.0);
        float alpha = (0.18 + rim * 0.65 + hexWave * 0.14) * uActive;
        gl_FragColor = vec4(uColor * (1.0 + rim * 0.5), clamp(alpha, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const ropeMaterial = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.85,
    metalness: 0.05,
  });

  materials.push(
    brushedBrass,
    darkTitanium,
    atlanteanStone,
    engravedFloor,
    opticalGlass,
    cyanGlow,
    amberGlow,
    crimsonGlow,
    emeraldGlow,
    risingWater,
    causticLightBeam,
    hologramShield,
    ropeMaterial
  );

  return {
    brushedBrass,
    darkTitanium,
    atlanteanStone,
    engravedFloor,
    opticalGlass,
    cyanGlow,
    amberGlow,
    crimsonGlow,
    emeraldGlow,
    risingWater,
    causticLightBeam,
    hologramShield,
    ropeMaterial,
    updateUniforms: (elapsed: number) => {
      waterUniforms.uTime.value = elapsed;
      causticLightBeam.uniforms.uTime.value = elapsed;
      hologramShield.uniforms.uTime.value = elapsed;
    },
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
