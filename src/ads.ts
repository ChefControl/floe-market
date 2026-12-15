// The marketing campaigns, built for real: looks.ts puts one up for each level of marketing bought. They're spread
// round the market (the dock, the customers' path, across the road) and round the restaurant (inside, the front).
//   Market: posters on the fence, a promoter handing out flyers, a radio playing the jingle, a giant phone with the
//   market's post collecting likes, a billboard, a food blogger taking photos, a newspaper box with the market on
//   the front page, and a TV playing the market's commercial.
//   Restaurant: a chalk menu board, big paper lanterns, a phone on a ring light filming the bar, a food critic at
//   a table, a magazine rack with the restaurant on the covers, a TV camera filming the chefs, the gourmet guide's
//   stars over a pedestal, and flags from all over the world strung across the room (Israel's in the middle).
// On High graphics (graphics.ts) each one's frame or body is drawn the way the people are (propsAds.ts): its plain Low
// parts sit in a group of their own beside it, while the canvas faces, the glowing parts and whatever moves are shared.
import {
  type BufferGeometry, CatmullRomCurve3, DoubleSide, ExtrudeGeometry, Group, type Material, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, type Object3D, PlaneGeometry, Shape, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry,
} from 'three';
import { Person, SUITS } from './characters';
import { C1 } from './counters';
import { glowMats } from './hall';
import { at, Build, detail, quietly, seasonLayer } from './kit';
import { HALL_BOX } from './layout';
import {
  adIcon, aFrame, aFrameSnow, bigPhone, bigTV, billboardFrame, billboardSnow, bloggerCamera, criticChair, criticTable,
  flagPegs, flyerSheet, flyerStack, guidePedestal, lanternTrim, newsBox, newsSnow, phoneSnow, posterTape, rack,
  radioCrate, radioSet, ringStand, rippled, starRow, studioLight, tripod, tvCamera, tvSnow, twoMeshes,
} from './propsAds';
import { bake, CAM_YAW, canvasTex, type Draw, FONT, G, mesh, type Part, rr } from './render';
import { FY, V } from './util';

export interface Ad {
  g: Group;
  /** Animates it while it's up. */
  upd?: (dt: number, time2: number) => void;
}

// ---------- helpers ----------
function part(object: Object3D, geo: BufferGeometry, color2: number | Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
  const mesh2 = mesh(geo, color2, x, y, z, true); mesh2.scale.set(sx, sy, sz); object.add(mesh2);
  return mesh2;
}
/** A picture drawn on a canvas `px` wide; a screen (`lit`) glows instead of taking the light. */
function picture(width2: number, height2: number, px: number, draw: Draw, lit = false) {
  const canvasTex2 = canvasTex(px, Math.round(px * height2 / width2), draw);
  const mesh2 = new Mesh(new PlaneGeometry(width2, height2), lit ? new MeshBasicMaterial({ map: canvasTex2.tex }) : new MeshLambertMaterial({ map: canvasTex2.tex }));
  return { m: mesh2, t: canvasTex2 };
}
function write(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, font = FONT) {
  context.fillStyle = color; context.font = `800 ${size}px ${font}`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, x, y);
}
/** A group standing at (x, y, z), turned to the camera unless it's given a heading. Hidden until bought. */
function spot(x: number, y: number, z: number, height2 = CAM_YAW) {
  const group = new Group(); group.position.set(x, y, z); group.rotation.y = height2; group.visible = false;
  return group;
}
/** A group in `to` for the plain parts that show on Low only, made off the game's luck (kit.ts). */
function lowIn(to: Object3D) {
  const group = quietly(() => new Group());
  to.add(group);
  return group;
}
/** Adds what `build` makes (off the game's luck) to `to`, shown on High, with `low` shown in its place on Low. */
function highIn(to: Object3D, low: Object3D | null, build: () => Object3D) {
  const object = quietly(build);
  to.add(object);
  detail(low, object);
  return object;
}
/** Snow that shows in winter and melts away in spring. */
const SNOWY: [number, number, number, number] = [1, 0, 0, 0];
/** A High prop with snow on it in winter. */
function snowy(object: Object3D, snow: Build) {
  object.add(seasonLayer(snow.mesh(false), SNOWY));
  return object;
}
const glowTex = canvasTex(64, 64, (context, width2) => {
  const canvasGradient = context.createRadialGradient(width2 / 2, width2 / 2, 0, width2 / 2, width2 / 2, width2 / 2);
  canvasGradient.addColorStop(0, 'rgba(255,255,255,1)'); canvasGradient.addColorStop(0.4, 'rgba(255,250,220,.8)'); canvasGradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = canvasGradient; context.fillRect(0, 0, width2, width2);
}).tex;

/** Little icons (music notes, hearts) rising from a spot and fading, one every `every` seconds. */
class Floaters {
  private readonly ps: { s: Sprite; age: number }[] = [];
  private time2 = 0;
  constructor(group: Group, private readonly x: number, private readonly y: number, private readonly z: number, icon: string, private readonly every: number) {
    const tex = canvasTex(64, 64, context => adIcon(context, icon, 32, 34, 50)).tex;
    for (let i = 0; i < 4; i++) {
      const sprite = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      sprite.scale.setScalar(0.3); sprite.visible = false; group.add(sprite);
      this.ps.push({ s: sprite, age: -1 });
    }
  }
  update(dt: number) {
    this.time2 += dt;
    const free = this.ps.find(point => point.age < 0);
    if (this.time2 >= this.every && free) { this.time2 = 0; free.age = 0; free.s.visible = true; }
    for (const point of this.ps) {
      if (point.age < 0) continue;
      point.age += dt;
      const factor = point.age / 1.8;
      point.s.position.set(this.x + Math.sin(point.age * 4) * 0.1, this.y + factor * 1.1, this.z);
      point.s.material.opacity = 1 - factor;
      if (factor >= 1) { point.age = -1; point.s.visible = false; }
    }
  }
}

