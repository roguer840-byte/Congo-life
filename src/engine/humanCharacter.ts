import * as THREE from 'three';
import type { CharacterCustomization } from '../shared/types';

export type CharacterActionPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'seller_wave'
  | 'drive_moto'
  | 'drive_car'
  | 'passenger_sit'
  | 'work_craft'
  | 'work_resource'
  | 'work_service'
  | 'eat'
  | 'drink'
  | 'rest'
  | 'celebrate'
  | 'wave'
  | 'open_door'
  | 'sit'
  | 'sleep'
  | 'cook'
  | 'shower'
  | 'clean'
  | 'carry_bag'
  | 'dance';

export interface CharacterRig {
  group: THREE.Group;
  shadowDisc: THREE.Mesh;
  pelvis: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  helmet: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee: THREE.Object3D;
  rightKnee: THREE.Object3D;
  leftFoot: THREE.Object3D;
  rightFoot: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow: THREE.Object3D;
  rightElbow: THREE.Object3D;
  props: {
    wrench: THREE.Object3D;
    pickaxe: THREE.Object3D;
    tray: THREE.Object3D;
    clipboard: THREE.Object3D;
    food: THREE.Object3D;
    bottle: THREE.Object3D;
    shoppingBagR: THREE.Object3D;
    shoppingBagL: THREE.Object3D;
    broom: THREE.Object3D;
    spatula: THREE.Object3D;
  };
}

const fabricCache = new Map<string, THREE.CanvasTexture>();
const geoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo(key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = geoCache.get(key);
  if (hit) return hit;
  const g = build();
  geoCache.set(key, g);
  return g;
}

function getFabricTexture(outfit: string): THREE.CanvasTexture | null {
  if (fabricCache.has(outfit)) return fabricCache.get(outfit)!;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (outfit === 'wax_pagne') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 0, 256, 256);
    const ringColors = ['#1d4ed8', '#fef08a', '#dc2626', '#15803d'];
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.strokeStyle = ringColors[((x + y) / 64) % ringColors.length];
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < 256; y += 3) ctx.fillRect(0, y, 256, 1);
  } else if (outfit === 'sapeur_designer' || outfit === 'abacost_suit') {
    ctx.fillStyle = outfit === 'sapeur_designer' ? '#b91c1c' : '#1e3a8a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let x = 0; x < 256; x += 14) {
      ctx.fillRect(x, 0, 1.5, 256);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 256, 1);
    }
  } else {
    // Natural cotton knit weave with subtle fiber variation
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, y, 256, 1.5);
    }
    for (let x = 0; x < 256; x += 4) {
      ctx.fillStyle = 'rgba(0,0,0,0.02)';
      ctx.fillRect(x, 0, 1, 256);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  fabricCache.set(outfit, tex);
  return tex;
}

function getDenimClothTexture(): THREE.CanvasTexture {
  const key = '__denim_cloth__';
  if (fabricCache.has(key)) return fabricCache.get(key)!;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(15,23,42,0.09)';
  ctx.lineWidth = 1;
  for (let i = -128; i < 256; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  fabricCache.set(key, tex);
  return tex;
}

function createPelvisGeometry(gender: CharacterCustomization['gender']): THREE.BufferGeometry {
  return cachedGeo(`pelvis:${gender}`, () => {
    const hipW = gender === 'feminine' ? 1.14 : gender === 'masculine' ? 0.98 : 1.04;
    const pts = [
      new THREE.Vector2(0.005, -0.075),
      new THREE.Vector2(0.115 * hipW, -0.055),
      new THREE.Vector2(0.148 * hipW, -0.015),
      new THREE.Vector2(0.144 * hipW, 0.035),
      new THREE.Vector2(0.128 * hipW, 0.072),
      new THREE.Vector2(0.005, 0.078),
    ];
    const geo = new THREE.LatheGeometry(pts, 22);
    geo.scale(1.0, 1.0, 0.72);
    // Subtle posterior glute fullness (-Z) so hips look anatomically human
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (z < 0 && y < 0.03) {
        pos.setZ(i, z * 1.16);
      }
    }
    geo.computeVertexNormals();
    return geo;
  });
}

function createContouredTorsoGeometry(gender: CharacterCustomization['gender']): THREE.BufferGeometry {
  return cachedGeo(`torso:${gender}`, () => {
    const wScale = gender === 'masculine' ? 1.1 : gender === 'feminine' ? 0.88 : 1.0;
    const hipScale = gender === 'feminine' ? 1.08 : 0.96;
    const chestScale = gender === 'feminine' ? 1.02 : gender === 'masculine' ? 1.15 : 1.04;

    const pts = [
      new THREE.Vector2(0.005, -0.02),
      new THREE.Vector2(0.138 * hipScale, 0.02),
      new THREE.Vector2(0.142 * hipScale, 0.08),
      new THREE.Vector2(0.12 * wScale, 0.21), // natural waist
      new THREE.Vector2(0.142 * chestScale, 0.32), // lower ribcage
      new THREE.Vector2(0.172 * chestScale, 0.42), // chest / pectorals
      new THREE.Vector2(0.194 * wScale, 0.50), // broad clavicle / shoulder span
      new THREE.Vector2(0.148 * wScale, 0.545), // trapezius slope
      new THREE.Vector2(0.072, 0.575), // neck base collar
      new THREE.Vector2(0.005, 0.585),
    ];
    const geo = new THREE.LatheGeometry(pts, 24);
    geo.scale(1.0, 1.0, 0.65);

    // Sculpt anatomical front chest / pectoral contour (+Z) and spine hollow (-Z)
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);
      if (z > 0.01 && y > 0.28 && y < 0.49) {
        const chestBand = Math.sin(((y - 0.28) / 0.21) * Math.PI);
        const pecCurve = Math.exp(-Math.pow((Math.abs(x) - 0.07) / 0.065, 2));
        const boost = gender === 'feminine' ? 0.026 : 0.016;
        z += chestBand * pecCurve * boost;
      } else if (z < -0.02 && Math.abs(x) < 0.04 && y > 0.14 && y < 0.48) {
        // Subtle spinal curve along center back
        z += 0.01;
      }
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  });
}

function createNeckGeometry(): THREE.BufferGeometry {
  return cachedGeo('neck:human', () => {
    const pts = [
      new THREE.Vector2(0.004, -0.02),
      new THREE.Vector2(0.076, -0.01), // trapezius / collarbone flare
      new THREE.Vector2(0.056, 0.035),
      new THREE.Vector2(0.051, 0.085),
      new THREE.Vector2(0.055, 0.135), // jaw blend
      new THREE.Vector2(0.004, 0.145),
    ];
    const geo = new THREE.LatheGeometry(pts, 18);
    geo.scale(0.95, 1, 1.02);
    geo.computeVertexNormals();
    return geo;
  });
}

function createAnatomicalLimbGeometry(
  key: string,
  profile: [number, number][],
  scaleX = 1,
  scaleZ = 1,
): THREE.BufferGeometry {
  return cachedGeo(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 16);
    geo.scale(scaleX, 1, scaleZ);
    geo.computeVertexNormals();
    return geo;
  });
}

