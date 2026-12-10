import * as THREE from 'three';
import type { CustomGardenItem, CustomOpening, PlacedFurnitureItem } from '../shared/types';
import { getPaverPathTexture } from './houseTextures';

function setTag(obj: THREE.Object3D, tag: Record<string, unknown>) {
  Object.assign(obj.userData, tag);
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      Object.assign(child.userData, tag);
      child.castShadow = child.castShadow !== false;
      child.receiveShadow = true;
    }
  });
}

function getMat(
  color: string,
  opts: { roughness?: number; metalness?: number; clearcoat?: number; emissive?: string; emissiveIntensity?: number; transparent?: boolean; opacity?: number } = {},
) {
  if (opts.clearcoat || opts.transparent) {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: opts.roughness ?? 0.35,
      metalness: opts.metalness ?? 0.05,
      clearcoat: opts.clearcoat ?? 0,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

function makeCarpetTexture(colorHex: string, style: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = style === 'emerald_royal' ? '#fbbf24' : '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 172);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  for (let x = 28; x < 228; x += 34) {
    for (let y = 28; y < 164; y += 34) {
      ctx.beginPath();
      ctx.moveTo(x + 12, y);
      ctx.lineTo(x + 24, y + 12);
      ctx.lineTo(x + 12, y + 24);
      ctx.lineTo(x, y + 12);
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFurnitureMesh(
  item: PlacedFurnitureItem,
  selected = false,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(item.x, item.y || 0, item.z);
  g.rotation.y = item.rotY || 0;

  const col = item.color || '#78350f';
  const style = item.style || 'standard';
  const isOn = item.isOn !== false;

  const darkWood = getMat('#451a03', { roughness: 0.55 });
  const warmWood = getMat('#78350f', { roughness: 0.52 });
  const chrome = getMat('#e2e8f0', { roughness: 0.16, metalness: 0.88 });
  const brass = getMat('#d97706', { roughness: 0.25, metalness: 0.78 });
  const ceramic = getMat('#ffffff', { roughness: 0.14, clearcoat: 0.85 });
  const accentMat = getMat(col, { roughness: 0.65 });

  switch (item.itemId) {
    case 'furn_bed': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.28, 2.15), warmWood);
      base.position.y = 0.22;
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.05, 0.14), warmWood);
      head.position.set(0, 0.6, -1.04);
      const headPad = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.68, 0.08), accentMat);
      headPad.position.set(0, 0.64, -0.95);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.24, 1.98), getMat('#f8fafc', { roughness: 0.85 }));
      mattress.position.set(0, 0.46, 0.02);
      const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 1.38), accentMat);
      duvet.position.set(0, 0.52, 0.34);
      for (const px of [-0.42, 0.42]) {
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.36), getMat('#ffffff', { roughness: 0.9 }));
        pillow.position.set(px, 0.62, -0.66);
        g.add(pillow);
      }
      if (style === 'canopy_royal') {
        for (const cx of [-0.84, 0.84]) {
          for (const cz of [-1.02, 1.02]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.95, 8), darkWood);
            post.position.set(cx, 1.0, cz);
            g.add(post);
          }
        }
        const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 2.16), getMat('#fef3c7', { roughness: 0.9 }));
        canopyTop.position.set(0, 1.98, 0);
        g.add(canopyTop);
      }
      g.add(base, head, headPad, mattress, duvet);
      break;
    }
    case 'furn_sofa': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.92), darkWood);
      frame.position.y = 0.22;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.2, 0.78), accentMat);
      seat.position.set(0, 0.42, 0.05);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.58, 0.2), accentMat);
      back.position.set(0, 0.66, -0.36);
      for (const ax of [-1.01, 1.01]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.92), accentMat);
        arm.position.set(ax, 0.52, 0);
        g.add(arm);
      }
      for (const lx of [-0.95, 0.95]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.14, 8), darkWood);
          leg.position.set(lx, 0.07, lz);
          g.add(leg);
        }
      }
      if (style === 'sectional_luxe') {
        const chaise = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.38, 1.48), accentMat);
        chaise.position.set(0.68, 0.3, 0.45);
        g.add(chaise);
      }
      for (const px of [-0.65, 0.65]) {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), getMat('#fbbf24', { roughness: 0.85 }));
        cushion.position.set(px, 0.64, -0.18);
        cushion.rotation.x = -0.2;
        g.add(cushion);
      }
      g.add(frame, seat, back);
      break;
    }
    case 'furn_chair': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.54), accentMat);
      seat.position.y = 0.44;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.09), accentMat);
      back.position.set(0, 0.72, -0.23);
      for (const lx of [-0.22, 0.22]) {
        for (const lz of [-0.21, 0.21]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.42, 8), darkWood);
          leg.position.set(lx, 0.21, lz);
          g.add(leg);
        }
      }
      if (style === 'armchair') {
        for (const ax of [-0.28, 0.28]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.52), accentMat);
          arm.position.set(ax, 0.56, 0);
          g.add(arm);
        }
      }
      g.add(seat, back);
      break;
    }
    case 'furn_table': {
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.07, 0.92),
        style === 'coffee_marble' ? getMat('#f8fafc', { roughness: 0.15, clearcoat: 0.7 }) : accentMat,
      );
      top.position.y = style === 'coffee_marble' ? 0.46 : 0.76;
      const legH = top.position.y - 0.04;
      for (const lx of [-0.58, 0.58]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, legH, 8), darkWood);
          leg.position.set(lx, legH / 2, lz);
          g.add(leg);
        }
      }
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 10), brass);
      vase.position.set(0, top.position.y + 0.14, 0);
      g.add(top, vase);
      break;
    }
    case 'furn_dining': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 1.08), accentMat);
      top.position.y = 0.78;
      for (const lx of [-0.74, 0.74]) {
        for (const lz of [-0.42, 0.42]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), darkWood);
          leg.position.set(lx, 0.38, lz);
          g.add(leg);
        }
      }
      const chairOffsets: [number, number, number][] = [
        [-0.45, -0.82, 0],
        [0.45, -0.82, 0],
        [-0.45, 0.82, Math.PI],
        [0.45, 0.82, Math.PI],
      ];
      for (const [cx, cz, ry] of chairOffsets) {
        const ch = new THREE.Group();
        ch.position.set(cx, 0, cz);
        ch.rotation.y = ry;
        const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), getMat('#e2e8f0'));
        cSeat.position.y = 0.45;
        const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.06), darkWood);
        cBack.position.set(0, 0.7, -0.19);
        ch.add(cSeat, cBack);
        g.add(ch);
      }
      g.add(top);
      break;
    }
    case 'furn_tv': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.5, 0.48), warmWood);
      stand.position.y = 0.26;
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.9, 0.06), getMat('#09090b', { roughness: 0.25, metalness: 0.5 }));
      bezel.position.set(0, 1.05, 0);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.46, 0.81),
        getMat(isOn ? '#38bdf8' : '#0f172a', {
          roughness: 0.1,
          emissive: isOn ? '#0284c7' : '#000000',
          emissiveIntensity: isOn ? 0.85 : 0,
        }),
      );
      screen.position.set(0, 1.05, 0.035);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), chrome);
      neck.position.set(0, 0.58, 0);
      g.add(stand, bezel, screen, neck);
      break;
    }
    case 'furn_wardrobe': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.08, 0.62), accentMat);
      body.position.y = 1.04;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.96, 0.635), darkWood);
      seam.position.y = 1.04;
      for (const hx of [-0.08, 0.08]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.04), brass);
        handle.position.set(hx, 1.06, 0.33);
        g.add(handle);
      }
      const mirror = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 1.45, 0.02),
        getMat('#e0f2fe', { metalness: 0.75, roughness: 0.08 }),
      );
      mirror.position.set(-0.36, 1.12, 0.315);
      g.add(body, seam, mirror);
      break;
    }
    case 'furn_fridge': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.88, 0.76), accentMat);
      body.position.y = 0.94;
      const splitLine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.025, 0.78), getMat('#334155'));
      splitLine.position.y = 1.32;
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.05), chrome);
      h1.position.set(-0.26, 1.56, 0.41);
      const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.05), chrome);
      h2.position.set(-0.26, 0.92, 0.41);
      const disp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.03), getMat('#0f172a'));
      disp.position.set(0.18, 1.08, 0.38);
      g.add(body, splitLine, h1, h2, disp);
      break;
    }
    case 'furn_stove': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.74), accentMat);
      body.position.y = 0.44;
      const ovenGlass = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.03), getMat('#0f172a', { roughness: 0.15 }));
      ovenGlass.position.set(0, 0.38, 0.37);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.74), getMat('#1e293b', { roughness: 0.25 }));
      top.position.y = 0.9;
      for (const bx of [-0.22, 0.22]) {
        for (const bz of [-0.16, 0.16]) {
          const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.03, 14), getMat('#09090b'));
          burner.position.set(bx, 0.93, bz);
          g.add(burner);
        }
      }
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.42, 4), chrome);
      hood.rotation.y = Math.PI / 4;
      hood.position.set(0, 2.05, 0);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.24), chrome);
      chimney.position.set(0, 2.55, -0.1);
      g.add(body, ovenGlass, top, hood, chimney);
      break;
    }
    case 'furn_cabinet': {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.86, 0.68), accentMat);
      lower.position.y = 0.43;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.07, 0.74), getMat('#f8fafc', { roughness: 0.18, clearcoat: 0.7 }));
      counter.position.y = 0.89;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.72, 0.4), accentMat);
      upper.position.set(0, 1.98, -0.14);
      const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.42), chrome);
      sinkBasin.position.set(-0.35, 0.93, 0.02);
      const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), chrome);
      faucet.position.set(-0.35, 1.05, -0.2);
      g.add(lower, counter, upper, sinkBasin, faucet);
      break;
    }
    case 'furn_toilet': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.36, 12), ceramic);
      base.position.y = 0.18;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.12, 14), ceramic);
      bowl.position.set(0, 0.38, 0.05);
      const seat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 16), ceramic);
      seat.rotation.x = Math.PI / 2;
      seat.position.set(0, 0.45, 0.05);
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.2), ceramic);
      tank.position.set(0, 0.6, -0.2);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.04), chrome);
      lever.position.set(0.16, 0.76, -0.09);
      g.add(base, bowl, seat, tank, lever);
      break;
    }
    case 'furn_shower': {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.06), ceramic);
      tray.position.y = 0.04;
      const glassMat = getMat(col === '#bae6fd' ? '#bae6fd' : col, {
        roughness: 0.08,
        transparent: true,
        opacity: 0.44,
      });
      const glass1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.95, 1.04), glassMat);
      glass1.position.set(-0.51, 1.02, 0);
      const glass2 = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.95, 0.04), glassMat);
      glass2.position.set(0, 1.02, -0.51);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 8), chrome);
      pole.position.set(0.38, 0.98, -0.38);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.04, 14), chrome);
      head.position.set(0.2, 1.92, -0.2);
      g.add(tray, glass1, glass2, pole, head);
      break;
    }
    case 'furn_sink': {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.78, 0.52), accentMat);
      cab.position.y = 0.39;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.56), ceramic);
      top.position.y = 0.8;
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.14, 14), ceramic);
      basin.position.set(0, 0.86, 0.04);
      const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), chrome);
      faucet.position.set(0, 0.94, -0.18);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.6, 0.03), getMat('#e0f2fe', { metalness: 0.75, roughness: 0.08 }));
      mirror.position.set(0, 1.45, -0.24);
      g.add(cab, top, basin, faucet, mirror);
      break;
    }
    case 'furn_lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 14), darkWood);
      base.position.y = 0.03;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 10), brass);
      stem.position.y = 0.78;
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 0.34, 14),
        getMat(col, {
          roughness: 0.4,
          emissive: isOn ? '#fbbf24' : '#000000',
          emissiveIntensity: isOn ? 0.9 : 0,
        }),
      );
      shade.position.y = 1.62;
      g.add(base, stem, shade);
      break;
    }
    case 'furn_curtain': {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.95, 8), brass);
      rod.rotation.z = Math.PI / 2;
      rod.position.y = 2.35;
      const sheer = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 2.05, 0.04),
        getMat('#f8fafc', { roughness: 0.9, transparent: true, opacity: 0.65 }),
      );
      sheer.position.y = 1.3;
      for (const sx of [-0.72, 0.72]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.15, 0.09), accentMat);
        panel.position.set(sx, 1.28, 0.03);
        g.add(panel);
      }
      g.add(rod, sheer);
      break;
    }
    case 'furn_carpet': {
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.025, 1.9),
        new THREE.MeshStandardMaterial({ map: makeCarpetTexture(col, style), roughness: 0.94 }),
      );
      rug.position.y = 0.014;
      g.add(rug);
      break;
    }
    case 'furn_bookshelf': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.92, 0.42), accentMat);
      frame.position.y = 0.96;
      g.add(frame);
      const bookCols = ['#dc2626', '#2563eb', '#16a34a', '#eab308', '#9333ea'];
      for (let shelf = 0; shelf < 4; shelf++) {
        const y = 0.36 + shelf * 0.42;
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 0.44), darkWood);
        ledge.position.set(0, y - 0.14, 0.02);
        g.add(ledge);
        for (let b = 0; b < 6; b++) {
          const bk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.28), getMat(bookCols[(b + shelf) % bookCols.length]));
          bk.position.set(-0.48 + b * 0.18, y, 0.07);
          g.add(bk);
        }
      }
      break;
    }
    case 'furn_solar': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.7), getMat('#334155', { metalness: 0.7 }));
      stand.position.y = 0.18;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.95), getMat('#1e3a8a', { roughness: 0.2, metalness: 0.5 }));
      panel.position.y = 0.48;
      panel.rotation.x = 0.32;
      g.add(stand, panel);
      break;
    }
    case 'furn_ac': {
      const unit = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.34, 0.26), getMat('#f8fafc', { roughness: 0.25 }));
      unit.position.y = 2.15;
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.28), getMat('#334155'));
      vent.position.y = 2.04;
      g.add(unit, vent);
      break;
    }
    default: {
      // furn_decor_pack: Congolese sculptural planter + framed wall art
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.36, 12), getMat(col, { roughness: 0.5 }));
      pot.position.y = 0.18;
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12), getMat('#3f2718'));
      soil.position.y = 0.35;
      const bushMat = getMat('#15803d', { roughness: 0.8 });
      for (let i = 0; i < 5; i++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 6), bushMat);
        frond.position.set(Math.cos(i * 1.25) * 0.12, 0.58, Math.sin(i * 1.25) * 0.12);
        frond.rotation.z = Math.cos(i * 1.25) * 0.45;
        frond.rotation.x = Math.sin(i * 1.25) * 0.45;
        g.add(frond);
      }
      g.add(pot, soil);
      break;
    }
  }

  if (selected) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.88, 28),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);
  }

  setTag(g, { designKind: 'furniture', placedId: item.id, itemId: item.itemId });
  return g;
}