// ======================= the market (stage 1) =======================

/** Posters pasted on the fence west of the walk-up counter, facing the street. High: taped and tacked up. */
function posters(): Ad {
  const group = spot(0.4, 0, 8.07, 0);
  const designs: Draw[] = [
    (context, width2, height2) => { context.fillStyle = '#5BC0EB'; context.fillRect(0, 0, width2, height2); write(context, 'FRESH', width2 / 2, height2 * 0.15, 30, '#C0392B'); adIcon(context, '🐟', width2 / 2, height2 * 0.5, 64); write(context, 'FISH', width2 / 2, height2 * 0.85, 30, '#FFFFFF'); },
    (context, width2, height2) => { context.fillStyle = '#FFD24A'; context.fillRect(0, 0, width2, height2); write(context, 'OPEN', width2 / 2, height2 * 0.15, 28, '#23384A'); write(context, 'DAILY', width2 / 2, height2 * 0.33, 28, '#23384A'); adIcon(context, '🎣', width2 / 2, height2 * 0.68, 58); },
    (context, width2, height2) => { context.fillStyle = '#E85D75'; context.fillRect(0, 0, width2, height2); write(context, 'FLOE', width2 / 2, height2 * 0.17, 32, '#FFF4E6'); write(context, 'MARKET', width2 / 2, height2 * 0.35, 25, '#FFF4E6'); adIcon(context, '🐠', width2 / 2, height2 * 0.7, 58); },
  ];
  const tilt = [0.05, -0.04, 0.07];
  designs.forEach((draw2, i) => {
    const { m } = picture(0.46, 0.6, 128, (context, width2, height2) => { draw2(context, width2, height2); context.strokeStyle = '#FFFFFF'; context.lineWidth = 6; context.strokeRect(3, 3, width2 - 6, height2 - 6); });
    m.position.set((i - 1) * 0.6, FY + 0.47, 0); m.rotation.z = tilt[i];
    group.add(m);
  });
  highIn(group, null, () => posterTape(tilt.map((rz, i) => [(i - 1) * 0.6, FY + 0.47, rz]), 0.46, 0.6).mesh(false));
  return { g: group };
}

/** A promoter in a bright parka down the customers' path, waving a flyer at everyone coming up it. High: printed flyers. */
function flyers(): Ad {
  const group = spot(3.6, 0, 15.4, Math.atan2(2.9, 2.6));
  const person = new Person(0x2EC4B6); group.add(person);
  const waved = lowIn(person.arms[1]), held = lowIn(person.arms[0]), dropped = lowIn(group);
  part(waved, G.box, 0xFFFFFF, 0, -0.36, 0.05, 0.2, 0.02, 0.28);
  part(held, G.box, 0xF4F1E8, 0, -0.36, 0.05, 0.2, 0.08, 0.28);
  person.arms[0].rotation.x = -0.5;
  // a few dropped on the snow
  const lying = [[0.6, 0.3, 0.4], [-0.5, 0.5, 1.2], [0.2, -0.6, 2.3], [-0.7, -0.3, 0.9]];
  for (const [x, z, radius] of lying) {
    part(dropped, G.box, 0xFFFFFF, x, 0.01, z, 0.2, 0.01, 0.28).rotation.y = radius;
  }
  highIn(person.arms[1], waved, () => { const mesh2 = flyerSheet(0.2, 0.28, 0.02).mesh(false); mesh2.position.set(0, -0.36, 0.05); return mesh2; });
  highIn(person.arms[0], held, () => flyerStack().mesh(false));
  highIn(group, dropped, () => {
    const second = new Build();
    for (const [x, z, radius2] of lying) second.addAll(flyerSheet(), at(x, 0.01, z, radius2));
    return second.mesh(false);
  });
  return { g: group, upd: (_dt, time3) => { person.arms[1].rotation.x = -1.5 + Math.sin(time3 * 6) * 0.35; } };
}

/** A big retro radio on a crate in the dock's far corner, playing the market's jingle. */
function radio(): Ad {
  const group = spot(6.4, FY, -5.4);
  const crate = lowIn(group);
  part(crate, G.box, 0x9C6644, 0, 0.2, 0, 0.55, 0.4, 0.45);
  const set = new Group(); set.position.y = 0.4; group.add(set);
  const box = lowIn(set);
  part(box, G.box, 0xC0392B, 0, 0.18, 0, 0.62, 0.36, 0.26);
  const { m: front } = picture(0.56, 0.3, 128, (context, width2, height2) => {
    context.fillStyle = '#E9D9C0'; context.fillRect(0, 0, width2, height2);
    context.fillStyle = '#5B3424'; context.beginPath(); context.arc(height2 / 2, height2 / 2, height2 * 0.38, 0, 7); context.fill();
    context.fillStyle = '#8A5A3B'; for (let i = 0; i < 5; i++) context.fillRect(height2 * 0.2, height2 * 0.28 + i * height2 * 0.1, height2 * 0.6, 2);
    context.fillStyle = '#23384A'; rr(context, width2 * 0.52, height2 * 0.25, width2 * 0.4, height2 * 0.22, 4); context.fill();
    context.fillStyle = '#FFD24A'; context.fillRect(width2 * 0.62, height2 * 0.27, 3, height2 * 0.18);
    context.fillStyle = '#5B3424'; for (const x of [0.6, 0.82]) { context.beginPath(); context.arc(width2 * x, height2 * 0.72, height2 * 0.12, 0, 7); context.fill(); }
  });
  front.position.set(0, 0.18, 0.131); set.add(front);
  part(box, G.box, 0x2B1A14, 0, 0.4, 0, 0.36, 0.04, 0.04);
  part(box, G.cyl, 0xB8C4CC, 0.24, 0.6, 0, 0.012, 0.5, 0.012).rotation.z = -0.4;
  const notes = new Floaters(group, 0, 1.0, 0.1, '🎵', 0.6);
  // High: a slatted crate, and a rounded radio with chrome trim, knobs, a handle and a telescopic antenna that bounce with it
  highIn(group, crate, () => twoMeshes(radioCrate()));
  highIn(set, box, () => twoMeshes(radioSet()));
  return { g: group, upd: (dt, time3) => { notes.update(dt); set.scale.y = 1 + Math.max(0, Math.sin(time3 * 13)) * 0.05; } };
}