function createSculptedHeadGeometry(
  faceStyle: CharacterCustomization['faceStyle'],
  gender: CharacterCustomization['gender'],
): THREE.BufferGeometry {
  return cachedGeo(`head:${faceStyle}:${gender}`, () => {
    const geo = new THREE.SphereGeometry(0.114, 30, 24);
    const pos = geo.attributes.position;

    const jawTapering = gender === 'feminine' ? 0.67 : faceStyle === 'sharp' ? 0.72 : 0.79;
    const chinForward = faceStyle === 'sharp' ? 0.016 : 0.011;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Base human skull elongation (taller cranium-to-chin, narrower temple width)
      x *= 0.89;
      y *= 1.12;
      z *= 1.01;

      // Taper jaw and chin smoothly below cheekbone line (y < -0.008)
      if (y < -0.008) {
        const t = Math.min(1, (-0.008 - y) / 0.118);
        const taper = 1 - t * (1 - jawTapering);
        x *= taper;
        y -= t * 0.016;
        if (z > 0) {
          // Taper forward face into natural chin & soften lower cheeks
          z *= 1 - t * 0.16;
          if (Math.abs(x) < 0.045) {
            z += Math.sin(t * Math.PI * 0.82) * chinForward;
          }
        } else {
          // Tuck back of lower skull smoothly toward neck
          z *= 1 - t * 0.34;
        }
      }

      // Subtle cheekbone (zygomatic) highlight around y ~ -0.012
      if (z > 0.035 && y > -0.038 && y < 0.012) {
        const cheek = Math.exp(-Math.pow((Math.abs(x) - 0.056) / 0.028, 2)) *
          Math.exp(-Math.pow((y + 0.012) / 0.022, 2));
        z += cheek * 0.009;
        x += Math.sign(x) * cheek * 0.004;
      }

      // Recessed orbital eye sockets around (±0.037, +0.018) on front face
      if (z > 0.055 && y > -0.005 && y < 0.046) {
        const dxEye = (Math.abs(x) - 0.037) / 0.021;
        const dyEye = (y - 0.018) / 0.016;
        const socket = Math.exp(-(dxEye * dxEye + dyEye * dyEye));
        z -= socket * 0.016;
      }

      // Brow ridge subtle projection above eye sockets
      if (z > 0.06 && y >= 0.033 && y < 0.056 && Math.abs(x) < 0.068) {
        const browBand = Math.exp(-Math.pow((y - 0.042) / 0.011, 2));
        z += browBand * 0.006;
      }

      // Slight temple hollow above cheekbones
      if (Math.abs(x) > 0.072 && y > 0.01 && y < 0.065 && z > -0.01 && z < 0.065) {
        x *= 0.96;
      }

      pos.setXYZ(i, x, y, z);
    }

    geo.computeVertexNormals();
    return geo;
  });
}

function createHairCapGeometry(): THREE.BufferGeometry {
  return cachedGeo('hair:cap', () => {
    const geo = new THREE.SphereGeometry(0.119, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) * 0.905;
      const y = pos.getY(i) * 1.135;
      let z = pos.getZ(i) * 1.02;
      // Cleanly shape forehead hairline curve so temples fit naturally
      if (z > 0.05 && y < 0.058) {
        const temple = Math.abs(x) > 0.048 ? 1.02 : 0.97;
        z *= temple;
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  });
}

function createSculptedAfroGeometry(): THREE.BufferGeometry {
  return cachedGeo('hair:afro', () => {
    const geo = new THREE.IcosahedronGeometry(0.156, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Trim lower front so face/eyes stay completely clear
      if (z > 0.04 && y < -0.02) {
        pos.setXYZ(i, x * 0.72, y * 0.72, z * 0.62);
        continue;
      }
      const curl =
        1 +
        Math.sin(x * 46 + y * 34) * Math.cos(z * 42) * 0.058 +
        Math.cos(y * 58 - z * 32) * 0.032;
      pos.setXYZ(i, x * curl * 0.97, y * curl * 1.02, z * curl);
    }
    geo.computeVertexNormals();
    return geo;
  });
}

function createShoeGeometry(): THREE.BufferGeometry {
  return cachedGeo('shoe:sculpted', () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.042, -0.09);
    shape.quadraticCurveTo(-0.048, 0.02, -0.041, 0.095);
    shape.quadraticCurveTo(0, 0.132, 0.041, 0.095);
    shape.quadraticCurveTo(0.048, 0.02, 0.042, -0.09);
    shape.quadraticCurveTo(0, -0.115, -0.042, -0.09);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 3,
    });
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  });
}

function createLapelGeometry(isLeft: boolean): THREE.BufferGeometry {
  return cachedGeo(`lapel:${isLeft ? 'L' : 'R'}`, () => {
    const s = isLeft ? -1 : 1;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(s * 0.028, 0.06);
    shape.lineTo(s * 0.056, 0.22);
    shape.lineTo(s * 0.026, 0.245);
    shape.lineTo(s * 0.005, 0.13);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    geo.computeVertexNormals();
    return geo;
  });
}