export function createOpeningMesh(op: CustomOpening, selected = false): THREE.Group {
  const g = new THREE.Group();
  g.position.set(op.x, 0, op.z);
  g.rotation.y = op.rotY || 0;

  const frameMat = getMat(op.color || '#78350f', { roughness: 0.48 });
  const trimMat = getMat('#e2e8f0', { roughness: 0.35 });
  const brass = getMat('#f59e0b', { roughness: 0.25, metalness: 0.8 });

  if (op.type === 'door') {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.26), frameMat);
    postL.position.set(-0.56, 1.18, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.26), frameMat);
    postR.position.set(0.56, 1.18, 0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.28), frameMat);
    header.position.set(0, 2.35, 0);

    const hingePivot = new THREE.Group();
    hingePivot.position.set(-0.5, 0, 0);
    hingePivot.rotation.y = op.isOpen ? -Math.PI * 0.46 : 0;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.24, 0.08), frameMat);
    leaf.position.set(0.5, 1.12, 0);
    const glassStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.45, 0.095),
      getMat('#bae6fd', { roughness: 0.1, transparent: true, opacity: 0.65 }),
    );
    glassStrip.position.set(0.28, 1.24, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), brass);
    handle.position.set(0.88, 1.04, 0);
    hingePivot.add(leaf, glassStrip, handle);

    g.add(postL, postR, header, hingePivot);
    setTag(g, { designKind: 'opening', openingId: op.id, openingType: 'door' });
  } else if (op.type === 'window') {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 0.34), trimMat);
    sill.position.set(0, 1.0, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.08, 0.28), frameMat);
    top.position.set(0, 2.28, 0);
    for (const sx of [-0.76, 0, 0.76]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.24), frameMat);
      mullion.position.set(sx, 1.64, 0);
      g.add(mullion);
    }
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 1.18, 0.06),
      getMat('#bae6fd', { roughness: 0.08, transparent: true, opacity: 0.55 }),
    );
    glass.position.set(0, 1.64, 0);
    g.add(sill, top, glass);
    setTag(g, { designKind: 'opening', openingId: op.id, openingType: 'window' });
  } else {
    // Realistic Architectural Staircase
    const steps = 8;
    const stepMat = getMat(op.color || '#92400e', { roughness: 0.5 });
    for (let i = 0; i < steps; i++) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.34), stepMat);
      tread.position.set(0, 0.22 + i * 0.32, -0.95 + i * 0.28);
      g.add(tread);
    }
    for (const rx of [-0.6, 0.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.6), trimMat);
      rail.position.set(rx, 1.82, 0.05);
      rail.rotation.x = -0.82;
      g.add(rail);
    }
    setTag(g, { designKind: 'opening', openingId: op.id, openingType: 'stairs' });
  }

  if (selected) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);
  }
  return g;
}