/** A giant phone on a stand on the west side of the dock, showing the market's post, which keeps getting likes. */
function socialPhone(): Ad {
  const group = spot(-6.9, FY, -1.5);
  const stand = lowIn(group);
  part(stand, G.box, 0x23384A, 0, 0.03, 0, 0.5, 0.06, 0.32);
  part(stand, G.cyl, 0x23384A, 0, 0.3, 0, 0.04, 0.55, 0.04);
  part(stand, G.box, 0x1B2430, 0, 1.12, 0, 0.64, 1.12, 0.06);
  let likes = 128;
  const { m: screen, t: post } = picture(0.56, 1.0, 128, () => {}, true);
  const draw = () => {
    const { ctx: ctx2, canvas: { width: width2, height: height2 } } = post;
    ctx2.fillStyle = '#FFFFFF'; ctx2.fillRect(0, 0, width2, height2);
    ctx2.fillStyle = '#5B8DEF'; ctx2.beginPath(); ctx2.arc(18, 20, 11, 0, 7); ctx2.fill();
    ctx2.fillStyle = '#23384A'; ctx2.font = `800 14px ${FONT}`; ctx2.textAlign = 'left'; ctx2.textBaseline = 'middle'; ctx2.fillText('floe.market', 34, 20);
    const sky = ctx2.createLinearGradient(0, 38, 0, 160); sky.addColorStop(0, '#9ED8F0'); sky.addColorStop(1, '#3A9BC8');
    ctx2.fillStyle = sky; ctx2.fillRect(0, 38, width2, 122);
    adIcon(ctx2, '🐟', width2 / 2, 100, 66);
    adIcon(ctx2, '💗', 18, 178, 18);
    ctx2.fillStyle = '#23384A'; ctx2.font = `800 14px ${FONT}`; ctx2.textAlign = 'left'; ctx2.fillText(likes.toLocaleString('en-US') + ' likes', 32, 178);
    ctx2.fillStyle = '#C9D3DA'; ctx2.fillRect(10, 198, width2 - 30, 6); ctx2.fillRect(10, 211, width2 - 56, 6);
    post.tex.needsUpdate = true;
  };
  draw();
  screen.position.set(0, 1.12, 0.031); group.add(screen);
  const hearts = new Floaters(group, 0.15, 1.6, 0.1, '💗', 0.5);
  highIn(group, stand, () => snowy(twoMeshes(bigPhone()), phoneSnow()));
  let t0 = 0;
  return {
    g: group, upd: (dt, time3) => {
      hearts.update(dt);
      if (time3 - t0 > 0.9) { t0 = time3; likes += 7 + Math.floor((time3 * 13) % 9); draw(); }
    },
  };
}

/** The billboard: the market's ad on a big board across the road. */
function billboard(): Ad {
  const group = spot(13.4, 0, 8.8);
  const { m: art } = picture(2.7, 1.35, 512, (context, width2, height2) => {
    const sky = context.createLinearGradient(0, 0, 0, height2); sky.addColorStop(0, '#8FD3F4'); sky.addColorStop(1, '#3A9BC8');
    context.fillStyle = sky; context.fillRect(0, 0, width2, height2);
    context.fillStyle = '#1E6F9F'; context.fillRect(0, height2 * 0.78, width2, height2 * 0.22);
    context.fillStyle = '#FFFFFF'; context.beginPath(); context.ellipse(width2 * 0.22, height2 * 0.8, width2 * 0.16, height2 * 0.06, 0, 0, 7); context.fill();
    context.save(); context.translate(width2 * 0.22, height2 * 0.48); context.rotate(-0.35); adIcon(context, '🐟', 0, 0, 140); context.restore();
    context.lineJoin = 'round'; context.lineWidth = 10; context.strokeStyle = '#23384A'; context.font = `800 66px ${FONT}`; context.textAlign = 'center';
    context.strokeText('Floe Market', width2 * 0.66, height2 * 0.36); write(context, 'Floe Market', width2 * 0.66, height2 * 0.36, 66, '#FFFFFF');
    write(context, 'Fresh off the ice!', width2 * 0.66, height2 * 0.62, 34, '#FFD24A');
  });
  art.position.set(0, 2.05, 0.04); group.add(art);
  const board = lowIn(group);
  part(board, G.box, 0xF4F1E8, 0, 2.05, 0, 2.85, 1.5, 0.06);
  for (const scale2 of [-1, 1]) {
    part(board, G.cyl, 0x6B4A35, scale2 * 1.15, 0.7, -0.08, 0.06, 1.4, 0.06);
    const lamp = part(board, G.box, 0x23384A, scale2 * 0.7, 2.85, 0.22, 0.2, 0.06, 0.12); lamp.rotation.x = 0.5;
  }
  highIn(group, board, () => snowy(twoMeshes(billboardFrame()), billboardSnow()));
  return { g: group };
}