export function createCharacterRig(char: CharacterCustomization): CharacterRig {
  const group = new THREE.Group();

  const skinColor = new THREE.Color(char.skinTone || '#7c4b32');
  const skinSheen = skinColor.clone().offsetHSL(-0.02, 0.14, 0.12);
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.82,
    sheenColor: skinSheen,
  });

  // Subtle eyelid / lip tones anchored naturally to skin tone
  const lipColor = skinColor.clone().offsetHSL(-0.025, 0.1, -0.11);
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColor,
    roughness: 0.42,
    sheen: 0.2,
    sheenColor: skinSheen,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: char.hairColor || '#18181b',
    roughness: 0.92,
    metalness: 0.03,
  });

  const outfitStyles: Record<
    string,
    { top: string; bottom: string; lapel?: string; roughness: number }
  > = {
    basic_tee: { top: '#e2e8f0', bottom: '#334155', roughness: 0.82 },
    wax_pagne: { top: '#ffffff', bottom: '#1e3a8a', roughness: 0.72 },
    abacost_suit: { top: '#1e3a8a', bottom: '#1e293b', lapel: '#172554', roughness: 0.62 },
    sapeur_designer: { top: '#b91c1c', bottom: '#f8fafc', lapel: '#7f1d1d', roughness: 0.52 },
  };
  const os = outfitStyles[char.outfit] || outfitStyles.basic_tee;
  const fabricTex = getFabricTexture(char.outfit);
  const denimTex = getDenimClothTexture();

  const topMat = new THREE.MeshPhysicalMaterial({
    color: os.top,
    map: fabricTex || null,
    roughness: os.roughness,
    sheen: 0.45,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color('#ffffff'),
  });
  const useWaxBottom = char.outfit === 'wax_pagne' && char.gender === 'feminine';
  const bottomMat = new THREE.MeshPhysicalMaterial({
    color: useWaxBottom ? '#ffffff' : os.bottom,
    map: useWaxBottom ? fabricTex : denimTex,
    roughness: 0.78,
    sheen: 0.3,
    sheenRoughness: 0.85,
  });

  const isLoafers = char.shoes === 'leather_loafers';
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: isLoafers ? '#18181b' : '#78350f',
    roughness: isLoafers ? 0.24 : 0.72,
    clearcoat: isLoafers ? 0.82 : 0.0,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.88 });

  // Soft contact grounding disc
  const shadowDisc = new THREE.Mesh(
    cachedGeo('shadowDisc', () => new THREE.CircleGeometry(0.36, 20)),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // Anatomical Pelvis / Hip Root (y = 0.88)
  const pelvis = new THREE.Mesh(createPelvisGeometry(char.gender), bottomMat);
  pelvis.position.y = 0.88;
  pelvis.castShadow = true;
  group.add(pelvis);

  // Anatomical Sculpted Legs (Hip y = 0.86 -> Knee y = 0.45 -> Ankle y = 0.045 -> Foot y = 0.0)
  const thighGeo = createAnatomicalLimbGeometry(
    `thigh:${char.gender}`,
    [
      [0.004, -0.435],
      [0.046, -0.415], // knee dome
      [0.052, -0.37],
      [0.064, -0.24],
      [0.077, -0.10], // quadriceps / hamstring fullness
      [0.081, -0.02], // hip blend
      [0.068, 0.042], // spherical hip socket cap
      [0.004, 0.056],
    ],
    char.gender === 'feminine' ? 0.98 : 0.94,
    1.07,
  );
  const calfGeo = createAnatomicalLimbGeometry(
    'calf:human',
    [
      [0.004, -0.405],
      [0.032, -0.39], // ankle
      [0.037, -0.31],
      [0.055, -0.155], // gastrocnemius calf swell
      [0.052, -0.05],
      [0.048, 0.01], // knee cap blend
      [0.034, 0.038],
      [0.004, 0.045],
    ],
    0.92,
    1.08,
  );
  const ankleGeo = cachedGeo('ankle:human', () => new THREE.CylinderGeometry(0.034, 0.032, 0.065, 12));
  const shoeSoleGeo = createShoeGeometry();

  const hipOffsetX = char.gender === 'feminine' ? 0.095 : 0.104;
  const makeLeg = (x: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(x, 0.86, 0);

    const thigh = new THREE.Mesh(thighGeo, bottomMat);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.41, 0);
    hipPivot.add(kneePivot);

    const calf = new THREE.Mesh(calfGeo, bottomMat);
    calf.castShadow = true;
    kneePivot.add(calf);

    const ankle = new THREE.Mesh(ankleGeo, skinMat);
    ankle.position.y = -0.388;
    kneePivot.add(ankle);

    // Sculpted Ankle Pivot + Anatomical Footwear (flush at ground y = 0.0)
    const footPivot = new THREE.Group();
    footPivot.position.set(0, -0.405, 0);

    const footMeshGroup = new THREE.Group();
    footMeshGroup.position.set(0, -0.045, 0.038);

    const outsole = new THREE.Mesh(shoeSoleGeo, soleMat);
    outsole.position.set(0, 0.042, 0);
    footMeshGroup.add(outsole);

    if (isLoafers) {
      const upper = new THREE.Mesh(
        cachedGeo('shoe:upper', () => new THREE.CapsuleGeometry(0.041, 0.115, 8, 14)),
        shoeMat,
      );
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1.0, 1.0, 0.62);
      upper.position.set(0, 0.044, 0.012);
      upper.castShadow = true;
      const tongue = new THREE.Mesh(
        cachedGeo('shoe:tongue', () => new THREE.CylinderGeometry(0.036, 0.04, 0.036, 12)),
        shoeMat,
      );
      tongue.position.set(0, 0.056, -0.038);
      footMeshGroup.add(upper, tongue);
    } else {
      const bareFoot = new THREE.Mesh(
        cachedGeo('foot:bare', () => new THREE.CapsuleGeometry(0.037, 0.108, 8, 12)),
        skinMat,
      );
      bareFoot.rotation.x = Math.PI / 2;
      bareFoot.scale.set(1.0, 1.0, 0.56);
      bareFoot.position.set(0, 0.038, 0.012);
      const strap = new THREE.Mesh(
        cachedGeo('shoe:strap', () => new THREE.TorusGeometry(0.041, 0.009, 6, 14, Math.PI)),
        shoeMat,
      );
      strap.position.set(0, 0.038, 0.032);
      footMeshGroup.add(bareFoot, strap);
    }

    footPivot.add(footMeshGroup);
    kneePivot.add(footPivot);
    group.add(hipPivot);
    return { hipPivot, kneePivot, footPivot };
  };

  const leftL = makeLeg(-hipOffsetX);
  const rightL = makeLeg(hipOffsetX);

  // Articulated Anatomical Torso Group (pivoted at waist/pelvis y = 0.90)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.9, 0);
  group.add(torsoPivot);

  const torsoMesh = new THREE.Mesh(createContouredTorsoGeometry(char.gender), topMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoPivot.add(torsoMesh);

  // Tailored Belt & Collar Ring
  const belt = new THREE.Mesh(
    cachedGeo('belt:human', () => new THREE.TorusGeometry(0.128, 0.016, 10, 22)),
    new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.36 }),
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(char.gender === 'feminine' ? 0.96 : 1.05, 0.68, 1.0);
  belt.position.y = 0.028;
  torsoPivot.add(belt);

  const collarRing = new THREE.Mesh(
    cachedGeo('collar:human', () => new THREE.TorusGeometry(0.072, 0.013, 8, 18)),
    topMat,
  );
  collarRing.rotation.x = Math.PI / 2 + 0.14;
  collarRing.position.set(0, 0.562, 0.008);
  torsoPivot.add(collarRing);

  // Sculpted Tailored Suit Lapels & Silk Tie
  if (char.outfit === 'abacost_suit' || char.outfit === 'sapeur_designer') {
    const lapelMat = new THREE.MeshPhysicalMaterial({
      color: os.lapel || '#1e293b',
      roughness: 0.45,
      sheen: 0.4,
    });
    const leftLapel = new THREE.Mesh(createLapelGeometry(true), lapelMat);
    leftLapel.position.set(-0.004, 0.285, 0.104);
    leftLapel.rotation.y = 0.22;
    const rightLapel = new THREE.Mesh(createLapelGeometry(false), lapelMat);
    rightLapel.position.set(0.004, 0.285, 0.104);
    rightLapel.rotation.y = -0.22;
    torsoPivot.add(leftLapel, rightLapel);

    if (char.outfit === 'sapeur_designer') {
      const shirtPlacket = new THREE.Mesh(
        cachedGeo('shirt:v', () => new THREE.ConeGeometry(0.052, 0.2, 12)),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 }),
      );
      shirtPlacket.rotation.x = Math.PI;
      shirtPlacket.scale.set(1, 1, 0.26);
      shirtPlacket.position.set(0, 0.44, 0.102);

      const tieKnot = new THREE.Mesh(
        cachedGeo('tie:knot', () => new THREE.SphereGeometry(0.016, 10, 8)),
        new THREE.MeshPhysicalMaterial({ color: '#eab308', roughness: 0.28, sheen: 0.6 }),
      );
      tieKnot.scale.set(1.1, 0.9, 0.65);
      tieKnot.position.set(0, 0.515, 0.112);

      const tieBlade = new THREE.Mesh(
        cachedGeo('tie:blade', () => new THREE.ConeGeometry(0.02, 0.21, 8)),
        tieKnot.material,
      );
      tieBlade.rotation.x = Math.PI;
      tieBlade.scale.set(0.95, 1, 0.3);
      tieBlade.position.set(0, 0.405, 0.116);
      torsoPivot.add(shirtPlacket, tieKnot, tieBlade);
    }
  }

  // Sculpted Anatomical Arms (Shoulder -> Upper Arm -> Forearm -> Sculpted Multi-Finger Hand)
  const upperArmGeo = createAnatomicalLimbGeometry(
    `upperArm:${char.gender}`,
    [
      [0.004, -0.27],
      [0.034, -0.255], // elbow dome
      [0.039, -0.20],
      [0.048, -0.10], // bicep/tricep
      [0.055, -0.02], // deltoid fullness
      [0.046, 0.025], // spherical shoulder socket cap
      [0.004, 0.042],
    ],
    char.gender === 'masculine' ? 1.04 : 0.94,
    0.98,
  );
  const sleeveGeo = createAnatomicalLimbGeometry(
    'sleeve:short',
    [
      [0.048, -0.14],
      [0.052, -0.09],
      [0.058, -0.02],
      [0.048, 0.028],
      [0.004, 0.044],
    ],
    1.02,
    1.0,
  );
  const forearmGeo = createAnatomicalLimbGeometry(
    'forearm:human',
    [
      [0.004, -0.24],
      [0.026, -0.228], // slim wrist
      [0.031, -0.155],
      [0.040, -0.07], // forearm muscle swell
      [0.037, 0.0], // elbow blend
      [0.028, 0.026],
      [0.004, 0.034],
    ],
    0.88,
    1.04,
  );
  const palmGeo = cachedGeo('hand:palm', () => {
    const g = new THREE.SphereGeometry(0.032, 12, 10);
    g.scale(0.56, 1.15, 0.92);
    return g;
  });
  const fingerGeo = cachedGeo('hand:finger', () => new THREE.CapsuleGeometry(0.0068, 0.034, 4, 8));
  const thumbGeo = cachedGeo('hand:thumb', () => new THREE.CapsuleGeometry(0.0078, 0.024, 4, 8));

  const shoulderX = char.gender === 'masculine' ? 0.212 : char.gender === 'feminine' ? 0.172 : 0.192;
  const makeArm = (x: number, isLeft: boolean) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(x, 0.49, 0);

    const upperArmMat = char.outfit === 'basic_tee' ? skinMat : topMat;
    const upperArm = new THREE.Mesh(upperArmGeo, upperArmMat);
    upperArm.castShadow = true;
    shoulderPivot.add(upperArm);

    if (char.outfit === 'basic_tee') {
      const sleeve = new THREE.Mesh(sleeveGeo, topMat);
      sleeve.castShadow = true;
      shoulderPivot.add(sleeve);
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.255, 0);
    shoulderPivot.add(elbowPivot);

    const forearmMat =
      char.outfit === 'abacost_suit' || char.outfit === 'sapeur_designer' ? topMat : skinMat;
    const forearm = new THREE.Mesh(forearmGeo, forearmMat);
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    // Anatomical Sculpted Hand (Palm + 4 Natural Slightly-Curled Fingers + Opposable Thumb)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.245, 0);

    const palm = new THREE.Mesh(palmGeo, skinMat);
    handGroup.add(palm);

    const fingerOffsets = [
      { z: 0.018, len: 0.95, y: -0.044 },
      { z: 0.006, len: 1.05, y: -0.047 },
      { z: -0.007, len: 0.98, y: -0.045 },
      { z: -0.019, len: 0.82, y: -0.04 },
    ];
    for (const f of fingerOffsets) {
      const finger = new THREE.Mesh(fingerGeo, skinMat);
      finger.position.set(isLeft ? -0.004 : 0.004, f.y, f.z);
      finger.scale.set(1, f.len, 1);
      finger.rotation.z = isLeft ? -0.16 : 0.16; // relaxed gentle inward curl
      handGroup.add(finger);
    }

    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(isLeft ? -0.006 : 0.006, -0.018, 0.028);
    thumb.rotation.x = 0.52;
    thumb.rotation.z = isLeft ? -0.22 : 0.22;
    handGroup.add(thumb);

    elbowPivot.add(handGroup);

    // Gold Watch on Left Wrist
    if (isLeft && char.accessory === 'gold_watch') {
      const watch = new THREE.Mesh(
        cachedGeo('acc:watch', () => new THREE.CylinderGeometry(0.031, 0.031, 0.02, 14)),
        new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.18 }),
      );
      watch.scale.set(0.88, 1, 1.05);
      watch.position.y = -0.205;
      elbowPivot.add(watch);
    }

    torsoPivot.add(shoulderPivot);
    return { shoulderPivot, elbowPivot };
  };

  const leftA = makeArm(-shoulderX, true);
  const rightA = makeArm(shoulderX, false);

  // Sculpted Neck & Lifelike Human Head Group (at torso y = 0.56 -> world y = 1.46)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(createNeckGeometry(), skinMat);
  neck.castShadow = true;
  headPivot.add(neck);

  // Single Unified Vertex-Sculpted Human Skull/Face Mesh
  const headCenterY = 0.21;
  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(char.faceStyle, char.gender), skinMat);
  headMesh.position.set(0, headCenterY, 0);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Sculpted Ears angled organically against the skull
  const earGeo = cachedGeo('ear:human', () => {
    const g = new THREE.SphereGeometry(0.023, 12, 10);
    g.scale(0.38, 1.18, 0.72);
    return g;
  });
  for (const ex of [-0.098, 0.098]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(ex, headCenterY - 0.008, -0.006);
    ear.rotation.y = ex < 0 ? -0.22 : 0.22;
    headPivot.add(ear);
  }

  // Sculpted Human Nose (Bridge + Soft Tip + Subtle Nostrils)
  const noseBridge = new THREE.Mesh(
    cachedGeo('nose:bridge', () => new THREE.CapsuleGeometry(0.0095, 0.032, 6, 10)),
    skinMat,
  );
  noseBridge.position.set(0, headCenterY + 0.002, 0.104);
  noseBridge.rotation.x = -0.24;
  const noseTip = new THREE.Mesh(
    cachedGeo('nose:tip', () => new THREE.SphereGeometry(0.0145, 12, 10)),
    skinMat,
  );
  noseTip.scale.set(1.12, 0.84, 0.92);
  noseTip.position.set(0, headCenterY - 0.018, 0.112);
  headPivot.add(noseBridge, noseTip);

  for (const nx of [-0.0095, 0.0095]) {
    const nostril = new THREE.Mesh(
      cachedGeo('nose:nostril', () => new THREE.SphereGeometry(0.0072, 8, 8)),
      skinMat,
    );
    nostril.scale.set(0.9, 0.72, 0.9);
    nostril.position.set(nx, headCenterY - 0.022, 0.107);
    headPivot.add(nostril);
  }

  // Recessed Lifelike Eyes (Orbital placement + Warm Ivory Sclera + Dark Iris + Specular + Eyelids + Curved Brows)
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: 0.28 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#2b170b', roughness: 0.14 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const eyeBallGeo = cachedGeo('eye:sclera', () => new THREE.SphereGeometry(0.0145, 12, 12));
  const irisGeo = cachedGeo('eye:iris', () => new THREE.SphereGeometry(0.0085, 10, 10));
  const pupilGeo = cachedGeo('eye:pupil', () => new THREE.SphereGeometry(0.0044, 8, 8));
  const catchGeo = cachedGeo('eye:catch', () => new THREE.SphereGeometry(0.0018, 6, 6));
  const upperLidGeo = cachedGeo(
    'eye:upperLid',
    () => new THREE.SphereGeometry(0.0156, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
  );
  const lowerLidGeo = cachedGeo(
    'eye:lowerLid',
    () => new THREE.SphereGeometry(0.0153, 12, 8, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32),
  );

  for (const ex of [-0.036, 0.036]) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(ex, headCenterY + 0.016, 0.088);
    eyeSocket.rotation.y = ex < 0 ? -0.14 : 0.14;

    const sclera = new THREE.Mesh(eyeBallGeo, scleraMat);
    sclera.scale.set(1.12, 0.88, 0.85);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.0068);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.012);
    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(0.0025, 0.0025, 0.015);

    const upperLid = new THREE.Mesh(upperLidGeo, skinMat);
    upperLid.rotation.x = 0.22;
    const lowerLid = new THREE.Mesh(lowerLidGeo, skinMat);
    lowerLid.rotation.x = -0.1;

    // Curved anatomical eyebrow (TubeGeometry along arch, never a boxy rectangle)
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ex < 0 ? 0.016 : -0.016, 0.022, 0.008),
      new THREE.Vector3(0, 0.0265, 0.01),
      new THREE.Vector3(ex < 0 ? -0.018 : 0.018, 0.0205, 0.003),
    ]);
    const brow = new THREE.Mesh(
      cachedGeo(`brow:${ex < 0 ? 'L' : 'R'}`, () => new THREE.TubeGeometry(browCurve, 10, 0.0038, 6, false)),
      hairMat,
    );

    eyeSocket.add(sclera, iris, pupil, catchlight, upperLid, lowerLid, brow);
    headPivot.add(eyeSocket);
  }

  // Sculpted Upper & Lower Lips (subtle Cupid's bow + natural smile contour)
  const smileLift = char.faceStyle === 'warm' ? 0.004 : 0.001;
  const upperLipGeo = cachedGeo(`lip:upper:${char.faceStyle}`, () => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.021, smileLift, -0.004),
      new THREE.Vector3(-0.007, 0.003, 0.003),
      new THREE.Vector3(0, 0.0015, 0.004),
      new THREE.Vector3(0.007, 0.003, 0.003),
      new THREE.Vector3(0.021, smileLift, -0.004),
    ]);
    return new THREE.TubeGeometry(c, 12, 0.0048, 6, false);
  });
  const lowerLipGeo = cachedGeo(`lip:lower:${char.faceStyle}`, () => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.018, smileLift - 0.002, -0.003),
      new THREE.Vector3(0, -0.0055, 0.0045),
      new THREE.Vector3(0.018, smileLift - 0.002, -0.003),
    ]);
    return new THREE.TubeGeometry(c, 10, 0.0062, 6, false);
  });
  const upperLip = new THREE.Mesh(upperLipGeo, lipMat);
  upperLip.position.set(0, headCenterY - 0.052, 0.095);
  const lowerLip = new THREE.Mesh(lowerLipGeo, lipMat);
  lowerLip.position.set(0, headCenterY - 0.055, 0.095);
  headPivot.add(upperLip, lowerLip);

  // Tailored Sculpted Beard (conforms cleanly along jawline, no blocky mustache)
  if (char.faceStyle === 'bearded') {
    const beard = new THREE.Mesh(
      cachedGeo('beard:jaw', () => {
        const g = new THREE.SphereGeometry(0.094, 18, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
        g.scale(0.84, 1.06, 0.94);
        return g;
      }),
      hairMat,
    );
    beard.position.set(0, headCenterY - 0.036, 0.014);
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.026, -0.006, -0.006),
      new THREE.Vector3(0, 0.002, 0.004),
      new THREE.Vector3(0.026, -0.006, -0.006),
    ]);
    const stache = new THREE.Mesh(
      cachedGeo('beard:stache', () => new THREE.TubeGeometry(stacheCurve, 10, 0.0062, 6, false)),
      hairMat,
    );
    stache.position.set(0, headCenterY - 0.043, 0.097);
    headPivot.add(beard, stache);
  }

  // Realistic Hairstyles conforming closely to the sculpted human skull
  const hairCap = new THREE.Mesh(createHairCapGeometry(), hairMat);
  hairCap.position.set(0, headCenterY + 0.004, -0.004);
  hairCap.rotation.x = -0.14;

  if (char.hairStyle === 'afro') {
    const afro = new THREE.Mesh(createSculptedAfroGeometry(), hairMat);
    afro.position.set(0, headCenterY + 0.038, -0.015);
    afro.castShadow = true;
    headPivot.add(afro);
  } else if (char.hairStyle === 'braids' || char.hairStyle === 'locs') {
    headPivot.add(hairCap);
    const strandRadius = char.hairStyle === 'locs' ? 0.012 : 0.0085;
    const strandCount = char.hairStyle === 'locs' ? 11 : 14;
    for (let i = 0; i < strandCount; i++) {
      const t = i / (strandCount - 1);
      const angle = Math.PI * 0.56 + t * Math.PI * 0.88;
      const sx = Math.cos(angle) * 0.096;
      const sz = -Math.abs(Math.sin(angle)) * 0.096 - 0.008;
      const dropLen = char.hairStyle === 'locs' ? 0.23 : 0.2;
      const strandCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.92, headCenterY + 0.06, sz * 0.88),
        new THREE.Vector3(sx * 1.12, headCenterY - 0.02, sz * 1.12),
        new THREE.Vector3(sx * 1.18, headCenterY - dropLen, sz * 1.06),
      ]);
      const strand = new THREE.Mesh(
        new THREE.TubeGeometry(strandCurve, 8, strandRadius, 6, false),
        hairMat,
      );
      headPivot.add(strand);
    }
  } else if (char.hairStyle === 'bun') {
    headPivot.add(hairCap);
    const bun = new THREE.Mesh(
      cachedGeo('hair:bun', () => new THREE.SphereGeometry(0.056, 14, 12)),
      hairMat,
    );
    bun.position.set(0, headCenterY + 0.135, -0.035);
    const bunRing = new THREE.Mesh(
      cachedGeo('hair:bunRing', () => new THREE.TorusGeometry(0.044, 0.014, 8, 16)),
      hairMat,
    );
    bunRing.rotation.x = Math.PI / 2 - 0.35;
    bunRing.position.set(0, headCenterY + 0.118, -0.032);
    headPivot.add(bun, bunRing);
  } else {
    // short_fade or waves
    headPivot.add(hairCap);
  }

  // Aviator Sunglasses
  if (char.accessory === 'sunglasses') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      metalness: 0.9,
      roughness: 0.2,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#09090b',
      metalness: 0.4,
      roughness: 0.05,
      clearcoat: 1,
    });
    const lensGeo = cachedGeo('acc:lens', () => new THREE.CylinderGeometry(0.022, 0.019, 0.007, 14));
    for (const lx of [-0.036, 0.036]) {
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, headCenterY + 0.016, 0.108);
      headPivot.add(lens);
    }
    const bridge = new THREE.Mesh(
      cachedGeo('acc:bridge', () => new THREE.BoxGeometry(0.026, 0.004, 0.005)),
      frameMat,
    );
    bridge.position.set(0, headCenterY + 0.021, 0.11);
    headPivot.add(bridge);
  }

  // Optional Wewa Motorcycle Helmet (toggled visible on moto drivers)
  const helmetGroup = new THREE.Group();
  const helmetShell = new THREE.Mesh(
    cachedGeo('helmet:shell', () => new THREE.SphereGeometry(0.145, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65)),
    new THREE.MeshPhysicalMaterial({
      color: '#eab308',
      roughness: 0.18,
      metalness: 0.3,
      clearcoat: 0.95,
    }),
  );
  helmetShell.position.set(0, headCenterY + 0.015, -0.006);
  helmetShell.rotation.x = -0.18;
  helmetShell.castShadow = true;
  const helmetStripe = new THREE.Mesh(
    cachedGeo('helmet:stripe', () => new THREE.BoxGeometry(0.036, 0.09, 0.24)),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }),
  );
  helmetStripe.position.set(0, headCenterY + 0.115, -0.01);
  const helmetVisor = new THREE.Mesh(
    cachedGeo('helmet:visor', () => new THREE.CylinderGeometry(0.142, 0.142, 0.075, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72)),
    new THREE.MeshPhysicalMaterial({
      color: '#09090b',
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  helmetVisor.position.set(0, headCenterY + 0.025, 0.01);
  helmetGroup.add(helmetShell, helmetStripe, helmetVisor);
  helmetGroup.visible = false;
  headPivot.add(helmetGroup);

  // Handheld 3D Activity Props attached to Right Hand
  const propAnchor = new THREE.Group();
  propAnchor.position.set(0, -0.255, 0.035);
  rightA.elbowPivot.add(propAnchor);

  const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.24 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.32 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.82 });

  const wrench = new THREE.Group();
  const wrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.02, 0.32), steelMat);
  wrenchShaft.position.z = 0.14;
  const wrenchHead = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12, Math.PI * 1.45), steelMat);
  wrenchHead.rotation.x = Math.PI / 2;
  wrenchHead.position.z = 0.3;
  wrench.add(wrenchShaft, wrenchHead);
  wrench.visible = false;

  const pickaxe = new THREE.Group();
  const pickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.62, 8), woodMat);
  pickHandle.rotation.x = Math.PI / 2;
  pickHandle.position.z = 0.22;
  const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.045), darkMetalMat);
  pickHead.position.z = 0.48;
  pickaxe.add(pickHandle, pickHead);
  pickaxe.visible = false;

  const tray = new THREE.Group();
  const trayPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.16, 0.025, 16),
    new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.45, roughness: 0.35 }),
  );
  trayPlate.position.set(0, 0.02, 0.14);
  const trayDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    steelMat,
  );
  trayDome.position.set(0, 0.035, 0.14);
  tray.add(trayPlate, trayDome);
  tray.visible = false;

  const clipboard = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.26), woodMat);
  board.position.set(0, 0.01, 0.12);
  const paper = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.018, 0.21),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }),
  );
  paper.position.set(0, 0.015, 0.12);
  clipboard.add(board, paper);
  clipboard.visible = false;

  const food = new THREE.Group();
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.07, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.55 }),
  );
  bowl.position.set(0, 0.03, 0.08);
  const meal = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.7 }),
  );
  meal.scale.set(1, 0.55, 1);
  meal.position.set(0, 0.07, 0.08);
  food.add(bowl, meal);
  food.visible = false;

  const bottle = new THREE.Group();
  const bottleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.04, 0.18, 10),
    new THREE.MeshPhysicalMaterial({ color: '#f59e0b', roughness: 0.18, clearcoat: 0.9 }),
  );
  bottleBody.position.set(0, 0.05, 0.04);
  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.02, 0.04, 8),
    new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.4 }),
  );
  bottleCap.position.set(0, 0.15, 0.04);
  bottle.add(bottleBody, bottleCap);
  bottle.visible = false;

  const leftPropAnchor = new THREE.Group();
  leftPropAnchor.position.set(0, -0.255, 0.035);
  leftA.elbowPivot.add(leftPropAnchor);

  const makeShoppingBag = (bagHex: string) => {
    const bag = new THREE.Group();
    const sack = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.11),
      new THREE.MeshStandardMaterial({ color: bagHex, roughness: 0.65 }),
    );
    sack.position.set(0, -0.14, 0.02);
    sack.castShadow = true;
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI),
      darkMetalMat,
    );
    handle.position.set(0, -0.02, 0.02);
    bag.add(sack, handle);
    bag.visible = false;
    return bag;
  };
  const shoppingBagR = makeShoppingBag('#eab308');
  const shoppingBagL = makeShoppingBag('#dc2626');
  leftPropAnchor.add(shoppingBagL);

  const broom = new THREE.Group();
  const broomStick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.05, 8), woodMat);
  broomStick.rotation.x = Math.PI / 2;
  broomStick.position.z = 0.25;
  const broomHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.06, 0.1),
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.9 }),
  );
  broomHead.position.z = 0.78;
  broom.add(broomStick, broomHead);
  broom.visible = false;

  const spatula = new THREE.Group();
  const spatHandle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.28), darkMetalMat);
  spatHandle.position.z = 0.14;
  const spatBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.01, 0.11), steelMat);
  spatBlade.position.z = 0.31;
  spatula.add(spatHandle, spatBlade);
  spatula.visible = false;

  propAnchor.add(wrench, pickaxe, tray, clipboard, food, bottle, shoppingBagR, broom, spatula);

  return {
    group,
    shadowDisc,
    pelvis,
    torso: torsoPivot,
    head: headPivot,
    helmet: helmetGroup,
    leftLeg: leftL.hipPivot,
    rightLeg: rightL.hipPivot,
    leftKnee: leftL.kneePivot,
    rightKnee: rightL.kneePivot,
    leftFoot: leftL.footPivot,
    rightFoot: rightL.footPivot,
    leftArm: leftA.shoulderPivot,
    rightArm: rightA.shoulderPivot,
    leftElbow: leftA.elbowPivot,
    rightElbow: rightA.elbowPivot,
    props: {
      wrench,
      pickaxe,
      tray,
      clipboard,
      food,
      bottle,
      shoppingBagR,
      shoppingBagL,
      broom,
      spatula,
    },
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  moveIntensity: boolean | number,
  elapsed: number,
  delta: number,
  pose?: CharacterActionPose,
  steerInput = 0,
  carryingBags = false,
): void {
  const speedNorm = typeof moveIntensity === 'number' ? moveIntensity : moveIntensity ? 1.0 : 0;
  const resolvedPose: CharacterActionPose =
    pose ||
    (speedNorm < -0.5
      ? 'seller_wave'
      : speedNorm > 1.25
        ? 'run'
        : speedNorm > 0.08
          ? 'walk'
          : carryingBags
            ? 'carry_bag'
            : 'idle');

  rig.props.wrench.visible = resolvedPose === 'work_craft';
  rig.props.pickaxe.visible = resolvedPose === 'work_resource';
  rig.props.tray.visible = false;
  rig.props.clipboard.visible = resolvedPose === 'work_service';
  rig.props.food.visible = resolvedPose === 'eat';
  rig.props.bottle.visible = resolvedPose === 'drink';
  const showBags =
    resolvedPose === 'carry_bag' ||
    (carryingBags && (resolvedPose === 'walk' || resolvedPose === 'run' || resolvedPose === 'idle'));
  rig.props.shoppingBagR.visible = showBags;
  rig.props.shoppingBagL.visible = showBags;
  rig.props.broom.visible = resolvedPose === 'clean';
  rig.props.spatula.visible = resolvedPose === 'cook';

  const isSeated =
    resolvedPose === 'drive_moto' ||
    resolvedPose === 'drive_car' ||
    resolvedPose === 'passenger_sit' ||
    resolvedPose === 'sit';
  rig.shadowDisc.visible = !isSeated && resolvedPose !== 'rest' && resolvedPose !== 'sleep';

  // Reset pelvis/head defaults smoothly unless overridden by pose
  rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, 0, 12, delta);
  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, 0.88, 12, delta);
  rig.pelvis.rotation.y = THREE.MathUtils.damp(rig.pelvis.rotation.y, 0, 10, delta);
  rig.pelvis.rotation.z = THREE.MathUtils.damp(rig.pelvis.rotation.z, 0, 10, delta);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0, 10, delta);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, 0, 10, delta);
  rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, 0, 12, delta);
  rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, 0, 12, delta);

  if (resolvedPose === 'drive_moto') {
    const vib = Math.sin(elapsed * 22) * 0.004;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.8, 14, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.8, 14, delta);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, -0.26, 14, delta);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0.26, 14, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 1.22, 14, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 1.22, 14, delta);
    rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, -0.35, 14, delta);
    rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, -0.35, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.14 - steerInput * 0.14, 14, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.14 + steerInput * 0.14, 14, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.16, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.16, 14, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.32, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.32, 14, delta);

    rig.torso.position.y = 0.9 + vib;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.36, 12, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 12, delta);
    rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, -steerInput * 0.12, 10, delta);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, steerInput * 0.28, 10, delta);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.22, 10, delta);
    return;
  }

  if (resolvedPose === 'drive_car') {
    const vib = Math.sin(elapsed * 18) * 0.002;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.35, 14, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.35, 14, delta);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, -0.06, 14, delta);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0.06, 14, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 1.3, 14, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 1.3, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.96 + steerInput * 0.22, 14, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.96 - steerInput * 0.22, 14, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.14, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.14, 14, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.52, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.52, 14, delta);

    rig.torso.position.y = 0.9 + vib;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.08, 12, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 12, delta);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, steerInput * 0.3, 10, delta);
    return;
  }

  if (resolvedPose === 'passenger_sit') {
    const vib = Math.sin(elapsed * 16) * 0.002;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.38, 14, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.38, 14, delta);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, -0.06, 14, delta);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0.06, 14, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 1.32, 14, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 1.32, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.45, 12, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.45, 12, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.14, 12, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.14, 12, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.85, 12, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.85, 12, delta);

    rig.torso.position.y = 0.9 + vib;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.1, 12, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.08, 10, delta);
    rig.head.rotation.y = Math.sin(elapsed * 0.75) * 0.42;
    return;
  }

  rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 12, delta);
  rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 12, delta);

  if (resolvedPose === 'work_craft') {
    const ratchet = Math.sin(elapsed * 8.5);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.22, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.22, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.34, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.22, 10, delta);

    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.05 + ratchet * 0.28, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.15, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.65 + ratchet * 0.35, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.78, 10, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.18, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.45, 10, delta);

    rig.torso.position.y = 0.86 + Math.abs(ratchet) * 0.015;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.3, 10, delta);
    rig.torso.rotation.y = Math.sin(elapsed * 2.2) * 0.12;
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.2, 10, delta);
    rig.head.rotation.y = Math.sin(elapsed * 2.5) * 0.1;
  } else if (resolvedPose === 'work_resource') {
    const swing = Math.sin(elapsed * 5.2);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.26, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.26, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.24, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.16, 10, delta);

    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.45 + swing * 0.88, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.1, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.45 + swing * 0.25, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.15 + swing * 0.65, 14, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.14, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.55, 14, delta);

    rig.torso.position.y = 0.88 + Math.max(0, -swing) * 0.03;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.22 + swing * 0.24, 12, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.14, 10, delta);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.15, 10, delta);
  } else if (resolvedPose === 'work_service') {
    const gesture = Math.sin(elapsed * 4.2);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.05, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.05, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.06, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.06, 10, delta);

    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.72 + gesture * 0.18, 12, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.14, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.82, 12, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.58 - gesture * 0.24, 12, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.18, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.68 + gesture * 0.2, 12, delta);

    rig.torso.position.y = 0.9 + Math.abs(gesture) * 0.012;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.06, 10, delta);
    rig.torso.rotation.y = Math.sin(elapsed * 1.7) * 0.22;
    rig.head.rotation.y = Math.sin(elapsed * 2.1) * 0.24;
  } else if (resolvedPose === 'eat' || resolvedPose === 'drink') {
    const sip = (Math.sin(elapsed * 4.2) + 1) * 0.5;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.05, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.05, 10, delta);

    rig.rightArm.rotation.x = THREE.MathUtils.damp(
      rig.rightArm.rotation.x,
      resolvedPose === 'drink' ? -1.1 - sip * 0.55 : -0.75 - sip * 0.55,
      12,
      delta,
    );
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.18, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.95 - sip * 0.45, 12, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.15, 10, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.08, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.24, 10, delta);

    rig.torso.position.y = 0.9 + sip * 0.01;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, resolvedPose === 'drink' ? -0.08 * sip : 0.04, 10, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, delta);
    rig.head.rotation.x = THREE.MathUtils.damp(
      rig.head.rotation.x,
      resolvedPose === 'drink' ? -0.28 * sip : 0.12 * sip,
      10,
      delta,
    );
  } else if (resolvedPose === 'rest') {
    const breath = Math.sin(elapsed * 1.5);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.18, 8, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.12, 8, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.32, 8, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.16, 8, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.25 + breath * 0.05, 8, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.25 - breath * 0.05, 8, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.35, 8, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.35, 8, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.65, 8, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.65, 8, delta);

    rig.torso.position.y = 0.9 + breath * 0.015;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.18, 8, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 8, delta);
    rig.head.rotation.y = Math.sin(elapsed * 0.8) * 0.14;
  } else if (resolvedPose === 'celebrate') {
    const cheer = Math.abs(Math.sin(elapsed * 5.8));
    const wave = Math.sin(elapsed * 8.5);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -cheer * 0.25, 14, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -cheer * 0.25, 14, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, cheer * 0.48, 14, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, cheer * 0.48, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -2.55 + wave * 0.22, 14, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -2.55 - wave * 0.22, 14, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.38, 12, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.38, 12, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.25, 12, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.25, 12, delta);

    rig.torso.position.y = 0.9 + cheer * 0.14;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.06, 10, delta);
    rig.torso.rotation.y = Math.sin(elapsed * 3.0) * 0.18;
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.15, 10, delta);
  } else if (resolvedPose === 'wave') {
    const wave = Math.sin(elapsed * 7.5);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.04, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.04, 10, delta);

    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -2.35, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.45 + wave * 0.35, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.35 + wave * 0.22, 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 10, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.08, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.18, 10, delta);

    rig.torso.position.y = 0.9 + Math.abs(wave) * 0.014;
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.12, 10, delta);
    rig.head.rotation.y = Math.sin(elapsed * 2.5) * 0.18;
  } else if (resolvedPose === 'seller_wave') {
    const wave = Math.sin(elapsed * 4.8);
    const breath = Math.sin(elapsed * 2.1);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.04, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.04, 10, delta);

    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.35 + wave * 0.25, 10, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.35 - wave * 0.18, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.75 + wave * 0.28, 10, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.32 + breath * 0.08, 8, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.1, 8, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.45, 8, delta);

    rig.torso.position.y = 0.9 + Math.abs(wave) * 0.014;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.05, 8, delta);
    rig.torso.rotation.y = Math.sin(elapsed * 1.4) * 0.16;
    rig.head.rotation.y = Math.sin(elapsed * 1.9) * 0.22;
  } else if (resolvedPose === 'sleep') {
    const breath = Math.sin(elapsed * 1.4);
    rig.group.rotation.order = 'YXZ';
    rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, -Math.PI / 2, 16, delta);
    rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, 0.88, 12, delta);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.06, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.04, 10, delta);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, -0.05, 10, delta);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0.05, 10, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.09, 10, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.14, 10, delta);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.14 + breath * 0.02, 10, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.22 - breath * 0.02, 10, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.14, 10, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.12, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.25, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.58, 10, delta);
    rig.torso.position.y = 0.9 + breath * 0.014;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.04, 10, delta);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.14, 10, delta);
    rig.head.rotation.y = Math.sin(elapsed * 0.45) * 0.08;
  } else if (resolvedPose === 'sit') {
    const breath = Math.sin(elapsed * 1.8);
    rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, 0.52, 12, delta);
    rig.torso.position.y = THREE.MathUtils.damp(rig.torso.position.y, 0.56 + breath * 0.008, 12, delta);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.42, 12, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.42, 12, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 1.38, 12, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 1.38, 12, delta);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.45, 10, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.45, 10, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.16, 10, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.16, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.78, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.78, 10, delta);
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.06, 10, delta);
    rig.head.rotation.y = Math.sin(elapsed * 0.9) * 0.18;
  } else if (resolvedPose === 'open_door') {
    const reach = Math.sin(elapsed * 5.0) * 0.12;
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.28 + reach, 16, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.18, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.45, 14, delta);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0.12, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.22, 10, delta);
    rig.torso.position.y = 0.9;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.1, 12, delta);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, -0.15, 12, delta);
  } else if (resolvedPose === 'cook') {
    const stir = Math.sin(elapsed * 6.2);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.92 + stir * 0.2, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.2 + stir * 0.14, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.78 + stir * 0.15, 14, delta);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.65, 10, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.62, 10, delta);
    rig.torso.position.y = 0.9;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.08, 10, delta);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.18, 10, delta);
  } else if (resolvedPose === 'shower') {
    const scrub = Math.sin(elapsed * 7.5);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.75 + scrub * 0.25, 14, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.75 - scrub * 0.25, 14, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.35, 12, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.35, 12, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -1.05, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -1.05, 14, delta);
    rig.torso.position.y = 0.9 + Math.abs(scrub) * 0.015;
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.15 + Math.sin(elapsed * 2.5) * 0.08, 10, delta);
  } else if (resolvedPose === 'clean') {
    const sweep = Math.sin(elapsed * 5.8);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.18, 10, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.18, 10, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.75 + sweep * 0.32, 14, delta);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.68 - sweep * 0.24, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.45, 12, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.52, 12, delta);
    rig.torso.position.y = 0.88;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.18, 10, delta);
    rig.torso.rotation.y = sweep * 0.26;
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0.22, 10, delta);
  } else if (resolvedPose === 'dance') {
    const groove = Math.sin(elapsed * 6.8);
    const step = Math.cos(elapsed * 6.8);
    const bounce = Math.abs(groove) * 0.07;
    rig.pelvis.position.y = 0.86 + bounce;
    rig.pelvis.rotation.y = groove * 0.24;
    rig.pelvis.rotation.z = step * 0.1;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, groove * 0.28, 14, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -groove * 0.28, 14, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, Math.max(0.08, step * 0.45), 14, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, Math.max(0.08, -step * 0.45), 14, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.25 + step * 0.45, 14, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.25 - step * 0.45, 14, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.32 + groove * 0.18, 14, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.32 + groove * 0.18, 14, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.82, 14, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.82, 14, delta);

    rig.torso.position.y = 0.9 + bounce;
    rig.torso.rotation.y = -groove * 0.22;
    rig.torso.rotation.z = step * 0.08;
    rig.head.rotation.y = groove * 0.16;
  } else if (resolvedPose === 'walk' || resolvedPose === 'run' || resolvedPose === 'carry_bag') {
    const isMovingCarry = resolvedPose === 'carry_bag' && speedNorm > 0.08;
    const isRun = resolvedPose === 'run';
    if (resolvedPose === 'carry_bag' && !isMovingCarry) {
      const breath = Math.sin(elapsed * 2.0);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.02, 8, delta);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.02, 8, delta);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.05, 8, delta);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.05, 8, delta);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0.05, 10, delta);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0.05, 10, delta);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.18, 10, delta);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.18, 10, delta);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.35, 10, delta);
      rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.35, 10, delta);
      rig.torso.position.y = 0.9 + breath * 0.008;
    } else {
      const freq = isRun ? 14.2 : 9.8 * Math.max(0.75, speedNorm);
      const amp = isRun ? 0.78 : 0.52 * Math.min(1.15, Math.max(0.6, speedNorm));
      const phase = elapsed * freq;
      const stride = Math.sin(phase) * amp;
      const kneeAmp = isRun ? 0.94 : 0.62;
      const leftKneeBend = Math.max(0, -Math.sin(phase - 0.45)) * kneeAmp;
      const rightKneeBend = Math.max(0, Math.sin(phase - 0.45)) * kneeAmp;

      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, stride, 15, delta);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -stride, 15, delta);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, leftKneeBend, 15, delta);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rightKneeBend, 15, delta);
      rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, -stride * 0.35 + leftKneeBend * 0.25, 14, delta);
      rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, stride * 0.35 + rightKneeBend * 0.25, 14, delta);

      const armGain = showBags ? 0.18 : isRun ? 0.85 : 0.68;
      const leftSwing = -stride * armGain;
      const rightSwing = stride * armGain;
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, leftSwing, 15, delta);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rightSwing, 15, delta);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, showBags ? 0.18 : 0.08, 10, delta);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, showBags ? -0.18 : -0.08, 10, delta);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(
        rig.leftElbow.rotation.x,
        showBags ? -0.32 : isRun ? -0.95 - Math.max(0, -leftSwing) * 0.35 : -0.32 - Math.max(0, -leftSwing) * 0.28,
        14,
        delta,
      );
      rig.rightElbow.rotation.x = THREE.MathUtils.damp(
        rig.rightElbow.rotation.x,
        showBags ? -0.32 : isRun ? -0.95 - Math.max(0, -rightSwing) * 0.35 : -0.32 - Math.max(0, -rightSwing) * 0.28,
        14,
        delta,
      );

      // Natural hip counter-twist & shoulder sway + vertical bounce
      const bounce = Math.abs(Math.sin(phase)) * (isRun ? 0.048 : 0.028);
      rig.pelvis.position.y = 0.88 + bounce;
      rig.pelvis.rotation.y = Math.sin(phase) * (isRun ? -0.08 : -0.05);
      rig.pelvis.rotation.z = Math.cos(phase) * (isRun ? 0.035 : 0.022);
      rig.torso.position.y = 0.9 + bounce;
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, isRun ? 0.14 : 0.04, 10, delta);
      rig.torso.rotation.y = Math.sin(phase) * (isRun ? 0.11 : 0.075);
      rig.torso.rotation.z = Math.cos(phase) * -0.02;
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, -rig.torso.rotation.y * 0.45, 10, delta);
    }
  } else {
    // Organic relaxed idle weight shift, breathing & natural slight elbow bend
    const breath = Math.sin(elapsed * 2.0);
    const sway = Math.sin(elapsed * 0.95);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.03, 8, delta);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.03, 8, delta);
    rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.05, 8, delta);
    rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.07, 8, delta);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.04 + breath * 0.025, 8, delta);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0.02 - breath * 0.025, 8, delta);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.08, 8, delta);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.08, 8, delta);
    rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.22 - breath * 0.02, 10, delta);
    rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.22 + breath * 0.02, 10, delta);

    rig.pelvis.rotation.z = sway * 0.018;
    rig.torso.position.y = 0.9 + breath * 0.008;
    rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, breath * 0.014, 8, delta);
    rig.torso.rotation.y = sway * 0.025;
    rig.head.rotation.y = Math.sin(elapsed * 0.65) * 0.09;
    rig.head.rotation.x = Math.sin(elapsed * 0.9) * 0.025;
  }
}