export function createGardenElementMesh(
  item: CustomGardenItem,
  aniso = 4,
  selected = false,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(item.x, 0, item.z);
  g.rotation.y = item.rotY || 0;

  const col = item.color || '#15803d';
  if (item.type === 'fence') {
    const wallMat = getMat(col || '#d6d3d1', { roughness: 0.8 });
    const iron = getMat('#1e293b', { roughness: 0.35, metalness: 0.7 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 0.26), wallMat);
    base.position.y = 0.275;
    for (const px of [-1.42, 1.42]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.65, 0.34), wallMat);
      pillar.position.set(px, 0.825, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.4), getMat('#64748b'));
      cap.position.set(px, 1.68, 0);
      g.add(pillar, cap);
    }
    for (let x = -1.1; x <= 1.1; x += 0.22) {
      const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 6), iron);
      picket.position.set(x, 1.05, 0);
      g.add(picket);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.05, 0.06), iron);
    topRail.position.y = 1.52;
    g.add(base, topRail);
  } else if (item.type === 'gate') {
    const stone = getMat('#d6d3d1', { roughness: 0.8 });
    const gateMat = getMat(col || '#1e293b', { roughness: 0.3, metalness: 0.75 });
    for (const px of [-1.65, 1.65]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.05, 0.42), stone);
      pillar.position.set(px, 1.02, 0);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        getMat('#fde68a', { emissive: '#f59e0b', emissiveIntensity: 0.9 }),
      );
      lamp.position.set(px, 2.15, 0);
      g.add(pillar, lamp);
    }
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.44, 0, 0);
      pivot.rotation.y = item.isOpen ? side * 1.18 : 0;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.68, 0.09), gateMat);
      wing.position.set(-side * 0.71, 0.88, 0);
      pivot.add(wing);
      g.add(pivot);
    }
  } else if (item.type === 'palm_tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.6, 8), getMat('#78350f', { roughness: 0.9 }));
    trunk.position.y = 1.8;
    const leafMat = getMat(col || '#15803d', { roughness: 0.8 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.85, 5), leafMat);
      frond.position.set(Math.cos(ang) * 0.75, 3.45, Math.sin(ang) * 0.75);
      frond.rotation.z = -Math.cos(ang) * 1.08;
      frond.rotation.x = Math.sin(ang) * 1.08;
      g.add(frond);
    }
    g.add(trunk);
  } else if (item.type === 'flower_bed') {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.95), getMat('#94a3b8'));
    planter.position.y = 0.14;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.8), getMat('#451a03'));
    soil.position.y = 0.27;
    g.add(planter, soil);
    const bloomCols = [col || '#f43f5e', '#facc15', '#a855f7', '#fb7185'];
    for (let i = 0; i < 6; i++) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), getMat('#16a34a'));
      bush.position.set(-0.7 + i * 0.28, 0.42, (i % 2 ? 0.14 : -0.14));
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), getMat(bloomCols[i % bloomCols.length]));
      flower.position.set(bush.position.x, 0.56, bush.position.z);
      g.add(bush, flower);
    }
  } else if (item.type === 'pathway') {
    const paver = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.05, 2.2),
      new THREE.MeshStandardMaterial({ map: getPaverPathTexture(col || '#cbd5e1', aniso), roughness: 0.78 }),
    );
    paver.position.y = 0.025;
    g.add(paver);
  } else if (item.type === 'fountain') {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.38, 18), getMat('#e2e8f0'));
    basin.position.y = 0.19;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.0, 0.06, 18),
      getMat('#38bdf8', { roughness: 0.08, transparent: true, opacity: 0.78 }),
    );
    water.position.y = 0.36;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.95, 12), getMat('#cbd5e1'));
    spire.position.y = 0.65;
    const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.18, 0.22, 14), getMat('#f1f5f9'));
    topBowl.position.y = 1.12;
    g.add(basin, water, spire, topBowl);
  } else if (item.type === 'outdoor_lamp') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.35, 10), getMat('#1e293b', { metalness: 0.7 }));
    post.position.y = 1.18;
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      getMat('#fef3c7', { emissive: '#fbbf24', emissiveIntensity: 1.0 }),
    );
    globe.position.y = 2.42;
    g.add(post, globe);
  } else {
    // lawn_patch
    const patch = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.04, 3.0), getMat(col || '#22c55e', { roughness: 0.92 }));
    patch.position.y = 0.02;
    g.add(patch);
  }

  if (selected) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.02, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);
  }

  setTag(g, { designKind: 'garden', gardenId: item.id, gardenType: item.type });
  return g;
}

export function createDesignGhostMesh(width = 1.6, depth = 1.4, valid = true): THREE.Group {
  const g = new THREE.Group();
  const color = valid ? '#22c55e' : '#ef4444';
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.85, depth),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false }),
  );
  box.position.y = 0.44;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(width, depth) * 0.45, Math.max(width, depth) * 0.56, 28),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(box, ring);
  return g;
}