/** A food blogger photographing the counter from out in the snow, flash and all. */
function blogger(): Ad {
  const group = spot(-0.9, 0, 11.2, Math.atan2(3.9, -3.25));
  const person = new Person(0x9B5DE5); group.add(person);
  person.arms.forEach(first => { first.rotation.x = -1.55; });
  const camera = lowIn(person);
  part(camera, G.box, 0x1B2430, 0, 1.06, 0.36, 0.28, 0.18, 0.12);
  part(camera, G.cyl, 0x2C3A47, 0.04, 1.05, 0.45, 0.06, 0.1, 0.06).rotation.x = Math.PI / 2;
  const flash = new Sprite(new SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
  flash.position.set(0.04, 1.08, 0.55); flash.scale.setScalar(0.9); flash.visible = false; group.add(flash);
  highIn(person, camera, () => twoMeshes(bloggerCamera()));
  return { g: group, upd: (_dt, time3) => { flash.visible = time3 % 2.6 < 0.12; } };
}

/** A newspaper box by the crossing to her house, with the market on the front page. */
function newspaper(): Ad {
  const group = spot(11.5, 0, 4.6);
  const box = lowIn(group);
  for (const x of [-0.2, 0.2]) for (const z of [-0.15, 0.15]) part(box, G.box, 0x2C3A47, x, 0.08, z, 0.05, 0.16, 0.05);
  part(box, G.box, 0x2F6FD0, 0, 0.58, 0, 0.56, 0.84, 0.46);
  part(box, G.box, 0xF4F1E8, 0, 1.03, 0.02, 0.42, 0.06, 0.32);
  const { m: page } = picture(0.42, 0.5, 128, (context, width2, height2) => {
    context.fillStyle = '#F4F1E8'; context.fillRect(0, 0, width2, height2);
    write(context, 'The Floe Times', width2 / 2, 14, 15, '#1B2430', 'Georgia,serif');
    context.fillStyle = '#1B2430'; context.fillRect(6, 26, width2 - 12, 2);
    write(context, 'BEST FISH', width2 / 2, 44, 20, '#1B2430'); write(context, 'IN TOWN!', width2 / 2, 64, 20, '#1B2430');
    context.fillStyle = '#7FB8D6'; context.fillRect(8, 78, width2 * 0.55, 56); adIcon(context, '🐟', 8 + width2 * 0.275, 106, 38);
    context.fillStyle = '#B8BEC4'; for (let i = 0; i < 6; i++) context.fillRect(width2 * 0.62, 80 + i * 9, width2 * 0.32, 4);
    for (let i = 0; i < 2; i++) context.fillRect(8, 140 + i * 8, width2 - 16, 4);
  });
  page.position.set(0, 0.66, 0.231); group.add(page);
  part(box, G.box, 0x23384A, 0, 0.3, 0.232, 0.3, 0.05, 0.01);
  highIn(group, box, () => snowy(twoMeshes(newsBox()), newsSnow()));
  return { g: group };
}

/** A big TV out in the snow playing the market's commercial: a slideshow of fish, prices and happy customers. */
function tvAd(): Ad {
  const group = spot(-3.8, 0, 14.6);
  const set = lowIn(group);
  for (const scale2 of [-1, 1]) {
    part(set, G.box, 0x2C3A47, scale2 * 0.7, 0.55, 0, 0.08, 1.1, 0.08);
    part(set, G.box, 0x2C3A47, scale2 * 0.7, 0.03, 0, 0.12, 0.06, 0.5);
  }
  part(set, G.box, 0x1B2430, 0, 1.6, 0, 2.0, 1.18, 0.1);
  const { m: screen, t: tv } = picture(1.86, 1.04, 320, () => {}, true);
  screen.position.set(0, 1.6, 0.051); group.add(screen);
  highIn(group, set, () => snowy(twoMeshes(bigTV()), tvSnow()));
  const SLIDE = 2.4;
  const slides: ((context: CanvasRenderingContext2D, width2: number, height2: number, factor: number) => void)[] = [
    (context, width2, height2, factor) => {
      const sky = context.createLinearGradient(0, 0, 0, height2); sky.addColorStop(0, '#8FD3F4'); sky.addColorStop(1, '#2E86C1');
      context.fillStyle = sky; context.fillRect(0, 0, width2, height2);
      context.fillStyle = '#1E6F9F'; context.fillRect(0, height2 * 0.72, width2, height2 * 0.28);
      adIcon(context, '🐟', width2 * (0.15 + 0.7 * factor), height2 * 0.62 - Math.sin(factor * Math.PI) * height2 * 0.4, 64);
      write(context, 'FRESH FISH!', width2 / 2, height2 * 0.86, 30, '#FFFFFF');
    },
    (context, width2, height2, factor) => {
      context.fillStyle = '#FFD24A'; context.fillRect(0, 0, width2, height2);
      write(context, 'ONLY', width2 * 0.36, height2 * 0.3, 30, '#23384A');
      write(context, '$' + C1.price, width2 * 0.36, height2 * 0.6, 70 + Math.sin(factor * 12) * 4, '#C0392B');
      adIcon(context, '🐟', width2 * 0.74, height2 * 0.5, 80);
    },
    (context, width2, height2, factor) => {
      context.fillStyle = '#FFB3C1'; context.fillRect(0, 0, width2, height2);
      adIcon(context, '😋', width2 * 0.3, height2 * 0.5, 80 + Math.sin(factor * 10) * 6);
      write(context, 'So good!', width2 * 0.68, height2 * 0.38, 32, '#8E2B2B');
      starRow(context, width2 * 0.68, height2 * 0.62, 24);
    },
    (context, width2, height2) => {
      context.fillStyle = '#23384A'; context.fillRect(0, 0, width2, height2);
      adIcon(context, '🐟', width2 / 2, height2 * 0.3, 44);
      write(context, 'Floe Market', width2 / 2, height2 * 0.58, 40, '#FFFFFF');
      write(context, 'On the dock, open now', width2 / 2, height2 * 0.8, 18, '#8FB3C9');
    },
  ];
  let next = 0;
  return {
    g: group, upd: (_dt, time3) => {
      if (time3 < next) return;
      next = time3 + 1 / 8;
      const { ctx: ctx2, canvas: { width: width2, height: height2 } } = tv;
      const count2 = Math.floor(time3 / SLIDE), factor = (time3 % SLIDE) / SLIDE;
      slides[count2 % slides.length](ctx2, width2, height2, factor);
      ctx2.fillStyle = 'rgba(0,0,0,.45)'; rr(ctx2, 8, 8, 34, 20, 5); ctx2.fill(); write(ctx2, 'AD', 25, 19, 13, '#FFFFFF');
      ctx2.fillStyle = 'rgba(0,0,0,.35)'; ctx2.fillRect(0, height2 - 5, width2, 5);
      ctx2.fillStyle = '#FFD24A'; ctx2.fillRect(0, height2 - 5, width2 * factor, 5);
      tv.tex.needsUpdate = true;
    },
  };
}

/** In the order of the market's campaigns (MOD.marketing.levels). */
export const marketAds: Ad[] = [posters(), flyers(), radio(), socialPhone(), billboard(), blogger(), newspaper(), tvAd()];

// ======================= the restaurant (stage 2) =======================
/** The west aisle, between the wall and the path diners take to their seats. */
const WEST = HALL_BOX.x0 + 1.4;
/** The way to face from (x, z) to film the chef at the bar's east end. */
const filming = (x: number, z: number) => Math.atan2(2.4 - x, 9.0 - z);

/** A chalk A-frame menu board out in the front garden, by the path to the gate. */
function menuBoard(): Ad {
  const group = spot(-1.7, 0.02, 17.2);
  const boards = lowIn(group);
  for (const scale2 of [-1, 1]) {
    const second = part(boards, G.box, 0x8A5A3B, 0, 0.52, scale2 * 0.14, 0.72, 1.04, 0.04); second.rotation.x = -scale2 * 0.2;
  }
  const { m: chalk } = picture(0.6, 0.86, 128, (context, width2, height2) => {
    context.fillStyle = '#2D3B36'; context.fillRect(0, 0, width2, height2);
    write(context, 'MENU', width2 / 2, 20, 22, '#F4F1E8');
    context.fillStyle = '#F4F1E8'; context.fillRect(width2 * 0.25, 34, width2 * 0.5, 2);
    [['🍣', 'Nigiri'], ['🍙', 'Onigiri'], ['🍤', 'Tempura'], ['🍵', 'Green tea']].forEach(([icon, name], i) => {
      adIcon(context, icon, 20, 56 + i * 32, 22);
      context.fillStyle = '#F4F1E8'; context.font = `700 15px ${FONT}`; context.textAlign = 'left'; context.fillText(name, 36, 57 + i * 32);
    });
  });
  chalk.position.set(0, 0.54, 0.185); chalk.rotation.x = -0.2; group.add(chalk);
  highIn(group, boards, () => snowy(twoMeshes(aFrame()), aFrameSnow()));
  return { g: group };
}

/** Big red paper lanterns with the restaurant's name, hung from the front eaves either side of the gate; they glow at dusk. */
function lanternSigns(): Ad {
  const group = spot(0, 0, HALL_BOX.z1 + 1.0, 0);
  const tex = canvasTex(256, 128, (context, width2, height2) => {
    context.fillStyle = '#D63A2A'; context.fillRect(0, 0, width2, height2);
    context.fillStyle = '#1B2430'; context.fillRect(0, 0, width2, 12); context.fillRect(0, height2 - 12, width2, 12);
    for (const x of [width2 * 0.25, width2 * 0.75]) write(context, '鮨', x, height2 / 2 + 4, 70, '#1B2430', 'serif');
  }).tex;
  const paper = new MeshLambertMaterial({ map: tex, emissive: 0xFFFFFF, emissiveMap: tex, emissiveIntensity: 0.12 });
  glowMats.push(paper);
  const lanterns: Group[] = [];
  // High: ribs round the paper, rimmed caps, a cord and a tassel; one shape shared by all four
  let trim: Mesh | null = null;
  for (const x of [-8.0, -5.4, 5.4, 8.0]) {
    const left = new Group(); left.position.set(x, 2.75, 0); left.rotation.y = CAM_YAW; group.add(left);
    part(left, G.sphere, paper, 0, 0, 0, 0.3, 0.42, 0.3).castShadow = false;
    const plain = lowIn(left);
    for (const scale2 of [-1, 1]) part(plain, G.cyl, 0x1B2430, 0, scale2 * 0.4, 0, 0.17, 0.06, 0.17);
    part(plain, G.box, 0x1B2430, 0, 0.75, 0, 0.015, 0.7, 0.015);
    highIn(left, plain, () => {
      if (!trim) return (trim = lanternTrim().mesh());
      const mesh2 = new Mesh(trim.geometry, trim.material); mesh2.castShadow = mesh2.receiveShadow = true;
      return mesh2;
    });
    lanterns.push(left);
  }
  return { g: group, upd: (_dt, time3) => lanterns.forEach((group2, i) => { group2.rotation.z = Math.sin(time3 * 1.3 + i) * 0.05; }) };
}

/** A phone on a ring light in the east aisle, filming the chefs for the restaurant's feed. */
function ringLight(): Ad {
  const group = spot(8.9, FY, 10.4, filming(8.9, 10.4));
  const stand = lowIn(group), legs: Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3;
    const leg = part(stand, G.cyl, 0x2C3A47, Math.sin(angle) * 0.18, 0.3, Math.cos(angle) * 0.18, 0.015, 0.64, 0.015);
    leg.rotation.set(-Math.cos(angle) * 0.5, 0, Math.sin(angle) * 0.5);
    legs.push(leg);
  }
  part(stand, G.cyl, 0x2C3A47, 0, 0.95, 0, 0.02, 1.0, 0.02);
  const ring = new Mesh(new TorusGeometry(0.26, 0.035, 8, 28), new MeshBasicMaterial({ color: 0xFFF8EC }));
  ring.position.y = 1.5; group.add(ring);
  part(stand, G.box, 0x1B2430, 0, 1.5, 0, 0.13, 0.24, 0.015);
  const hearts = new Floaters(group, 0, 1.85, 0, '💗', 0.45);
  highIn(group, stand, () => twoMeshes(ringStand(legs.map(left => ({ at: left.position.toArray(), rot: [left.rotation.x, left.rotation.y, left.rotation.z] })))));
  return { g: group, upd: dt => hearts.update(dt) };
}

/** A food critic at a table of their own in the west aisle: scribbling notes, and now and then holding up five stars. */
function critic(): Ad {
  const group = spot(WEST, FY, 11.2, 0);
  const table = lowIn(group);
  part(table, G.cyl, 0x5B3424, 0.15, 0.36, 0, 0.05, 0.72, 0.05);
  part(table, G.cyl, 0x7A4A30, 0.15, 0.74, 0, 0.38, 0.05, 0.38);
  part(table, G.cyl, 0xFFFFFF, 0.25, 0.78, 0.12, 0.13, 0.02, 0.13);
  part(table, G.box, 0xFF8A5C, 0.22, 0.81, 0.12, 0.08, 0.03, 0.05);
  part(table, G.box, 0xD8394B, 0.3, 0.81, 0.13, 0.08, 0.03, 0.05);
  part(table, G.box, 0xF4F1E8, 0.12, 0.78, -0.16, 0.16, 0.02, 0.22);
  part(table, G.box, 0x5B3424, -0.5, 0.25, 0, 0.36, 0.5, 0.36);
  part(table, G.box, 0x5B3424, -0.7, 0.75, 0, 0.06, 0.6, 0.36);
  const person = new Person(SUITS[1], 'fancy');
  person.position.set(-0.52, 0.25, 0); person.rotation.y = Math.PI / 2; group.add(person);
  person.legs.forEach(left => { left.rotation.x = -1.45; });
  const monocle = new Mesh(new TorusGeometry(0.04, 0.008, 6, 14), new MeshBasicMaterial({ color: 0xF2C14E }));
  monocle.position.set(0.07, 1.06, 0.255); person.body.add(monocle);
  // the score card, held up over their head
  const card = new Sprite(new SpriteMaterial({ map: canvasTex(96, 54, (context, width2, height2) => {
    context.fillStyle = '#FFFFFF'; rr(context, 2, 2, width2 - 4, height2 - 4, 8); context.fill(); starRow(context, width2 / 2, height2 / 2 + 1, 16);
  }).tex }));
  card.scale.set(0.4, 0.22, 1); card.position.set(-0.32, 1.42, 0.12); card.visible = false; person.add(card);
  // High: a round table on a pedestal with a plate of nigiri, chopsticks, the notebook and a pen, and a proper chair
  highIn(group, table, () => {
    const mesh2 = twoMeshes(criticTable());
    mesh2.add(criticChair().mesh());
    return mesh2;
  });
  return {
    g: group, upd: (_dt, time3) => {
      const show = time3 % 5 > 3.6;
      card.visible = show;
      person.arms[0].rotation.x = show ? -2.7 : -1.0;
      person.arms[1].rotation.x = -1.15 + Math.sin(time3 * 14) * 0.08;
    },
  };
}

/** A magazine rack by the entrance, with the restaurant on the covers. */
function magazines(): Ad {
  const group = spot(-4.9, FY, 14.9);
  const shelves = lowIn(group);
  for (const scale2 of [-1, 1]) part(shelves, G.box, 0x7A4A30, scale2 * 0.46, 0.62, 0, 0.04, 1.24, 0.34);
  for (const y of [0.32, 0.8]) { const second = part(shelves, G.box, 0x7A4A30, 0, y, 0.02, 0.9, 0.03, 0.3); second.rotation.x = 0.25; }
  const covers: [string, string, string, string][] = [
    ['SUSHI', '#FFFFFF', '#C0392B', '🍣'], ['GOURMET', '#F2C14E', '#23384A', '🍱'],
    ['TRAVEL', '#2EC4B6', '#FFFFFF', '🏯'], ['CHEFS', '#1B2430', '#F2C14E', '🔪'],
  ];
  const where = covers.map((_, i): [number, number, number] => [(i % 2 ? 1 : -1) * 0.21, i < 2 ? 1.08 : 0.6, 0.06]);
  covers.forEach(([title, bg, ink, icon], i) => {
    const { m } = picture(0.36, 0.46, 96, (context, width2, height2) => {
      context.fillStyle = bg; context.fillRect(0, 0, width2, height2);
      write(context, title, width2 / 2, 16, 18, ink);
      adIcon(context, icon, width2 / 2, height2 * 0.56, 52);
      context.fillStyle = ink; context.fillRect(10, height2 - 16, width2 - 20, 4);
    });
    m.position.set(...where[i]); m.rotation.x = -0.25;
    group.add(m);
  });
  highIn(group, shelves, () => twoMeshes(rack(where)));
  return { g: group };
}

/** A TV camera on a tripod by the kitchen line, filming the chefs for a cooking show, with a studio light and an ON AIR sign. */
function cookingShow(): Ad {
  const group = spot(6.7, FY, 4.3, filming(6.7, 4.3));
  const stand = lowIn(group), legs: Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3;
    const leg = part(stand, G.cyl, 0x2C3A47, Math.sin(angle) * 0.22, 0.55, Math.cos(angle) * 0.22, 0.02, 1.15, 0.02);
    leg.rotation.set(-Math.cos(angle) * 0.38, 0, Math.sin(angle) * 0.38);
    legs.push(leg);
  }
  const head = new Group(); head.position.y = 1.2; group.add(head);
  const body = lowIn(head);
  part(body, G.box, 0x3C4C58, 0, 0.12, 0, 0.3, 0.3, 0.55);
  part(body, G.cyl, 0x1B2430, 0, 0.12, 0.36, 0.11, 0.2, 0.11).rotation.x = Math.PI / 2;
  part(body, G.box, 0x1B2430, -0.2, 0.22, -0.1, 0.1, 0.14, 0.18);
  const on = new MeshBasicMaterial({ color: 0xFF3B30 }), off = new MeshBasicMaterial({ color: 0x5A1A16 });
  const tally = part(head, G.sphere, on, 0.1, 0.3, 0.2, 0.035, 0.035, 0.035);
  part(stand, G.cyl, 0x2C3A47, -0.75, 0.8, -0.5, 0.02, 1.6, 0.02);
  part(group, G.box, 0xFFF8EC, -0.75, 1.65, -0.42, 0.5, 0.42, 0.06).material = new MeshBasicMaterial({ color: 0xFFF8EC });
  const { m: sign, t: signTex } = picture(0.5, 0.18, 128, () => {}, true);
  const drawSign = (lit: boolean) => {
    const { ctx: ctx2, canvas: { width: width2, height: height2 } } = signTex;
    ctx2.fillStyle = lit ? '#E0392B' : '#4A1A16'; ctx2.fillRect(0, 0, width2, height2);
    write(ctx2, 'ON AIR', width2 / 2, height2 / 2 + 2, 30, lit ? '#FFFFFF' : '#8A5A50');
    signTex.tex.needsUpdate = true;
  };
  drawSign(true);
  sign.position.set(-0.75, 2.05, -0.42); sign.rotation.y = CAM_YAW - group.rotation.y; group.add(sign);
  // High: a tripod with clamps, feet and a spreader; the camera itself (it pans with the head); the light's housing,
  // barn doors and stand, and a box behind the sign
  highIn(group, stand, () => {
    const mesh2 = twoMeshes(tripod(legs.map(left => ({ at: left.position.toArray(), rot: [left.rotation.x, left.rotation.y, left.rotation.z] })), 1.15, 1.17));
    mesh2.add(twoMeshes(studioLight(-0.75, -0.42, sign.position.toArray(), sign.rotation.y)));
    return mesh2;
  });
  highIn(head, body, () => twoMeshes(tvCamera()));
  let lit = true;
  return {
    g: group, upd: (_dt, time3) => {
      const now = time3 % 1.2 < 0.8;
      if (now !== lit) { lit = now; tally.material = now ? on : off; drawSign(now); }
      head.rotation.y = Math.sin(time3 * 0.5) * 0.12;
    },
  };
}

/** The gourmet guide: its red book on a pedestal by the register, and its gold stars turning above. */
function gourmetGuide(): Ad {
  const group = spot(9.2, FY, 14.6);
  const plain = lowIn(group);
  part(plain, G.box, 0xF4F1E8, 0, 0.47, 0, 0.46, 0.94, 0.46);
  part(plain, G.box, 0xF2C14E, 0, 0.96, 0, 0.5, 0.04, 0.5);
  const book = part(plain, G.box, 0xC0392B, 0, 1.03, 0, 0.32, 0.07, 0.42); book.rotation.x = -0.2;
  const gold = new MeshLambertMaterial({ color: 0xF2C14E, emissive: 0x6A4A00, emissiveIntensity: 0.6 });
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5, radius = i % 2 ? 0.055 : 0.13;
    if (i) shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius); else shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const geo = new ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }); geo.center();
  const stars = [-0.3, 0, 0.3].map(x => part(plain, geo, gold, x, 1.5, 0));
  // High: a fluted pedestal with a moulding and the book with its pages and emblem; the stars bevelled, turning the same
  const round: Mesh[] = [];
  highIn(group, plain, () => {
    const mesh2 = twoMeshes(guidePedestal(shape));
    const bevelled = new ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 1 });
    bevelled.center();
    for (const st of stars) {
      const mesh3 = new Mesh(bevelled, gold); mesh3.position.copy(st.position); mesh3.castShadow = true;
      mesh2.add(mesh3); round.push(mesh3);
    }
    return mesh2;
  });
  return {
    g: group, upd: (_dt, time3) => [...stars, ...round].forEach((st, j) => {
      const i = j % 3;
      st.rotation.y = time3 * 2 + i; st.position.y = 1.5 + Math.sin(time3 * 2 + i) * 0.05;
    }),
  };
}

/** Flags from all over the world, strung across the dining room, eight round and round, and Israel's in the middle. */
function worldFlags(): Ad {
  const group = spot(0, FY, 13.0, 0);
  const winner = 64, height2 = 42;
  const flags: Draw[] = [
    context => { context.fillStyle = '#FFFFFF'; context.fillRect(0, 0, winner, height2); context.fillStyle = '#C0392B'; context.beginPath(); context.arc(winner / 2, height2 / 2, 11, 0, 7); context.fill(); },
    context => { ['#1F4E9C', '#FFFFFF', '#D63A2A'].forEach((label, i) => { context.fillStyle = label; context.fillRect(i * winner / 3, 0, winner / 3 + 1, height2); }); },
    context => { ['#2F8F46', '#FFFFFF', '#D63A2A'].forEach((label, i) => { context.fillStyle = label; context.fillRect(i * winner / 3, 0, winner / 3 + 1, height2); }); },
    context => { ['#1B1B1B', '#D63A2A', '#F2C14E'].forEach((label, i) => { context.fillStyle = label; context.fillRect(0, i * height2 / 3, winner, height2 / 3 + 1); }); },
    context => {
      context.fillStyle = '#2F8F46'; context.fillRect(0, 0, winner, height2); context.fillStyle = '#F2C14E';
      context.beginPath(); context.moveTo(winner / 2, 4); context.lineTo(winner - 6, height2 / 2); context.lineTo(winner / 2, height2 - 4); context.lineTo(6, height2 / 2); context.fill();
      context.fillStyle = '#1F4E9C'; context.beginPath(); context.arc(winner / 2, height2 / 2, 9, 0, 7); context.fill();
    },
    context => {
      for (let i = 0; i < 7; i++) { context.fillStyle = i % 2 ? '#FFFFFF' : '#C0392B'; context.fillRect(0, i * height2 / 7, winner, height2 / 7 + 1); }
      context.fillStyle = '#1F3A7A'; context.fillRect(0, 0, winner * 0.42, height2 * 0.57);
    },
    context => { context.fillStyle = '#D63A2A'; context.fillRect(0, 0, winner, height2); context.fillStyle = '#FFFFFF'; context.fillRect(winner / 4, 0, winner / 2, height2); context.fillStyle = '#D63A2A'; context.fillRect(winner / 2 - 6, height2 / 2 - 8, 12, 16); },
    context => { context.fillStyle = '#1F5FA8'; context.fillRect(0, 0, winner, height2); context.fillStyle = '#F2C14E'; context.fillRect(winner * 0.3, 0, 9, height2); context.fillRect(0, height2 / 2 - 4, winner, 9); },
    // Israel's: two blue stripes and the Star of David between them, two triangles
    context => {
      context.fillStyle = '#FFFFFF'; context.fillRect(0, 0, winner, height2); context.fillStyle = context.strokeStyle = '#0038B8';
      for (const factor of [-1, 1]) context.fillRect(0, height2 / 2 + factor * height2 * 0.335 - height2 * 0.075, winner, height2 * 0.15);
      context.lineWidth = height2 * 0.045; context.lineJoin = 'miter';
      for (const turn of [0, Math.PI]) {
        context.beginPath();
        for (let i = 0; i < 3; i++) { const angle = turn - Math.PI / 2 + i * Math.PI * 2 / 3; context.lineTo(winner / 2 + Math.cos(angle) * height2 * 0.2, height2 / 2 + Math.sin(angle) * height2 * 0.2); }
        context.closePath(); context.stroke();
      }
    },
  ];
  /** The eight strung round and round; Israel's is the last. */
  const ROUND = 8, ISRAEL = 8;
  const atlas = canvasTex(winner * 4, height2 * 3, context => flags.forEach((draw2, i) => {
    context.save(); context.translate((i % 4) * winner, Math.floor(i / 4) * height2); context.beginPath(); context.rect(0, 0, winner, height2); context.clip(); draw2(context, winner, height2); context.restore();
  })).tex;
  // each flag design is a little plane whose texture coordinates pick its cell of the atlas
  const cell = (planeGeometry: PlaneGeometry, i: number) => {
    const uv = planeGeometry.attributes.uv, u0 = (i % 4) / 4, v0 = 1 - (Math.floor(i / 4) + 1) / 3;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) / 4, v0 + uv.getY(j) / 3);
    return planeGeometry;
  };
  const cells = flags.map((_, i) => cell(new PlaneGeometry(0.32, 0.21), i));
  const offsetX = HALL_BOX.x1 - 0.3, y = (x: number) => 3.2 - 0.5 * (1 - (x / offsetX) ** 2);
  const parts: Part[] = [];
  let i = 0;
  /** Which flag hangs at each place on the string. */
  const order: number[] = [];
  for (let x = -offsetX + 0.3; x < offsetX - 0.2; x += 0.44, i++) {
    const item = Math.abs(x) < 0.22 ? ISRAEL : (i * 3) % ROUND;
    order.push(item);
    parts.push({ geo: cells[item], at: [x, y(x) - 0.12, 0] });
  }
  const strung = new Mesh(bake(parts), new MeshLambertMaterial({ map: atlas, side: DoubleSide }));
  group.add(strung);
  const string = new CatmullRomCurve3([-offsetX, -offsetX / 2, 0, offsetX / 2, offsetX].map(x => V(x, y(x), 0)));
  group.add(mesh(new TubeGeometry(string, 40, 0.012, 4), 0xF4F1E8));
  // High: the same flags rippling, pegged to the string, which is tied off on a bracket at each wall
  highIn(group, strung, () => {
    const waving = flags.map((_, index) => rippled(cell(new PlaneGeometry(0.32, 0.21, 8, 2), index), 0.32));
    const mesh2 = new Mesh(bake(parts.map((point, index) => ({ ...point, geo: waving[order[index]] }))), strung.material);
    mesh2.add(flagPegs(parts.map(point => [point.at[0], point.at[1] + 0.105]), offsetX, y(offsetX), HALL_BOX.x1).mesh(false));
    return mesh2;
  });
  return { g: group };
}

/** In the order of the restaurant's campaigns (MOD.promo.levels). */
export const restaurantAds: Ad[] = [menuBoard(), lanternSigns(), ringLight(), critic(), magazines(), cookingShow(), gourmetGuide(), worldFlags()];

let time = 0;
/** Animates the campaigns that are up. */
export function updAds(dt: number) {
  time += dt;
  for (const ad of [...marketAds, ...restaurantAds]) if (ad.upd && ad.g.visible && ad.g.parent?.visible) ad.upd(dt, time);
}
