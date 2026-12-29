import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { loadCfg, saveCfg } from "./src/storage.js";
import landmarks from "./src/landmarks.json";
import { loadGLB } from "./src/glbLoader.js";
import {
  COLLIDER_HEIGHT,
  sweptOverlap,
  computePlayerHitbox,
} from "./src/collision.js";
const ui = document.querySelector("#ui");
function showFatalError(title, message) {
  const el = document.createElement("div");
  el.style.cssText =
    "position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#071329f5;color:#fff;font-family:system-ui,sans-serif;padding:24px;text-align:center";
  el.innerHTML = `<div style="max-width:420px;background:#0d1e38;border:1px solid #ffffff35;border-radius:16px;padding:24px"><h2 style="margin:0 0 10px;color:#ffd23b">${title}</h2><p style="margin:0 0 18px;line-height:1.5;color:#d6e2f2">${message}</p><button onclick="location.reload()" style="background:#ffd23b;color:#10192e;border:0;border-radius:8px;padding:12px 22px;font-weight:700;cursor:pointer">Reload Game</button></div>`;
  document.body.appendChild(el);
}
let R;
try {
  R = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.08;
  R.outputColorSpace = T.SRGBColorSpace;
} catch (err) {
  showFatalError(
    "Graphics Unavailable",
    "WebGL could not be initialized on this device or browser. Please enable hardware acceleration or try a modern browser.",
  );
  throw err;
}
const S = new T.Scene(),
  C = new T.PerspectiveCamera(50, 1, 0.1, 220);

document.body.prepend(R.domElement);
let contextLost = false;
let contextBanner = null;
R.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  contextLost = true;
  if (typeof clearInputs === "function") clearInputs();
  if (!contextBanner) {
    contextBanner = document.createElement("div");
    contextBanner.style.cssText =
      "position:fixed;inset:0;z-index:9998;display:grid;place-items:center;background:#071329e8;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:20px";
    contextBanner.innerHTML =
      '<div style="max-width:360px;background:#0d1e38;border:1px solid #ffd23b88;border-radius:14px;padding:20px"><h3 style="margin:0 0 8px;color:#ffd23b">Graphics Context Lost</h3><p style="margin:0 0 14px;color:#d6e2f2">Waiting for your device GPU to recover…</p><button onclick="location.reload()" style="background:#ffd23b;color:#10192e;border:0;border-radius:8px;padding:10px 18px;font-weight:700;cursor:pointer">Reload</button></div>';
    document.body.appendChild(contextBanner);
  }
});
R.domElement.addEventListener("webglcontextrestored", () => {
  contextLost = false;
  if (contextBanner) {
    contextBanner.remove();
    contextBanner = null;
  }
  if (typeof resize === "function") resize();
});
const cities = ["Lucknow", "Mumbai", "Delhi", "Kanpur"],
  zones = ["Hazratganj", "Marine Drive", "Rajpath", "Naveen Market"],
  local = ["लखनऊ", "मुंबई", "दिल्ली", "कानपुर"],
  navy = 0x142237,
  red = 0xed273c,
  white = 0xfffafa,
  yellow = 0xffbf18,
  blue = 0x008bff,
  glass = 0x193850,
  grey = 0x515765,
  black = 0x151923,
  pi = Math.PI;
let cfg = loadCfg();
const gl = R.getContext();
const rendererInfo = gl.getExtension("WEBGL_debug_renderer_info");
const software = rendererInfo && /swiftshader|llvmpipe/i.test(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL));
function save() {
  saveCfg(cfg);
}
let city = 0,
  bike = false,
  state = "home",
  hero,
  road,
  traffic = [],
  keys = {},
  drag,
  angle = -0.85,
  flash = [],
  arms = [],
  feet = [],
  t = 0,
  d = 0,
  x = 0,
  v = 0,
  remain,
  health,
  power,
  boost,
  miss,
  hits,
  score,
  ko,
  jump,
  vy,
  bounce,
  roll,
  slow,
  attack,
  cool,
  notice,
  until,
  prev,
  ctx,
  osc,
  gain;
const paints = [white, 0xffdf72, 0x84ecd5, 0xff8885],
  colors = [red, blue, 0x009780, 0xff7023],
  mats = {},
  cube = new T.BoxGeometry(),
  ball = software ? new T.IcosahedronGeometry(.5) : new T.SphereGeometry(0.5, 12, 10),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, software ? 8 : 16),
  round = new RoundedBoxGeometry(1, 1, 1, software ? 1 : 2, 0.12);
function put(p, o, a = 0, b = 0, c = 0) {
  p.add(o);
  o.position.set(a, b, c);
  return o;
}
function group(p, ...a) {
  return put(p, new T.Group(), ...a);
}
function box(p, col, x, y, z, w, h, l, g = cube) {
  let m = put(
    p,
    new T.Mesh(
      g,
      col.isMaterial
        ? col
        : (mats[col] ??= new T.MeshStandardMaterial({
            color: col,
            roughness: 0.68,
          })),
    ),
    x,
    y,
    z,
  );
  m.scale.set(w, h, l);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function batch(p, includeRounded = false) {
  let a = [];
  p.updateWorldMatrix(true, true);
  let inv = p.matrixWorld.clone().invert();
  for (let o of [...p.children])
    if (
      !o.isInstancedMesh &&
      o.isMesh &&
      !o.material.map &&
      !o.material.transparent &&
      (includeRounded || o.geometry !== round)
    ) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      let colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3)
        o.material.color.toArray(colors, i);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      a.push(g);
      p.remove(o);
    }
  if (a.length) {
    let m = put(p, new T.Mesh(mergeGeometries(a), vertex));
    m.castShadow = m.receiveShadow = true;
  }
}
const vertex = software ? new T.MeshLambertMaterial({vertexColors:true}) : new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.83,
  }),
  labels = {};
function sign(p, str, bg, fg, x, y, z, w, h, rot = 0) {
  let key = str + bg + fg;
  if (!labels[key]) {
    let a = document.createElement("canvas");
    a.width = 768;
    a.height = 192;
    let c = a.getContext("2d");
    c.fillStyle = bg;
    c.fillRect(0, 0, 768, 192);
    c.fillStyle = fg;
    c.font = "900 119px Arial, Nirmala UI";
    c.textAlign = "center";
    if (str === "108") {
      c.translate(384, 0);
      c.scale(2.75, 1);
      c.fillText(str, 0, 136, 250);
    } else c.fillText(str, 384, 136, 720);
    let map = new T.CanvasTexture(a);
    map.colorSpace = T.SRGBColorSpace;
    labels[key] = new T.MeshBasicMaterial({ map });
  }
  let m = box(p, labels[key], x, y, z, w, h, 0.025);
  m.rotation.y = rot;
  m.castShadow = false;
}

let sparks = 0,
  camSide = 0,
  lastHorn = 0;
const mist = new T.SpriteMaterial({
  opacity: 0.45,
  depthWrite: false,
});
let smoke = [],
  shards = [];
for (let i = 0; i < 42; i++) {
  if (i < 24) smoke.push(put(S, new T.Sprite(mist)));
  let o = box(
    S,
    new T.MeshBasicMaterial({ color: i % 2 ? yellow : 0xff6c16 }),
    0,
    0,
    0,
    0.045,
    0.045,
    0.31,
  );
  o.castShadow = false;
  shards.push(o);
}
const dust = new T.InstancedMesh(
  cube,
  new T.MeshBasicMaterial({
    color: 0xf1cea7,
    transparent: true,
    opacity: 0.52,
  }),
  14,
);
dust.frustumCulled = false;
S.add(dust);
function particles(run, dt) {
  let count = 0;
  for (let p of parts)
    for (let s of [-1, 1])
      for (let j = 0; j < 5; j++) {
        let z = p.position.z + 45 - j * 20 + d;
        if (
          z > 6 ||
          z < -45 ||
          p.userData.zone === 2 ||
          (s > 0 && (p.userData.zone === 3 || city === 1))
        )
          continue;
        for (let k = 0; k < 3 && count < 18; k++) {
          let o = smoke[count++],
            f = (t * 0.65 + k / 3) % 1;
          o.visible = true;
          o.scale.setScalar(0.24 + f * 0.64);
          o.position.set(
            pathX(d - z) -
              pathX(d) +
              s * 9.4 +
              0.35 +
              Math.sin(t * 5 + f * 3) * 0.09,
            1.83 + f * 1.2,
            z - d,
          );
        }
      }
  for (let i = count; i < 24; i++) {
    let o = smoke[i],
      f = (i / 6 + t * 3) % 1;
    o.visible = run && i >= 18 && (slow > 0 || jet > 0 || boost > 0);
    o.position.set(x + (i % 2 ? 1 : -1), 0.4 + f, -d + 3 + f * 5);
    o.scale.setScalar(0.4 + f * 1.2);
  }
  dust.visible = run && v > 12 && jump < 0.1 && !cfg.calm;
  if (dust.visible)
    for (let i = 0; i < 14; i++) {
      const f = (t * 2.8 + i / 14) % 1,
        size = (1 - f) * (0.09 + 0.14 * Math.abs(roll));
      dust.setMatrixAt(
        i,
        new T.Matrix4()
          .makeScale(size, size, size)
          .setPosition(
            x +
              (i % 2 ? 1 : -1) * (small() || bike ? 0.15 : 1) +
              f * Math.sin(i),
            0.12 + f * 0.52,
            -d + (small() || bike ? 1 : 2.4) + f * 3,
          ),
      );
    }
  dust.instanceMatrix.needsUpdate = true;
  sparks -= dt;
  shards.forEach((o, i) => {
    o.visible = run && sparks > 0;
    let f = 0.52 - sparks;
    o.position.set(
      x + side * (1.25 + Math.sin(i * 7) * 4 * f),
      0.42 + Math.abs(Math.cos(i)) * 6 * f,
      -d + f * ((i % 11) + 3),
    );
    o.rotation.y = Math.sin(i) * 0.8;
  });
  if (
    run &&
    ctx &&
    cfg.sound &&
    t - lastHorn > 5 &&
    traffic.some((o) => o.k === "bus" && Math.abs(o.pos - d) < 9)
  ) {
    lastHorn = t;
    burst("traffic");
  }
}
let arcade = false,
  jet = 0,
  spin = [],
  doors = [],
  crew = [],
  jets = [],
  ready = false,
  clocked = 0,
  finishAt = 0,
  side = 1;
const foliage = new T.MeshStandardMaterial({ flatShading: true });
const leaf = new T.DodecahedronGeometry(0.5),
  lit = new T.MeshBasicMaterial({ color: 0xffec9d });
function texture(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  let a = new T.CanvasTexture(c);
  a.colorSpace = T.SRGBColorSpace;
  return a;
}
const blueSky = texture(1800, 1000, c => {
  const gradient = c.createLinearGradient(0, 0, 0, 510);
  gradient.addColorStop(0, "#268be1");
  gradient.addColorStop(0.75, "#a0ddff");
  gradient.addColorStop(1, "#ffefd2");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1800, 1000);
  for (let i = 0; i < 21; i++) {
    const x = i * 563 % 1900 - 90, y = 24 + i * 173 % 344;
    for (let j = 0; j < 9; j++) {
      const radius = 16 + 32 * Math.sin(j * Math.PI / 9);
      const glow = c.createRadialGradient(x+j*22, y, 0, x+j*22, y, radius);
      glow.addColorStop(0, "#ffffffb0");
      glow.addColorStop(1, "#ffffff00");
      c.fillStyle = glow;
      c.fillRect(x+j*22-radius, y-radius, radius*2, radius*2);
    }
  }
});
const sky = texture(1800, 1000, (c) => {
  let g = c.createLinearGradient(0, 0, 0, 460);
  ["#754d86", "#d27382", "#ff9765", "#ffe898"].forEach((v, i) =>
    g.addColorStop(i / 3, v),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, 1800, 1000);
  for (let j = 0; j < 22; j++) {
    const x = (j * 397) % 1900,
      y = (j * 83) % 310;
    const haze = c.createRadialGradient(x, y, 0, x, y, 145);
    haze.addColorStop(0, "#ffdbac88");
    haze.addColorStop(1, "#ffb58800");
    c.save();
    c.translate(0, y * 0.75);
    c.scale(1, 0.25);
    c.fillStyle = haze;
    c.fillRect(x - 150, y - 150, 300, 300);
    c.restore();
  }
  for (let i = 0; i < 40; i++) {
    let x = (i * 497) % 1840,
      y = (i * 137) % 320;
    c.fillStyle = i % 2 ? "#ffcc9955" : "#ffc1aa42";
    c.beginPath();
    for (let j = 0; j < 9; j++)
      c.lineTo(
        x + j * 28,
        y - Math.sin(j * 0.39) * (15 + (i % 6) * 4) * (0.5 + Math.random()),
      );
    c.fill();
  }
  let glow = c.createRadialGradient(1070, 300, 25, 1070, 300, 300);
  glow.addColorStop(0, "#fffbc4");
  glow.addColorStop(1, "#ffc46500");
  c.fillStyle = glow;
  c.fillRect(0, 0, 1800, 800);
  for (let i = 0; i < 13; i++) {
    let x = 760 + i * 18,
      y = 147 + Math.sin(i * 3) * 29;
    c.strokeStyle = "#713d4a";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 7, y - 3);
    c.lineTo(x, y);
    c.lineTo(x + 7, y - 4);
    c.stroke();
  }
});
const halo = texture(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "white");
  g.addColorStop(0.27, "#ffffff99");
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const contact = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
  map: halo, color: 0x170e16, transparent: true, depthWrite: false,
}));
contact.rotation.order = "YXZ";
contact.rotation.x = -pi / 2;
S.add(contact);
mist.map = halo;
mist.needsUpdate = true;
function garland(p, x, y, z, vertical = false) {
  for (let j = 0; j <= 24; j++) {
    let u = j / 24;
    box(
      p,
      j % 3 ? 0xff8b05 : yellow,
      x + (vertical ? 0 : u * 8 - 4),
      y - 1.08 * Math.sin(pi * u),
      z + (vertical ? 8 * u - 4 : 0),
      0.4,
      0.39,
      0.4,
      leaf,
    );
  }
}
// Road-local lane coordinates are preserved for steering and collision tests.
const pathX = (u) => 14 * (1 - Math.cos(u / 46)) + 6 * Math.sin(u / 25),
  slope = (u) => (14 / 46) * Math.sin(u / 46) + 0.24 * Math.cos(u / 25);
function curveChunk(p) {
  let base = -p.position.z;
  function warp(o, z) {
    let u = z - o.position.z;
    if (o.userData.shared) {
      o.position.x += pathX(u);
    } else if (o.isInstancedMesh) {
      let m = new T.Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        m.elements[12] += pathX(u - m.elements[14]);
        o.setMatrixAt(i, m);
      }
    } else if (o.geometry && (o.material === vertex || o.material === tar)) {
      let a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++)
        a.setX(i, a.getX(i) + pathX(u - a.getZ(i)));
      o.geometry.computeBoundingSphere();
    } else if (o.isGroup && o.rotation.y === 0 && o.position.x === 0) {
      for (let child of o.children) warp(child, u);
    } else {
      o.position.x += pathX(u);
      o.rotation.y -= Math.atan(slope(u));
    }
  }
  for (let o of p.children) warp(o, base);
}
const asphalt = texture(768, 768, (c) => {
  let img = c.createImageData(768, 768);
  for (let i = 0; i < img.data.length; i += 4) {
    let x = (i / 4) % 768,
      y = Math.floor(i / 3072),
      n =
        Math.random() * 32 +
        57 +
        Math.sin(x * 0.065) * 3 +
        Math.sin(x * 0.009 + y * 0.023) * 4;
    img.data.set([n + 4, n, n + 2, 255], i);
  }
  c.putImageData(img, 0, 0);
  for (let i = 0; i < 3300; i++) {
    c.fillStyle = i % 2 ? "#ffffff16" : "#15081022";
    c.fillRect(
      Math.random() * 768,
      Math.random() * 768,
      1 + Math.random() * 2,
      Math.random() * 6,
    );
  }
  for (let i = 0; i < 8; i++) {
    let x = i * 96 + 40;
    c.fillStyle = "#190c1914";
    c.fillRect(x, 0, 21, 768);
  }
});
asphalt.wrapT = T.RepeatWrapping;
asphalt.repeat.y = 6;
asphalt.anisotropy = 4;
const tar = new T.MeshStandardMaterial({ map: asphalt, roughness: 0.55 });
function pave(p) {
  let g = new T.PlaneGeometry(17, 100, 1, 64);
  g.rotateX(-pi / 2);
  let m = put(p, new T.Mesh(g, tar), 0, -0.006, 0);
  m.receiveShadow = true;
}
const themes = [
  ["EKANA STADIUM", "SHAHEED PATH", "#200d16", "#ff5323"],
  ["LUCKNOW", "CITY OF NAWABS", "#741720", "#ffd860"],
  ["UP GOVT", "UTTAR PRADESH", "#ff982e", "#133969"],
  ["GREEN CORRIDOR", "GOMTI RIVERSIDE", "#ff982e", "#173e29"],
  ["CHIKANKARI", "लखनऊ   •   HANDCRAFTED", "#522756", "#ffdfa5"],
  ["TUNDAY KEBAB", "अवधी स्वाद", "#891927", "#fff0bd"],
  ["KULFI", "मलाई कुल्फी", "#075669", "#ffda7b"],
  ["CHAAT", "लखनऊ की चाट", "#b42818", "#ffe852"],
  ["LUCKNOW METRO", "लखनऊ मेट्रो", "#083d58", "#e8f3ed"],
];
let bag = [],
  adMaps = [];
function poster() {
  if (!bag.length) {
    bag = themes.map((_, i) => i);
    for (let i = 8; i; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  let id = bag.pop(),
    [name, tag, bg, ink] = themes[id],
    lotus = id === 2 || id === 3;
  return (adMaps[id] ??= new T.MeshBasicMaterial({
    map: texture(1024, 320, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, 320);
      if (lotus) {
        c.fillStyle = "#fff9e9";
        c.fillRect(0, 56, 1024, 211);
        c.fillStyle = "#167044";
        c.fillRect(0, 267, 1024, 53);
        c.save();
        c.translate(166, 230);
        for (let i = -2; i <= 2; i++) {
          c.save();
          c.rotate(i * 0.59);
          c.fillStyle = "#ff8921";
          c.strokeStyle = "#174b37";
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(-74, -66, 0, -151);
          c.quadraticCurveTo(74, -66, 0, 0);
          c.fill();
          c.stroke();
          c.restore();
        }
        c.restore();
      } else {
        c.fillStyle = ink + "30";
        for (let i = 0; i < 25; i++) {
          c.beginPath();
          c.moveTo(i * 52, 0);
          c.lineTo(i * 52 - 145, 320);
          c.lineTo(i * 52 - 128, 320);
          c.fill();
        }
        c.strokeStyle = ink;
        c.lineWidth = 7;
        c.strokeRect(14, 14, 996, 292);
      }
      c.textAlign = "center";
      c.fillStyle = ink;
      c.font = "1000 135px Impact,Arial Black,Arial";
      c.fillText(name, lotus ? 655 : 512, lotus ? 182 : 175, lotus ? 655 : 932);
      c.font = "bold 56px Nirmala UI, Arial";
      c.fillText(tag, lotus ? 655 : 512, lotus ? 247 : 263, 680);
    }),
  }));
}
function advertising(p) {
  let n = -p.position.z / 100;
  for (let s of [-1, 1]) {
    let z = s < 0 ? 24 : -10;
    if (n === 0) z = s < 0 ? -21 : -29;
    let h = 7.9 + (n % 2) * 1.1;
    let a = group(p, s * 9.54, h, z);
    a.rotation.y = -s * 0.49;
    box(a, navy, 0, 0, 0, 7.7, 2.61, 0.26);
    box(a, poster(), 0, 0, 0.15, 7.48, 2.36, 0.04);
    for (let x of [-2, 2]) box(a, black, x, -1.7, -0.11, 0.16, 2.8, 0.17);
    box(a, grey, s * 1.52, -h / 2, -0.3, 0.24, h, 0.24);
  }
  if (n % 3 === 2) {
    for (let s of [-1, 1]) {
      if (s > 0 && p.userData.zone === 3) continue;
      let a = group(p, s * 12.12, 7.06, s * 28);
      a.rotation.y = -s * 1.14;
      box(a, black, 0, 0, 0, 9, 3, 0.23);
      box(a, poster(), 0, 0, 0.13, 8.77, 2.77, 0.04);
    }
  }
  if (n % 2 === 1 && n !== 13 && n < 25) {
    let a = group(p, 0.001, 7.3, 1);
    for (let s of [-1, 1]) box(a, grey, s * 8.42, -3.62, 0, 0.25, 7.4, 0.28);
    box(a, navy, 0, 0, 0, 17.2, 2.8, 0.36);
    for (let s of [-1, 1]) box(a, poster(), 4.2 * s, 0, 0.21, 8.27, 2.56, 0.04);
  }
}
let waves = [],
  pulse = 0;
for (let i = 0; i < 3; i++) {
  let m = put(
    S,
    new T.Mesh(
      new T.RingGeometry(0.955, 1, 100),
      new T.MeshBasicMaterial({
        color: i === 1 ? 0xff3537 : 0x4deeff,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    ),
  );
  m.rotation.x = -pi / 2;
  waves.push(m);
}
function shock() {
  loadTime = 0;
  pulse = 0.88;
  slow = 0;
  v = Math.max(v + 24, 61);
  let count = 0;
  for (let o of traffic) {
    let dz = o.pos - d;
    if (
      o.done ||
      dz < -4 ||
      dz > (member() === 8 ? 92 : 64) ||
      ["ramp", "kit", "can", "cow", "breaker", "hole", "puddle"].includes(
        o.k,
      ) ||
      Math.abs(x - o.x) > o.w + (member() === 8 ? 7 : 3.4)
    )
      continue;
    o.done = true;
    o.blast = 0.75;
    o.direction = o.x === x ? (x > 0 ? -1 : 1) : Math.sign(o.x - x);
    count++;
  }
  toast(count ? "CLEAR!  ×" + count : "SIREN-NITRO!");
}
function ripple() {
  waves.forEach((m, i) => {
    let a = 0.88 - pulse - 0.082 * i;
    m.visible = pulse > 0 && a > 0 && a < 0.61 && state === "play" && !cfg.calm;
    m.position.set(x, 0.24 + i * 0.22, -d - a * 26);
    m.scale.set(2 + a * 24, 2 + a * 36, 1);
    m.material.opacity = Math.max(0, 0.92 - 1.5 * a);
  });
}

const tabs = ["Driver", "Police", "Security", "Medical", "Core", "Rescue"];
const catalog = [
  ["108 Driver", "Balanced speed and steering", "66636"],
  ["Chacha Turbo", "Longer, stronger nitro bursts", "75544"],
  ["Raju Rapid", "Quick starts and rapid kicks", "99628"],
  ["Lady Driver", "Responsive steering and drift recovery", "86449"],
  ["Auto Wala", "Extra clearance in narrow gaps", "75539"],
  ["Constable", "Balanced patrol and close combat", "77726"],
  ["Lady Constable", "Nimble turns and faster kicks", "89639"],
  ["Traffic Police", "Traffic yields twice as fast", "66547"],
  ["Inspector", "Wider, longer siren shockwave", "66835"],
  ["Home Guard", "Extended kick and punch reach", "68736"],
  ["Security Guard", "Reliable punch and recovery", "65825"],
  ["Hospital Guard", "Break through barricades at half damage", "65745"],
  ["Lady Security", "Rapid punch combinations", "76928"],
  ["Gate Guard", "Opens checkpoint barriers ahead", "75637"],
  ["Bouncer", "Maximum knockback and double punch reward", "58923"],
  ["Paramedic", "Restores stability while driving", "65586"],
  ["Dr Simran", "Fastest stability recovery", "65497"],
  ["Doctor", "Reduces all stability damage", "54385"],
  ["Nurse", "Extra stability and steady healing", "65488"],
  ["Ward Boy", "Fast stretcher loading and handoff", "87667"],
  ["108 Voxel Van", "Balanced city response", "666656", 0],
  ["Force ICU Cruiser", "Heavy armour and intensive care", "535994", 150],
  ["Turbo Trauma Rig", "Top speed and high-output nitro", "985339", 250],
  ["Monsoon Rescue", "Raised chassis ignores puddle slowdown", "656856", 175],
  ["Offroad 4x4", "Smooth landings and pothole protection", "667847", 225],
  ["E-Ambulance", "Compact body for tight gaps", "688356", 125],
  ["Bike Ambulance", "Agile cornering with reduced stability", "899237", 200],
].map(([name, ability, stats, cost = 0], i) => ({
  name,
  ability,
  stats: [...stats].map(Number),
  cost,
  tab: i < 20 ? Math.floor(i / 5) : i < 23 ? 4 : 5,
}));
cfg.driver ??= 0;
cfg.member ??= 15;
cfg.vehicle ??= 20;
cfg.owned ??= [20];
const drive = () => cfg.driver,
  member = () => cfg.member,
  van = () => cfg.vehicle,
  small = () => !bike && van() === 26;
const stats = () => catalog[van()].stats;
let loadTime = 0,
  steering = 0;
const cap = () =>
  bike ? 100 : (small() ? 75 : 100) + (member() === 18 ? 15 : 0);
function injury(n) {
  health -= n * (member() === 17 ? 0.65 : 1) * (1 + (6 - stats()[3]) * 0.085);
}
const shirts = [
  0xe2b271,
  0x994235,
  0x222333,
  white,
  0x91a7bb,
  0xc69560,
  0xbd8950,
  white,
  0xd6a667,
  0xb18c53,
  0x154bb2,
  0xadb6bc,
  0x255193,
  0x23395b,
  0x1e222c,
  white,
  white,
  white,
  white,
  0x236ba9,
];
const cachedRig = new Map();
function person(id, lite = false) {
  let key = id + (lite ? 30 : 0);
  if (cachedRig.has(key)) return cachedRig.get(key).clone();
  let root = new T.Group(),
    shirt = shirts[id],
    skin = [0xd78c59, 0xa55b37, 0xc67d4c, 0xe69a67][id % 4],
    hair = id === 1 ? 0x756961 : 0x211925,
    med = id >= 15,
    pol = id >= 5 && id < 10,
    fem = [3, 6, 12, 16, 18].includes(id),
    pants = pol && id !== 7 ? shirt : id === 18 || id === 16 ? white : navy,
    trim = med || id === 3 || id === 2 ? red : yellow;
  let body = group(root, 0, 1, 0),
    head = group(body, 0, 0.59, 0);
  root.name = catalog[id].name;
  root.userData.role = id;
  root.scale.set(
    id === 14 ? 1.23 : fem ? 0.93 : 1,
    id === 1 ? 0.94 : id === 14 ? 1.08 : 1,
    1,
  );
  function b(p, c, x, y, z, w, h, l) {
    return box(p, c, x, y, z, w, h, l);
  }
  b(body, shirt, 0, 0.27, 0, 0.51, 0.55, 0.31);
  b(body, shirt, 0, 0.495, 0, 0.59, 0.115, 0.32);
  b(body, black, 0, 0.018, 0, 0.525, 0.082, 0.34);
  b(body, 0xd9ac65, 0, 0.018, 0.185, 0.105, 0.056, 0.026);
  b(head, skin, 0, 0.187, 0, 0.403, 0.407, 0.361);
  b(head, skin, 0, -0.014, 0, 0.243, 0.118, 0.216);
  b(head, skin, 0, 0.011, 0.013, 0.32, 0.091, 0.314);
  b(head, hair, 0, 0.397, -0.02, 0.444, 0.122, 0.405);
  b(head, hair, 0, 0.278, -0.16, 0.428, 0.207, 0.108);
  let hat = [
    navy,
    0x8d3a27,
    red,
    navy,
    0,
    navy,
    navy,
    white,
    0xc89963,
    0xc29c6b,
    navy,
    grey,
    navy,
    navy,
    0,
    navy,
    0,
    0,
    white,
    0,
  ][id];
  if (hat) {
    b(head, hat, 0, 0.444, 0, 0.48, 0.119, 0.437);
    b(head, hat, 0, 0.522, 0, 0.372, 0.052, 0.331);
    if (id !== 1)
      b(head, id === 18 ? white : navy, 0, 0.389, 0.191, 0.428, 0.036, 0.222);
    else
      for (let i = 0; i < 3; i++)
        b(
          head,
          i === 1 ? 0x4f7449 : 0xb7844f,
          0,
          0.421 + i * 0.052,
          0.178,
          0.467 - i * 0.051,
          0.061,
          0.133,
        ).rotation.z = (i - 1) * 0.2;
    if (med || id === 3) cross(head, 0, 0.462, 0.224, 0.094, red);
    else b(head, yellow, 0, 0.46, 0.23, 0.061, 0.071, 0.02);
  }
  for (let s of [-1, 1]) {
    b(head, skin, s * 0.209, 0.156, 0, 0.045, 0.094, 0.094);
    b(head, hair, s * 0.185, 0.32, 0.097, 0.051, 0.131, 0.193);
    b(head, white, s * 0.091, 0.205, 0.185, 0.099, 0.048, 0.019);
    b(head, 0x19151e, s * 0.083, 0.205, 0.199, 0.047, 0.055, 0.018);
    b(head, hair, s * 0.094, 0.267, 0.191, 0.119, 0.021, 0.018).rotation.z =
      s * 0.08;
    if (fem) b(head, hair, s * 0.182, 0.073, -0.144, 0.125, 0.484, 0.175);
    if (!lite) {
      b(head, white, s * 0.079, 0.216, 0.212, 0.012, 0.013, 0.009);
      b(body, navy, s * 0.2, 0.563, 0, 0.136, 0.026, 0.13);
      b(body, shirt, s * 0.136, 0.349, 0.166, 0.143, 0.137, 0.031);
      b(body, trim, s * 0.136, 0.408, 0.187, 0.136, 0.022, 0.012);
      b(body, black, s * 0.203, 0.035, 0.178, 0.075, 0.147, 0.072);
      b(body, shirt, s * 0.069, 0.494, 0.179, 0.091, 0.128, 0.035).rotation.z =
        -s * 0.45;
    }
  }
  b(head, 0xb36b47, 0, 0.14, 0.195, 0.049, 0.057, 0.044);
  b(head, 0x772f26, 0, 0.076, 0.187, 0.119, 0.019, 0.023);
  if ([0, 1, 5, 8, 9, 17].includes(id))
    for (let s of [-1, 1])
      b(head, hair, s * 0.055, 0.104, 0.209, 0.125, 0.029, 0.028).rotation.z =
        -s * 0.14;
  if (id === 14 || id === 1)
    b(head, hair, 0, 0.017, 0.148, 0.332, 0.081, 0.087);
  if (id === 1 || id === 17)
    for (let s of [-1, 1])
      for (let y of [0.163, 0.244])
        b(head, black, s * 0.093, y, 0.211, 0.156, 0.012, 0.016);
  if (!lite) {
    for (let i = 0; i < 4; i++)
      b(body, yellow, 0, 0.119 + i * 0.094, 0.165, 0.019, 0.019, 0.023);
    if (med || id === 3) {
      cross(body, 0.137, 0.345, 0.197, 0.095);
      if (id !== 19) {
        b(body, navy, 0, 0.28, 0.215, 0.056, 0.724, 0.038).rotation.z = -0.676;
        b(body, red, -0.184, 0.021, 0.249, 0.265, 0.179, 0.14);
        cross(body, -0.184, 0.02, 0.33, 0.115, white);
      }
    }
    if (id === 7 || id === 2 || id === 4)
      for (let s of [-1, 1])
        b(
          body,
          id === 7 ? yellow : red,
          s * 0.161,
          0.307,
          0.191,
          0.065,
          0.44,
          0.029,
        ).rotation.z = s * 0.25;
    if (id === 4)
      for (let j = 0; j < 6; j++)
        b(
          body,
          j % 2 ? white : red,
          0.159,
          0.51 - j * 0.084,
          0.214,
          0.123,
          0.084,
          0.04,
        );
    if (id === 19 || id === 11 || id === 12 || id === 13) {
      b(body, white, 0, 0.245, 0.19, 0.114, 0.152, 0.021);
      b(body, blue, 0, 0.267, 0.207, 0.071, 0.066, 0.013);
    }
    if (pol || id === 10 || id === 13) {
      b(body, black, -0.127, 0.299, 0.205, 0.11, 0.157, 0.069);
      b(body, black, -0.165, 0.453, 0.211, 0.019, 0.156, 0.02);
    }
  }
  for (let s of [-1, 1]) {
    let arm = group(body, s * 0.344, 0.477, 0),
      leg = group(root, s * 0.139, 0.965, 0);
    b(arm, shirt, 0, -0.115, 0, 0.175, 0.328, 0.251);
    b(arm, trim, 0, -0.244, 0, 0.181, 0.033, 0.258);
    b(arm, skin, 0, -0.409, 0.01, 0.139, 0.293, 0.172);
    b(arm, skin, 0, -0.59, 0.029, 0.156, 0.157, 0.19);
    if (s === 1) b(arm, black, 0, -0.51, 0.015, 0.154, 0.043, 0.185);
    b(leg, pants, 0, -0.231, 0, 0.239, 0.483, 0.288);
    b(leg, pants, 0, -0.625, 0, 0.203, 0.444, 0.235);
    b(leg, black, 0, -0.886, 0.059, 0.211, 0.157, 0.357);
    if (!lite) b(leg, grey, 0, -0.958, 0.059, 0.214, 0.031, 0.36);
    batch(arm);
    batch(leg);
  }
  batch(head);
  batch(body);
  root.traverse((o) => {
    if (o.isMesh) o.userData.shared = true;
  });
  cachedRig.set(key, root);
  return root.clone();
}
function pose(r, mode, time, hand = 1) {
  let [body, l, rgt] = r.children,
    [head, a, b] = body.children;
  let f = Math.sin(time * (mode === "run" ? 13 : 7)),
    walk = mode === "walk" || mode === "run",
    seated = mode === "driving";
  body.position.y =
    1 + (walk ? 0.04 * Math.abs(f) : 0.009 * Math.sin(time * 3));
  body.rotation.set(
    mode === "run" ? 0.22 : mode === "knockback" ? -0.55 : seated ? 0.13 : 0,
    0,
    mode === "lean-out" ? -hand * 0.51 : 0,
  );
  head.rotation.y = Math.sin(time * 1.9) * 0.12;
  for (let s of [-1, 1]) {
    let arm = s < 0 ? a : b,
      leg = s < 0 ? l : rgt;
    arm.rotation.set(seated ? -1.18 : walk ? s * f * 0.77 : 0, 0, s * 0.088);
    leg.rotation.set(
      seated ? -1.39 : walk ? -s * f * (mode === "run" ? 1 : 0.52) : 0,
      0,
      s * 0.034,
    );
    if (mode === "knockback") arm.rotation.z = s * 1.3;
    if (s === hand) {
      if (mode === "wave")
        arm.rotation.z = s * (2.47 + 0.27 * Math.cos(time * 8));
      if (mode === "kick") leg.rotation.z = s * (1.55 + 0.13 * f);
      if (mode === "punch") arm.rotation.z = s * (1.57 + 0.11 * f);
      if (mode === "lean-out") arm.rotation.z = s * 0.95;
    }
  }
}

let live;
function fleet(id) {
  let p = new T.Group(),
    body = group(p),
    wheels = [],
    lamps = [],
    flames = [],
    panels = [];
  let moto = id === 26,
    high = id === 23 || id === 24,
    icu = id === 21,
    turbo = id === 22,
    ev = id === 25;
  let base = [
      paints[cfg.paint],
      white,
      0x22232b,
      0xff6d12,
      0x42622b,
      white,
      red,
    ][id - 20],
    band = [
      colors[cfg.stripe],
      0x1962d2,
      yellow,
      white,
      white,
      0x16ab56,
      white,
    ][id - 20];
  p.name = catalog[id].name;
  let lift = high ? 0.36 : 0,
    rad = high ? 0.72 : moto ? 0.447 : 0.498;
  body.position.y = lift;
  p.scale.set(
    ev ? 0.79 : icu ? 1.1 : 1,
    turbo ? 0.81 : icu ? 1.1 : 1,
    ev ? 0.79 : icu ? 1.1 : 1,
  );
  function b(c, x, y, z, w, h, l) {
    return box(body, c, x, y, z, w, h, l);
  }
  function tire(x, z) {
    let a = group(p, x, rad, z);
    wheels.push(a);
    for (let [c, size, w] of [
      [black, 2, 0.375],
      [grey, 1.41, 0.406],
      [band, 1.13, 0.422],
      [black, 0.78, 0.44],
      [0xaab5c3, 0.5, 0.46],
    ])
      box(a, c, 0, 0, 0, rad * size, w, rad * size, cyl).rotation.z = pi / 2;
    for (let i = 0; i < 16; i++) {
      let u = (i * pi) / 8;
      box(
        a,
        0x24252c,
        0,
        Math.cos(u) * rad,
        Math.sin(u) * rad,
        0.398,
        0.079,
        rad * 0.314,
      ).rotation.x = u;
    }
    for (let i = 0; i < 6; i++) {
      let u = (i * pi) / 3;
      box(
        a,
        white,
        0,
        0.28 * rad * Math.cos(u),
        0.28 * rad * Math.sin(u),
        0.456,
        0.051,
        0.051,
      );
    }
    batch(a);
  }
  for (let s of [-1, 1]) {
    if (moto) tire(0, s * 1.14);
    else for (let z of [-1.98, 1.79]) tire(s * 1.18, z);
    let X = moto ? 0.251 : 0.49,
      Y = moto ? 1.62 : 3.075,
      Z = moto ? 1.357 : -1.13;
    let light = new T.MeshBasicMaterial({ color: s === 1 ? blue : red });
    lamps.push({ light, s });
    box(body, light, s * X, Y, Z, X * 1.91, 0.175, 0.398, round);
    let glow = put(
      body,
      new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      ),
      s * X,
      Y + 0.096,
      Z + 0.208,
    );
    glow.scale.set(1.33, 0.82, 1);
    glow.material.color = light.color;
    let flame = group(
      body,
      s * (moto ? 0.29 : 0.824),
      moto ? 0.47 : 0.41,
      moto ? 1.47 : 2.99,
    );
    flames.push(flame);
    for (let i = 0; i < 10; i++) {
      let f = i / 10;
      put(
        flame,
        new T.Sprite(
          new T.SpriteMaterial({
            map: halo,
            depthWrite: false,
            blending: T.AdditiveBlending,
            color: i < 6 ? 0x27bcff : 0xff7d24,
          }),
        ),
        0,
        0,
        0.06 + i * 0.15,
      ).scale.setScalar(1 - f * 0.74);
    }
  }
  if (moto) {
    b(black, 0, 0.779, 0, 0.56, 0.41, 2.52);
    b(red, 0, 0.914, -0.77, 0.803, 0.684, 1.06);
    b(black, 0, 1.003, 0.279, 0.687, 0.155, 1.36);
    b(white, 0, 1.18, 1.397, 1.01, 0.712, 0.547);
    cross(body, 0, 1.191, 1.688, 0.47);
    b(red, 0, 1.52, 1.393, 1.038, 0.086, 0.575);
    b(glass, 0, 1.377, -1.134, 0.677, 0.445, 0.188).rotation.x = -0.37;
    b(0xfff8be, 0, 0.99, -1.318, 0.57, 0.224, 0.061);
    b(black, 0, 1.274, -0.863, 1.31, 0.079, 0.087);
    for (let s of [-1, 1]) {
      b(white, s * 0.474, 0.778, 0.899, 0.38, 0.559, 0.778);
      b(red, s * 0.474, 0.778, 1.299, 0.265, 0.303, 0.045);
      cross(body, s * 0.474, 0.778, 1.329, 0.215, white);
      b(grey, s * 0.264, 0.727, -1.096, 0.094, 0.866, 0.103).rotation.x = 0.25;
      b(grey, s * 0.29, 0.47, 1.214, 0.181, 0.178, 0.584);
    }
  } else {
    b(black, 0, 0.618, -0.1, 2.27, 0.511, 5.842);
    b(base, 0, 1.008, -0.125, 2.51, 0.958, 5.821);
    b(base, 0, 1.904, 1.624, 2.5, 1.857, 2.291);
    b(base, 0, 2.825, 0.348, 2.528, 0.231, 4.961);
    b(base, 0, 2.969, 0.357, 2.305, 0.073, 4.621);
    b(base, 0, 1.402, -2.762, 2.365, 0.231, 0.716);
    b(base, 0, 1.58, -2.746, 2.212, 0.149, 0.563);
    b(black, 0, 1.009, -3.079, 1.258, 0.62, 0.12);
    for (let j = 0; j < 4; j++)
      b(grey, 0, 0.812 + j * 0.13, -3.16, 1.09, 0.04, 0.051);
    b(black, 0, 0.527, -3.066, 2.614, 0.254, 0.27);
    sign(
      body,
      "UP 32 • 108",
      "#fcbd17",
      "black",
      0,
      0.554,
      -3.22,
      0.723,
      0.174,
      pi,
    );
    b(band, 0, 1.664, -2.775, 0.447, 0.022, 0.134);
    b(band, 0, 1.664, -2.775, 0.124, 0.024, 0.427);
    let windshield = new T.MeshStandardMaterial({
      color: 0x426388,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    box(body, windshield, 0, 2.136, -2.406, 2.278, 1.274, 0.034).rotation.x =
      0.445;
    b(black, 0, 1.645, -2.557, 2.321, 0.144, 0.326);
    for (let s of [-1, 1]) {
      b(base, s * 1.17, 2.13, -2.414, 0.147, 1.339, 0.167).rotation.x = 0.445;
      b(base, s * 1.171, 2.123, -1.211, 0.159, 1.294, 0.194);
      b(black, s * 1.386, 1.981, -2.125, 0.197, 0.357, 0.223);
      b(black, s * 1.31, 1.888, -2.114, 0.275, 0.074, 0.09);
      b(black, s * 0.919, 1.098, -3.069, 0.593, 0.404, 0.133);
      for (let j of [-1, 1])
        b(0xfff9cf, s * 0.916 + j * 0.123, 1.113, -3.146, 0.201, 0.229, 0.065);
      b(yellow, s * 0.96, 0.533, -3.214, 0.258, 0.097, 0.043);
      b(band, s * 1.261, 1.168, -0.073, 0.039, 0.225, 5.512);
      b(band, s * 1.261, 2.768, 0.343, 0.04, 0.093, 4.96);
      b(black, s * 1.253, 0.556, -0.062, 0.12, 0.124, 5.78);
      b(glass, s * 1.258, 2.192, 1.633, 0.047, 0.781, 1.878);
      for (let j = 0; j < 7; j++)
        b(
          band,
          s * 1.289,
          0.737 + j * 0.133,
          0.648 + j * 0.219,
          0.043,
          0.162,
          0.338,
        );
      let panel = group(body, s * 1.301, 0, -0.344);
      panels.push(panel);
      box(panel, base, 0, 1.728, 0, 0.057, 2.103, 1.57);
      box(panel, glass, s * 0.039, 2.173, 0, 0.049, 0.769, 1.295);
      box(panel, black, s * 0.039, 1.53, -0.542, 0.056, 0.1, 0.31);
      box(panel, band, s * 0.037, 1.169, 0, 0.065, 0.24, 1.57);
      sign(
        panel,
        "108",
        "#152233",
        "white",
        s * 0.077,
        2.179,
        0,
        1.204,
        0.611,
        (s * pi) / 2,
      );
      sign(
        body,
        ["AMBULANCE", "RESCUE", "एम्बुलेंस"][cfg.decal],
        turbo ? "#f8bc28" : "#ffffff",
        turbo ? "#181822" : "#ab1423",
        s * 1.29,
        1.59,
        1.61,
        2.08,
        0.36,
        (s * pi) / 2,
      );
      b(black, s * 0.562, 1.624, 2.787, 1.101, 2.257, 0.059);
      b(base, s * 0.562, 1.624, 2.826, 1.067, 2.209, 0.057);
      b(glass, s * 0.56, 2.09, 2.874, 0.899, 0.908, 0.059);
      b(black, s * 0.193, 0.962, 2.882, 0.269, 0.071, 0.049);
      for (let i = 0; i < 3; i++)
        b(
          [red, yellow, red][i],
          s * 1.19,
          0.869 + i * 0.243,
          2.839,
          0.154,
          0.219,
          0.084,
        );
      for (let i of [0.862, 2.257])
        b(grey, s * 1.021, i, 2.897, 0.145, 0.095, 0.062);
      b(black, s * 0.828, 0.407, 2.89, 0.294, 0.223, 0.461);
      for (let z of [-1.98, 1.79])
        for (let j = 0; j < 9; j++) {
          let u = (j * pi) / 8;
          b(
            black,
            s * 1.285,
            rad - lift + (rad + 0.093) * Math.sin(u),
            z + (rad + 0.093) * Math.cos(u),
            0.157,
            0.109,
            rad * 0.54,
          ).rotation.x = -u;
        }
    }
    b(black, 0, 0.529, 2.871, 2.612, 0.199, 0.256);
    sign(
      body,
      "AMBULANCE",
      turbo ? "#fbc222" : icu ? "#2056c4" : ev ? "#148855" : "#d72730",
      turbo ? "black" : "white",
      0,
      1.398,
      2.929,
      2.199,
      0.381,
    );
    sign(
      body,
      "UP 32 EM 108",
      "#ffcf30",
      "black",
      0,
      0.719,
      2.892,
      0.87,
      0.181,
    );
    cross(body, -0.554, 2.09, 2.928, 0.512, white);
    sign(body, "108", "#142237", "white", 0.556, 2.09, 2.93, 0.831, 0.52);
    if (icu) {
      b(white, 0, 3.25, 1.077, 1.884, 0.542, 1.886);
      for (let i = 0; i < 5; i++)
        b(grey, 0, 3.091 + i * 0.078, 0.119, 1.59, 0.039, 0.089);
    }
    if (turbo) {
      for (let s of [-1, 1]) {
        b(black, s * 0.91, 3.221, 2.48, 0.126, 0.54, 0.26);
        b(yellow, s * 1.31, 3.46, 2.48, 0.119, 0.38, 0.697);
        b(yellow, s * 0.223, 3.026, 0.35, 0.232, 0.038, 4.497);
      }
      b(black, 0, 3.467, 2.48, 2.629, 0.137, 0.581);
    }
    if (high) {
      b(black, 0, 3.146, 0.76, 2.56, 0.16, 2.667);
      for (let j = -3; j <= 3; j++)
        b(white, j * 0.31, 3.307, -0.547, 0.23, 0.24, 0.208);
      for (let s of [-1, 1])
        b(black, s * 0.778, 1.013, -3.3, 0.107, 0.96, 0.147);
      b(black, 0, 1.419, -3.3, 1.711, 0.1, 0.15);
    }
  }

  if (!moto) {
    for (let s of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        b(black, s * 1.253, 0.787, 0.831 + j * 0.175, 0.055, 0.094, 0.12);
      for (let j = 0; j < 4; j++)
        b(0x687282, s * 1.228, 1.825 + j * 0.092, -1.176, 0.125, 0.043, 0.116);
      for (let j = 0; j < 5; j++)
        b(0x858ea1, s * (0.19 + j * 0.192), 2.992, 0.698, 0.042, 0.065, 2.441);
      for (let j = 0; j < 2; j++)
        b(0x7c8093, s * 1.046, 1.07 + j * 1.23, 2.894, 0.123, 0.113, 0.08);
      b(0x97a4b4, s * 0.914, 0.662, -3.032, 0.45, 0.074, 0.119);
      b(black, s * 0.652, 1.746, -2.643, 0.875, 0.042, 0.043).rotation.z =
        -0.093;
      b(band, s * 1.121, 1.48, -2.77, 0.086, 0.096, 0.663);
      b(band, s * 0.967, 2.865, 2.806, 0.319, 0.132, 0.125);
      if (high) {
        b(black, s * 1.318, 0.461, -0.113, 0.275, 0.184, 2.1);
        for (let j = -3; j <= 3; j++)
          b(grey, s * 1.32, 0.562, j * 0.24, 0.258, 0.026, 0.121);
      }
      if (turbo)
        for (let j = 0; j < 5; j++)
          b(black, s * 0.75, 1.674, -2.545 - j * 0.092, 0.46, 0.068, 0.04);
    }
  } else {
    for (let s of [-1, 1]) {
      b(black, s * 0.423, 0.937, -0.586, 0.113, 0.46, 0.826);
      b(red, s * 0.48, 0.94, -0.595, 0.075, 0.311, 0.649);
      b(white, s * 0.526, 0.943, -0.6, 0.035, 0.259, 0.084);
      b(white, s * 0.526, 0.943, -0.6, 0.035, 0.082, 0.25);
      b(grey, s * 0.501, 1.427, -0.862, 0.053, 0.343, 0.055);
      b(black, s * 0.54, 1.598, -0.866, 0.227, 0.153, 0.083);
      b(white, s * 0.527, 0.771, 1.341, 0.128, 0.035, 0.025);
      b(white, s * 0.527, 0.771, 1.341, 0.035, 0.128, 0.025);
      b(black, s * 0.347, 0.465, 0.123, 0.245, 0.084, 0.578);
    }
    b(black, 0, 1.076, -1.338, 0.696, 0.299, 0.077);
    for (let s of [-1, 1])
      b(0xffecb1, s * 0.164, 1.08, -1.39, 0.26, 0.164, 0.035);
  }
  let driver = put(
      body,
      person(drive()),
      moto ? 0 : 0.611,
      moto ? 0.382 : 0.482,
      moto ? -0.368 : -1.689,
    ),
    mate = put(
      body,
      person(member()),
      0,
      moto ? 0.384 : 0.53,
      moto ? 0.522 : -0.328,
    );
  driver.rotation.y = pi;
  driver.scale.multiplyScalar(moto ? 0.764 : 0.963);
  mate.scale.multiplyScalar(moto ? 0.717 : 0.94);
  batch(body);
  function animate(time, action = 0, turn = 1, dist = 0, preview = false) {
    pose(driver, "driving", time);
    let acting = action > 0;
    mate.rotation.y = acting ? turn * 1.03 : pi;
    mate.position.x = acting ? turn * (moto ? 0.418 : 1.45) : moto ? 0 : -0.54;
    mate.position.z = moto ? 0.522 : acting ? -0.328 : -1.58;
    mate.visible = true;
    pose(
      mate,
      acting
        ? action === 1
          ? "punch"
          : action === 2
            ? "kick"
            : "lean-out"
        : "driving",
      time,
      turn,
    );
    for (let i = 0; i < 2; i++) {
      let s = i * 2 - 1;
      if (!moto)
        panels[i].position.z +=
          ((acting && s === turn ? 1.322 : -0.344) - panels[i].position.z) *
          0.53;
      flames[i].visible =
        !preview && state === "play" && (boost > 0 || jet > 0);
      flames[i].scale.z = 0.8 + Math.sin(time * 57) * 0.177;
      let { light } = lamps[i];
      light.color.set(
        cfg.calm || Math.sin(time * 13) * s > 0
          ? s === 1
            ? [blue, red, yellow][cfg.lights]
            : [red, blue, yellow][cfg.lights]
          : 0x303448,
      );
    }
    for (let w of wheels) w.rotation.x = -dist / rad;
    body.position.y = lift + (preview ? 0 : bounce * Math.cos(28 * time));
  }
  return { p, body, driver, mate, wheels, panels, animate };
}

function personnel(p, zone) {
  for (let s of [-1, 1]) {
    if (s > 0 && zone === 3) continue;
    for (let i = 0; i < 8; i += cfg.quality ? 1 : 2) {
      let m = put(
        p,
        person(5 + ((i * 3 + s + 16) % 15), true),
        s * (8.99 + Math.random() * 0.32),
        0.17,
        42 - i * 12.2,
      );
      m.rotation.y = -s * (0.34 + Math.random() * 0.93);
      m.scale.setScalar(0.93 + 0.18 * Math.random());
    }
  }
}
function ornament(p, zone) {
  if (zone === 2) return;
  let a = group(p);
  for (let s of [-1, 1]) {
    if (s > 0 && zone === 3) continue;
    for (let i = 0; i < 10; i++) {
      let z = 45 - i * 10;
      for (let q of [-3, 0, 3]) {
        box(a, 0x743d30, s * 12.78, 6.21, z + q, 0.22, 1.8, 1.76, ball);
        box(a, 0x412d33, s * 12.68, 6.16, z + q, 0.24, 1.55, 1.47, ball);
        box(a, 0xffda92, s * 12.59, 5.82, z + q, 0.11, 2.1, 0.085);
        box(a, 0xffcb92, s * 12.57, 5.63, z + q, 0.097, 0.115, 1.55);
        box(a, 0xdba679, s * 12.61, 5.54, z + q + 1.31, 0.38, 2.93, 0.38, cyl);
      }
      for (let q of [-4, 4]) {
        box(a, 0xffcf88, s * 12.3, 1.6, z + q, 0.56, 3.1, 0.56, cyl);
        box(a, 0xffdaac, s * 12.3, 0.34, z + q, 0.82, 0.38, 0.82);
        box(a, 0xffdaac, s * 12.3, 2.59, z + q, 0.76, 0.2, 0.76);
      }
      for (let k = -2; k <= 2; k++)
        box(a, 0xffce65, s * 11.22, 2.39, z + k * 1.65, 0.19, 0.26, 0.19, leaf);
    }
  }
  batch(a);
}

function decorate(p, zone) {
  let a = group(p),
    props = [];
  for (let s of [-1, 1]) {
    if (zone === 3 && s === 1) continue;
    for (let i = 0; i < 5; i++) {
      let z = 40 - i * 20,
        X = s * 9.4;
      if (zone !== 2) {
        box(a, 0xbfcad1, X + 0.35, 1.58, z + 5, 0.33, 0.47, 0.33, cyl);
        sign(a, "CHAI • चाय", "#972e22", "white", X, 2.36, z + 6.99, 2, 0.58);
      }
      box(a, 0x583941, X, 4, z, 0.14, 8, 0.14, cyl);
      box(a, black, X, 7.5, z, 1.9, 0.13, 0.13);
      box(a, 0xffdfa0, X - s * 0.8, 7.3, z, 0.6, 0.26, 0.4);
      for (let k = 0; k < 5; k++)
        box(
          a,
          black,
          X,
          7.7 - 0.65 * Math.sin((k + 0.5) * 0.628),
          z - 2 - k * 4,
          0.04,
          0.043,
          4.06,
        ).rotation.x = -0.1 * Math.cos((k + 0.5) * 0.628);
      if (zone !== 2) {
        garland(a, s * 11.7, 5.7, z, true);
        box(a, 0xf7bb86, s * 12, 4.25, z, 2, 0.23, 8);
        box(a, 0xfce3b6, s * 11, 5.26, z, 0.18, 0.16, 8);
        for (let q = -7; q <= 7; q++)
          box(a, 0xbd7250, s * 11, 4.75, z + q * 0.54, 0.14, 1, 0.14);
      }
      if (i === 1 || i === 3) {
        put(p, trafficModel("parked"), X, 0.12, z + 3).rotation.y = 0.7;
      }
      for (let j = 0; j < (software ? 12 : 31); j++)
        props.push([
          s * 10 + Math.sin(j * 5.3) * (1 + (j % 4) * 0.47),
          5.15 + (j % 7) * 0.41,
          z - 5 + Math.cos(j * 5.3) * (1 + (j % 5) * 0.57),
        ]);
    }
    if (zone !== 2)
      for (let i = 0; i < (zone === 1 ? 2 : 1); i++) {
        let z = (zone === 1 ? 12 : -30) - i * 50,
          X = s * 18;
        box(a, 0xe6a76b, X, 6, z, 11, 12, 13);
        box(a, 0xffcf90, X, 12, z, 10, 8, 10, ball);
        box(a, 0xffba49, X, 16, z, 0.26, 3, 0.26);
        for (let j of [-1, 1]) {
          box(a, 0xfad196, s * 13, 7, z + j * 6, 2, 15, 2, cyl);
          box(a, 0xd68850, s * 13, 15, z + j * 6, 2.6, 3, 2.6, ball);
          box(a, 0xffca68, s * 13, 17, z + j * 6, 0.2, 2, 0.2);
        }
      }
  }
  for (let i = 0; i < 12; i++)
    box(
      a,
      0x45404b,
      Math.sin(i * 42) * 6,
      0.011,
      45 - i * 8,
      1 + (i % 3),
      0.012,
      1 + (i % 4),
    );
  batch(a);
  let trees = new T.InstancedMesh(leaf, foliage, props.length);
  props.forEach(([x, y, z], i) => {
    trees.setMatrixAt(
      i,
      new T.Matrix4().makeScale(1.67, 1.48, 1.7).setPosition(x, y, z),
    );
    trees.setColorAt(
      i,
      new T.Color(
        (zone === 2
          ? [0x338651, 0x77ae38, 0x739745]
          : [0x8c321b, 0xef6521, 0xcd4018])[i % 3],
      ),
    );
  });
  trees.castShadow = true;
  trees.frustumCulled = false;
  p.add(trees);
  if (!software) foliageDetail(p, props, zone);
}
function landmark() {
  let a = group(road, 0, 0, -1310);
  gate(a, 0);
  boostGate(a);
  for (let z of [-94, -495, -1830, -2435]) {
    let b = group(road, 17, 0, z);
    box(b, 0xb9654d, 0, 12, 0, 5, 24, 5);
    for (let y of [7, 14, 18, 23]) box(b, 0xfcd398, 0, y, 0, 6, 0.45, 6);
    box(b, 0xffeab5, 0, 20.5, 2.57, 3.7, 3.7, 0.24, ball);
    box(b, navy, 0, 21, 2.8, 0.15, 1.5, 0.1);
    box(b, navy, 0.52, 20.6, 2.8, 1.1, 0.14, 0.1);
    box(b, 0xf4a461, 0, 24, 0, 6, 6, 6, ball);
    box(b, yellow, 0, 27, 0, 0.23, 3, 0.23);
    batch(b);
    enhance(b, "ENV_Landmark_ClockTower", "y", 29);
  }
}
function terminal() {
  for (const [name, x, z] of [
    ["Stretcher_01", 5, 11],
    ["Medical_Kit", -5, 11],
    ["Oxygen_Cylinder", -5.6, 11],
    ["Cone_01", 6, 16],
    ["Cone_01", -6, 16],
  ]) {
    const prop = buildDesign("PRP_" + name, box, batch, sign);
    const bounds = new T.Box3().setFromObject(prop);
    const slot = group(hospital, x, 0, z);
    put(slot, prop, 0, -bounds.min.y, 0);
    enhance(slot, prop.name, "y", bounds.max.y - bounds.min.y);
  }
  for (let i = 0; i < 4; i++)
    put(
      hospital,
      person([7, 10, 15, 18][i], true),
      i % 2 ? 7 : -7,
      0.1,
      9 + i * 1.6,
    );
  let p = hospital;
  for (let j of [-1, 1]) {
    box(p, 0xffdeb0, j * 12, 7, 3, 9, 14, 5);
    for (let k = 0; k < 4; k++)
      box(p, 0x4f8393, j * 12, 2 + 3 * k, 5.6, 8, 2, 0.2);
    box(p, red, j * 8.5, 4, 16, 0.41, 8, 0.41);
    garland(p, j * 4, 8, 16.3);
  }
  box(p, 0xff982e, 0, 8, 16, 18, 0.4, 0.4);
  sign(p, "⚑  FINISH  ⚑", "#ffdf9a", "#192039", 0, 7.3, 16.45, 8, 1.55);
  sign(
    p,
    city === 0 ? "✚  KGMU   TRAUMA CENTRE" : "✚  CITY HOSPITAL",
    "#fff2cc",
    "#164275",
    0,
    11,
    3.8,
    16,
    2.6,
  );
  batch(p);
}

function burst(msg) {
  if (!ctx || !cfg.sound) return;
  let o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = msg === "traffic" ? "square" : "sawtooth";
  o.frequency.value = msg.includes("COLLISION") ? 110 : 440;
  o.frequency.exponentialRampToValueAtTime(
    msg === "traffic" ? 380 : 40,
    ctx.currentTime + 0.21,
  );
  g.gain.value = 0.07;
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.22);
}
let cameraMode = cfg.cameraMode ?? 0,
  drift = 0,
  chain = 0,
  comboTime = 0,
  heldBoost = false,
  ringIndex = 0;
const held = new Map();
function down(key) {
  if (keys[key]) return true;
  for (const button of held.values()) if (button === key) return true;
  return false;
}
const buzz = (ms) =>
  navigator.userActivation?.hasBeenActive && navigator.vibrate?.(ms);
function cameraNext() {
  cameraMode = (cameraMode + 1) % 3;
  cfg.cameraMode = cameraMode;
  save();
  toast(["SCENIC", "CHASE", "TOP DOWN"][cameraMode]);
}
function soundFX(from, to, length, delay = 0, type = "triangle") {
  if (!ctx || !cfg.sound) return;
  const at = ctx.currentTime + delay,
    voice = ctx.createOscillator(),
    vol = ctx.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(from, at);
  voice.frequency.exponentialRampToValueAtTime(to, at + length);
  vol.gain.setValueAtTime(0.001, at);
  vol.gain.linearRampToValueAtTime(0.105, at + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.001, at + length);
  voice.connect(vol).connect(ctx.destination);
  voice.start(at);
  voice.stop(at + length);
}
let corridor = 0, cooldown = 0;
function clearCorridor() {
  if (cooldown > 0 || bike) return;
  cooldown = 9;
  corridor = 2.5;
  pulse = 0.88;
  soundFX(480, 970, 0.52, 0, "sawtooth");
  soundFX(970, 480, 0.52, 0.52, "sawtooth");
  toast("RASTA CLEAR!");
}
function horn() {
  for (const delay of [0, 0.17])
    for (const hz of [510, 640]) soundFX(hz, hz * 0.98, 0.15, delay, "square");
  let reply = false;
  for (const o of traffic)
    if (!o.done && o.speed && o.pos > d && o.pos < d + 32) {
      o.target = o.x > x ? 7 : -7;
      reply = true;
    }
  if (reply) soundFX(330, 285, 0.33, 0.39, "sawtooth");
}
function leap(ramp = false) {
  if (jump > 0 || vy > 0) return;
  vy = ramp ? 12 : 10;
  soundFX(80, 850, 0.23, 0, "sawtooth");
}
function action(code) {
  if (state !== "play") return;
  if (code === "Space") leap();
  if (code === "KeyC") cameraNext();
  if (code === "KeyA" || code === "KeyD") strike(2, code === "KeyA" ? -1 : 1);
  if (code === "KeyQ") strike(2);
  if (code === "KeyW" || code === "KeyE") strike(1);
  if (code === "KeyS") horn();
  if (code === "KeyH") clearCorridor();
}
function award(points, label, charge) {
  chain = comboTime > 0 ? Math.min(chain + 1, 5) : 1;
  comboTime = 4;
  score += points * chain;
  if (!bike) power = Math.min(100, power + charge);
  toast("+" + points * chain + " " + label + (chain > 1 ? " ×" + chain : ""));
}
function controlsPad() {
  const pad = (key, label, hold = false) =>
    '<button class="' +
    key +
    '" data-key="' +
    key +
    '" ' +
    (hold ? "data-hold" : "") +
    ">" +
    label +
    "</button>";
  if (cfg.simpleControls) {
    return (
      '<div class="pad simplePad leftPad">' +
      pad("ArrowLeft", "◀", true) +
      pad("ArrowRight", "▶", true) +
      '</div><div class="pad simplePad rightPad">' +
      pad("Space", "Jump") +
      pad("ShiftLeft", "Nitro", true) +
      "</div>"
    );
  }
  return (
    '<div class="pad leftPad">' +
    pad("ArrowLeft", "◀", true) +
    pad("ArrowRight", "▶", true) +
    pad("ArrowDown", "Brake", true) +
    '</div><div class="pad rightPad">' +
    pad("KeyA", "Kick L") +
    pad("KeyW", "Punch") +
    pad("KeyD", "Kick R") +
    pad("KeyS", "Horn") +
    pad("Space", "Jump") +
    pad("ShiftLeft", "Nitro", true) +
    "</div>"
  );
}
ui.addEventListener("pointerdown", (e) => {
  const b = e.target.closest("[data-key]");
  if (!b || state !== "play") return;
  e.preventDefault();
  b.setPointerCapture(e.pointerId);
  if (b.hasAttribute("data-hold")) held.set(e.pointerId, b.dataset.key);
  else action(b.dataset.key);
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  ui.addEventListener(event, (e) => held.delete(e.pointerId));
function drawHUD() {
  let q = (s) => ui.querySelector(s);
  const siren = q(".corridor");
  if (siren) {
    siren.disabled = cooldown > 0;
    siren.textContent = corridor > 0 ? "CLEAR" : cooldown ? Math.ceil(cooldown) + "s" : "SIREN";
  }
  q("#hp").textContent = bike
    ? "RIVALS " + ko + "/" + (city + 3)
    : "PATIENT HEALTH  " + Math.ceil((health * 100) / cap()) + "%";
  q("#bar").style.width =
    (bike ? (ko * 100) / (3 + city) : (health * 100) / cap()) + "%";
  q("#fuel").style.width = (bike ? (power * 100) / 3 : power) + "%";
  q("#time").textContent =
    Math.floor(Math.ceil(remain) / 60) +
    ":" +
    String(Math.ceil(remain) % 60).padStart(2, "0");
  q("#time").style.color = remain < 11 ? "#ff7054" : "white";
  if (!city) {
    const route = d < 550 ? "Hazratganj → Gomti Nagar" :
      d < 1050 ? "Shaheed Path → Rumi Darwaza" :
      d < 1550 ? "Old Lucknow → Riverfront" : "Green Corridor → KGMU";
    q("#route").textContent = route;
  }
  q("#dist").textContent =
    (city
      ? zones[city]
      : d < 550
        ? "Hazratganj"
        : d < 1050
          ? (d >= 700 && d < 930 ? "Shaheed Path" : "Gomti Nagar")
          : d < 1510
            ? "Old Lucknow"
            : d < 2130
              ? "Riverfront"
              : "KGMU") +
    "  •  " +
    Math.ceil(2500 - d) +
    " m";
  q("#progress").style.width = Math.min(100, d / 25) + "%";
  q("#bar").style.backgroundColor = bike || health > cap() * .6 ? "#61ee6d" : health > cap() * .3 ? "#ffbd38" : "#ff4338";
  q("#speed").textContent = Math.round(v * 3.6);
  q("#points").textContent = String(score).padStart(6, "0") + " PTS";
  q(".toast").textContent = t < until ? notice : "";
  q("#boostBtn").textContent = bike
    ? "NITRO ×" + power
    : "SIREN NITRO  " + Math.floor(power) + "%";
  let tutEl = q(".tutBanner");
  if (tutEl) {
    if (!cfg.tutorialDone && !bike) {
      if (clocked < 4.5)
        tutEl.textContent = "Steer ◀ ▶ to dodge traffic & protect patient stability";
      else if (clocked < 9)
        tutEl.textContent = "Tap JUMP over potholes, speed breakers & barriers";
      else if (clocked < 13.5)
        tutEl.textContent = "Hold NITRO for a siren burst to clear the lane";
      else {
        tutEl.textContent = "";
        cfg.tutorialDone = true;
        save();
      }
    } else tutEl.textContent = "";
  }
  ui.classList.toggle("boosting", boost > 0 && !cfg.steady);
  let c = q("canvas").getContext("2d");
  c.fillStyle = "#182534";
  c.fillRect(0, 0, 200, 160);
  c.fillStyle = "#425065";
  for (let i = -1; i < 6; i++) {
    c.fillRect(0, i * 42 + (d % 42), 200, 7);
    c.fillRect(i * 44, 0, 5, 160);
  }
  c.fillStyle = "#ff5142";
  let line = (u) => 100 + (pathX(d + u) - pathX(d)) * 2;
  for (let i = -30; i <= 130; i++) c.fillRect(line(i) - 3, 130 - i, 6, 2);
  for (let o of traffic) {
    if (o.done) continue;
    c.fillStyle = o.k === "rider" ? "#fc4664" : "#dce3f2";
    c.fillRect(line(o.pos - d) - 4 + o.x * 8, 126 - (o.pos - d), 8, 10);
  }
  c.fillStyle = "white";
  c.beginPath();
  c.moveTo(100 + x * 8, 115);
  c.lineTo(88 + x * 8, 140);
  c.lineTo(112 + x * 8, 140);
  c.fill();
}
function instruments() {
  return `<div class=game><aside>${btn(icon("pause"), pause)} ${btn("C", cameraNext)}<div id=points></div>${bike ? "" : btn("SIREN", clearCorridor, "corridor")}${bike ? "" : "<div class=teamTag>" + catalog[drive()].name + "<br>" + catalog[member()].name + "</div>"}</aside>
<header><span id=route>${cities[city]} → HOSPITAL</span><div class=track><div id=progress></div></div><small id=dist></small></header>
<article><div id=time></div><canvas width=200 height=160></canvas></article>
<div class=toast></div><div class=tutBanner></div><div class=meters><div id=boostBtn></div><div class=track><div id=fuel></div></div><span id=hp></span><div class=track><div id=bar></div></div></div>
<div id=pts><span id=speed></span><small> km/h</small></div>
${controlsPad()}<div class=fight> Q · KICK &nbsp; E · PUNCH &nbsp; H · SIREN &nbsp; SPACE · JUMP &nbsp; SHIFT · NITRO</div></div>`;
}
function celebrate() {
  state = "victory";
  finishAt = t + (member() === 19 ? 0.84 : 2.35);
  ui.innerHTML =
    "<div class=win>★ PATIENT SAVED! ★<br><b>SHABASH!</b></div>" +
    Array.from(
      { length: 66 },
      (_, i) =>
        '<span class=petal style="left:' +
        Math.random() * 99 +
        "%;animation-delay:" +
        Math.random() +
        "s;background:" +
        ["gold", "salmon", "cyan"][i % 3] +
        '"></span>',
    ).join("");
}
function effects(run, studio, dt) {
  if (!bike && live) {
    live.animate(t, run && attack > 0 ? kind : 0, side, d);
    if (run && slow > 0.83) pose(live.mate, "knockback", t);
  }
  let target = run && !cfg.steady && (jet > 0 || boost > 0) ? 61 : 50;
  C.fov += (target - C.fov) * Math.min(1, dt * 5);
  C.updateProjectionMatrix();
}

function wheel(p, x, z, r = 0.44) {
  if (p === hero) {
    let w = group(p, x, r, z);
    spin.push(w);
    p = w;
    x = 0;
    z = 0;
    for (let i = 0; i < 6; i++)
      box(
        p,
        black,
        0.12 * Math.cos((i * pi) / 3),
        0.12 * Math.sin((i * pi) / 3),
        0,
        0.07,
        0.07,
        0.4,
      );
  }
  for (let [f, c, s] of [
    [1, black, 0.32],
    [0.66, 0x9ba6af, 0.34],
    [0.45, grey, 0.36],
    [0.25, white, 0.38],
  ])
    box(
      p,
      c,
      x,
      spin.includes(p) ? 0 : r,
      z,
      r * 2 * f,
      s,
      r * 2 * f,
      cyl,
    ).rotation.z = pi / 2;
}
function cross(p, x, y, z, size, c = red) {
  for (let i of [0, 1])
    box(p, c, x, y, z, size * (i ? 0.32 : 1), size * (i ? 1 : 0.32), 0.04);
}

function motor(p, player) {
  let color = player ? colors[cfg.suit] : 0x8535c6;
  for (let z of [-0.88, 0.88]) wheel(p, 0, z, 0.39);
  box(p, color, 0, 0.76, 0, 0.69, 0.67, 2, round);
  box(p, black, 0, 1, 0.45, 0.74, 0.21, 1.34, round);
  box(p, red, 0, 0.93, 1.14, 0.44, 0.15, 0.09);
  box(p, color, 0, 1.43, 0, 0.79, 0.95, 0.62, round).rotation.x = -0.28;
  box(
    p,
    player ? [yellow, white, black, blue][cfg.helmet] : black,
    0,
    2,
    -0.2,
    0.72,
    0.74,
    0.78,
    ball,
  );
  box(p, glass, 0, 2, -0.36, 0.75, 0.34, 0.64, ball);
  for (let s of [-1, 1]) {
    let a = group(p, s * 0.39, 1.7, 0),
      f = group(p, s * 0.34, 1.16, 0.17);
    box(a, color, 0, -0.21, -0.34, 0.23, 0.26, 0.99, round).rotation.x = -0.51;
    box(f, navy, 0, -0.31, 0, 0.27, 0.8, 0.38, round);
    box(f, black, 0, -0.7, 0, 0.3, 0.22, 0.54);
    box(p, grey, s * 0.4, 0.52, 0.8, 0.18, 0.18, 0.94);
    if (player) {
      arms.push(a);
      feet.push(f);
      let flame = box(
        p,
        new T.MeshBasicMaterial({ color: 0x36eeff }),
        s * 0.4,
        0.52,
        1.54,
        0.17,
        0.17,
        0.91,
        ball,
      );
      flame.name = "fire";
    }
  }
}
// Traffic has no articulated parts. Share a single baked prototype per paint variant.
const trafficModels = new Map();
function trafficModel(kind, paint = 0) {
  const variant =
    kind === "bus"
      ? city
      : kind === "car"
        ? paint % 4
        : kind === "auto"
          ? paint % 2
          : 0;
  const key = kind + variant;
  if (!trafficModels.has(key)) {
    const root = new T.Group();
    if (kind === "parked") {
      motor(root, false);
      for (const child of [...root.children])
        if (child.position.y > 1.16) root.remove(child);
    } else car(root, kind, paint);
    if (["parked", "scooter", "rider"].includes(kind)) {
      root.updateMatrixWorld(true);
      for (const child of [...root.children])
        if (child.isGroup) {
          for (const part of [...child.children]) root.attach(part);
          root.remove(child);
        }
      batch(root, true);
    }
    root.traverse((o) => (o.userData.shared = true));
    trafficModels.set(key, root);
  }
  return trafficModels.get(key).clone();
}
function car(p, k, i) {
  if (k === "rider" || k === "scooter") {
    motor(p, false);
    if (k === "scooter")
      for (let m of p.children)
        if (m.material === mats[0x8535c6]) m.material = mats[yellow];
    return;
  }
  let bus = k === "bus",
    auto = k === "auto",
    w = bus ? 2.85 : auto ? 1.56 : 2.12,
    l = bus ? 7 : auto ? 2.56 : 4.25,
    c = auto
      ? i % 2
        ? 0x009769
        : blue
      : bus
        ? red
        : [0x52c6cc, white, 0xfa7336, yellow][i % 4];
  for (let s of [-1, 1]) {
    box(p, black, s * w * 0.47, 1.78, l * 0.29, 0.08, 0.98, 0.09);
    box(p, black, s * w * 0.51, 1.66, -l * 0.38, 0.19, 0.22, 0.13);
    if (bus)
      for (let j = -3; j <= 3; j++)
        box(p, grey, s * w * 0.47, 1.78, j, 0.08, 1, 0.09);
  }
  box(p, black, 0, 0.39, l * 0.5, w, 0.18, 0.16);
  if (auto) {
    for (let i = 0; i < 4; i++)
      box(p, black, 0, 1.098 + i * 0.046, 1.361, 0.79, 0.024, 0.034);
    box(p, yellow, 0, 1.81, 1.19, 1.47, 1.11, 0.27, round);
    box(p, glass, 0, 1.84, 1.33, 0.99, 0.47, 0.05, round);
    box(p, grey, 0, 0.48, 1.36, 1.56, 0.1, 0.13);
    for (let j of [-1, 1])
      box(p, black, j * 0.61, 1.42, 1.275, 0.066, 1.72, 0.12);
  }
  if (auto)
    box(p, black, 0, 0.94, l * 0.52, 0.64, 0.18, 0.64, cyl).rotation.x = pi / 2;
  box(p, c, 0, 0.805, 0, w, 1.01, l, round);
  if (!bus && !auto) {
    box(p, glass, 0, 1.39, -0.04, w * 0.93, 0.89, l * 0.78, round);
    box(p, c, 0, 1.79, -0.06, w * 0.78, 0.19, l * 0.48, round);
    box(p, grey, 0, 0.655, l / 2, w * 0.88, 0.073, 0.05);
    for (let s of [-1, 1]) {
      box(p, c, s * w * 0.422, 1.5, 0, 0.09, 0.7, 0.13);
      box(p, red, s * w * 0.33, 0.981, l * 0.5, w * 0.27, 0.128, 0.079, round);
    }
  } else {
    box(
      p,
      glass,
      0,
      1.8,
      0,
      w * 0.94,
      1.08,
      l * (auto || bus ? 0.98 : 0.66),
      round,
    );
    box(
      p,
      auto ? yellow : c,
      0,
      2.29,
      0,
      w,
      0.22,
      l * (auto || bus ? 1 : 0.67),
      round,
    );
  }
  for (let s of [-1, 1]) {
    for (let z of [-1, 1]) wheel(p, s * w * 0.44, z * l * 0.31, 0.37);
    box(p, red, s * w * 0.37, 0.8, l / 2, 0.24, 0.23, 0.06);
  }
  sign(
    p,
    bus ? local[city] + " EXPRESS" : "IND",
    "#ffd534",
    "black",
    0,
    1.16,
    l / 2 + 0.04,
    w * 0.51,
    0.24,
  );
  batch(p, true);
}

function gate(p, z) {
  let g = group(p, 0.001, 0, z),
    sand = city === 2 ? 0xd6a26b : 0xe59460,
    cream = 0xffdc9d;
  if (!city) enhance(g, "ENV_Landmark_RumiDarwaza", "x", 32);
  for (let s of [-1, 1]) {
    box(g, sand, s * 11, 6, 0, 5.5, 12, 4);
    for (let j of [8.7, 12.9]) {
      box(g, cream, s * j, 6, 2, 0.94, 12, 0.94, cyl);
      if (city !== 2) {
        box(g, sand, s * j, 13, 2, 1.55, 2, 1.55, ball);
        box(g, cream, s * j, 14, 2, 0.15, 1.6, 0.15);
      }
    }
    for (let j = 0; j < 3; j++) {
      box(g, 0x914532, s * 10.8, 2 + j * 3.55, 2.02, 2.3, 2.6, 0.11);
      box(g, cream, s * 10.8, 3.45 + j * 3.55, 2.04, 2.7, 0.22, 0.21);
    }
  }
  for (let j = -36; j <= 36; j++) {
    let x = j * 0.23,
      h = 6 + Math.sqrt(Math.max(0, 69 - x * x)) * 0.8;
    box(g, sand, x, (14 + h) / 2, 0, 0.24, 14 - h, 4);
  }
  for (let j = 0; j <= 40; j++) {
    let a = (j * pi) / 40;
    box(
      g,
      cream,
      8.45 * Math.cos(a),
      6 + 6.87 * Math.sin(a),
      2.1,
      0.46,
      0.62,
      0.27,
    ).rotation.z = a;
  }
  box(g, sand, 0, 13.1, 0, 27, 2.2, 4.1);
  box(g, cream, 0, 14.25, 0, 28, 0.43, 4.6);
  if (city !== 2) {
    for (const side of [-1, 1]) {
      for (let step = 0; step < 12; step++) {
        const height = step * 0.42;
        const width = 8 - step * 0.6;
        box(g, sand, (side * width) / 2, 14.6 + height, 0, width, 0.46, 3.6);
        box(
          g,
          cream,
          side * width,
          14.6 + height,
          1.87,
          0.52,
          0.53,
          0.36,
          ball,
        );
      }
      for (const px of [9, 13]) {
        box(g, sand, side * px, 15, 0, 1.9, 4, 1.9, cyl);
        box(g, cream, side * px, 17, 0, 2.55, 0.38, 2.55, cyl);
        box(g, sand, side * px, 17.4, 0, 2.27, 2.05, 2.27, ball);
        box(g, yellow, side * px, 18.8, 0, 0.14, 1.45, 0.14);
      }
    }
    box(g, cream, 0, 19.95, 0, 2.2, 2, 2.2, ball);
    box(g, yellow, 0, 21, 0, 0.18, 2, 0.18);
  }
  if (city !== 2)
    for (let j = -10; j <= 10; j++) {
      box(g, sand, j * 1.25, 14.89, 0, 0.87, 1.3, 1);
      box(g, cream, j * 1.25, 15.53, 0, 1, 1, 1, ball);
    }
  sign(
    g,
    city
      ? local[city] + "   •   " + cities[city].toUpperCase()
      : "RUMI DARWAZA",
    "#843529",
    "white",
    0,
    13.23,
    2.09,
    7,
    1.37,
  );
  batch(g);
}
let parts = [],
  sun,
  rain,
  hospital;
const streetCache = new Map();
function streetProp(parent, name, x, z, height, yaw = 0) {
  if (!streetCache.has(name)) {
    const obj = buildDesign(name, box, batch, sign);
    const bounds = new T.Box3().setFromObject(obj);
    const factor = height / bounds.getSize(new T.Vector3()).y;
    obj.scale.setScalar(factor);
    obj.userData.base = -bounds.min.y * factor;
    obj.traverse((o) => (o.userData.shared = true));
    streetCache.set(name, obj);
  }
  const prop = streetCache.get(name).clone();
  prop.rotation.y = yaw;
  const slot = group(parent, x, 0, z);
  slot.userData.shared = true;
  put(slot, prop, 0, prop.userData.base, 0);
  enhance(slot, name, "y", height, yaw);
  return slot;
}
const ringGeo = new T.TorusGeometry(3.1, 0.13, 8, 48);
const goldRing = new T.MeshBasicMaterial({ color: 0xffe861 });
const ringAura = new T.MeshBasicMaterial({
  color: 0xffa621,
  transparent: true,
  opacity: 0.32,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
function boostGate(g) {
  for (const mat of [goldRing, ringAura]) {
    const ring = put(g, new T.Mesh(ringGeo, mat), 0, 2.4, 0);
    if (mat === ringAura) ring.scale.setScalar(1.065);
    ring.userData.shared = true;
  }
}
// The elevated line follows the same lateral curve as the road deck.
function metroTrack(p) {
  for (let i = 0; i < 20; i++) {
    const z = 47.5 - 5 * i;
    box(p, 0xb6b5b3, -13, 8, z, 4.8, 1, 5);
    for (const x of [-14.9, -11.1])
      box(p, 0xe4dfcf, x, 8.7, z, .25, .65, 5);
    if (i % 4 === 2) {
      box(p, 0x989da1, -13, 3.8, z, 1.55, 7.6, 1.7);
      box(p, 0xc7bfaf, -13, 7, z, 4.3, 1, 2);
    }
  }
}
let train = [];
function buildMetro() {
  train = [];
  if (city) return;
  for (let i = 0; i < 5; i++) {
    const car = group(road);
    box(car, 0xe6e8e9, 0, 1.6, 0, 3, 2.9, 10);
    box(car, 0xcd2521, 0, 1, 0, 3.05, .38, 10.1);
    box(car, glass, 0, 1.95, 5, 2.7, 1.28, .1);
    for (const side of [-1, 1]) {
      box(car, yellow, side, .74, 5, .44, .23, .14);
      for (let z = -4; z <= 4; z += 2)
        box(car, glass, side * 1.5, 1.98, z, .09, 1.16, 1.68);
    }
    batch(car);
    train.push(car);
  }
}
function moveMetro() {
  train.forEach((car, i) => {
    const u = 980 - (d - 550) * .68 + i * 10.6;
    car.visible = u > 560 && u < 1040 && u > d - 28 && u < d + 145;
    car.position.set(pathX(u) - 13, 8.63, -u);
    car.rotation.y = -Math.atan(slope(u));
  });
}
function skyline(p, id, x, z, height, angle = 0) {
  const slot = group(p, x, 0, z);
  slot.rotation.y = angle;
  enhance(slot, id, "y", height);
}
function block(z) {
  let zone = city
    ? 0
    : -z < 550
      ? 0
      : -z < 1050
        ? 2
        : -z < 1550
          ? 1
          : -z < 2150
            ? 3
            : 0;
  let p = group(road, 0, 0, z);
  parts.push(p);
  p.userData.zone = zone;
  if (zone === 2) {
    metroTrack(p);
    if (z === -600) skyline(p, "ENV_Sign_Metro", -9, -5, 5);
    if (z === -700) skyline(p, "ENV_Sign_ShaheedPath", 10, 22, 5);
    if (z === -800) skyline(p, "ENV_Stadium_01", 38, 2, 16, -pi/2);
    for (const side of [-1, 1]) {
      skyline(p, "ENV_Building_GlassTower_01", side * 34, -32, 32);
      skyline(p, "ENV_Building_GlassTower_02", side * 49, -19, 45);
    }
  }
  if (z === -1600 && !city) skyline(p, "ENV_Sign_GomtiRiver", 10, 8, 5);
  if (z === -1800 && !city) skyline(p, "ENV_Bridge_CableStayed", 39, 0, 25, pi/2);
  if (z === -2000 && !city) skyline(p, "ENV_Billboard_GreenCorridor", 12, 20, 7);
  if (zone === 1) streetProp(p, "ENV_Landmark_DomedPalace", 32, 0, 26, -pi/2);
  if (zone === 3) streetProp(p, "ENV_Govt_Billboard_01", 14, -10, 9);

  for (let j = 0; j < 20; j++) {
    for (let x of [-4, 0, 4])
      box(p, white, x, 0.01, 48 - j * 5, 0.13, 0.02, 2.5);
    for (let s of [-1, 1]) {
      box(
        p,
        j % 2 ? black : yellow,
        s * 8.5,
        0.14,
        47.5 - j * 5,
        0.46,
        0.32,
        5,
      );
      box(p, white, s * 8, 0.02, 47.5 - j * 5, 0.13, 0.02, 5);
    }
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < 40; j++)
      box(
        p,
        j % 2 ? 0xc6987e : 0xca9a80,
        s * 12,
        0.03,
        j * 2.5 - 48.75,
        7,
        0.25,
        2.49,
      );
    if ((city === 1 || zone === 3) && s === 1) {
      for (let j = 0; j < 10; j++) {
        box(p, white, 10, 0.65, j * 10 - 45, 0.18, 1.34, 0.18);
        box(p, white, 10, 1.25, j * 10 - 45, 0.16, 0.17, 10);
        box(
          p,
          0x698aa6,
          61,
          4 + (j % 4) * 3,
          j * 10 - 45,
          7,
          10 + (j % 4) * 6,
          8,
        );
      }
      box(p, 0x488b98, 44, -0.32, 0, 66, 0.2, 100);
      for (let j = 0; j < 90; j++)
        box(
          p,
          j % 3 ? 0x87b7ba : 0xfcc483,
          13 + ((j * 13) % 38),
          -0.2,
          ((j * 17) % 99) - 49,
          1 + (j % 6),
          0.02,
          0.17,
        );
      for (const z of [-28, 22])
        streetProp(p, "ENV_Statue_Elephant", 11, z, 3, -Math.PI / 2);
      continue;
    }
    for (let i = 0; i < 10; i++) {
      let Z = 45 - i * 10,
        h = city === 1 ? 19 + (i % 4) * 5 : 6 + ((i * 7) % 5) * 1.33,
        wall = [0xefbc82, 0xffdfab, 0xf48d6c, 0x66c3be, 0xf2ab61][
          (i + city) % 5
        ];
      if (!city)
        wall = zone === 1 ? 0xd88d55 : [0xffdfac, 0xf29c80, 0xffcb9f][i % 3];
      if (zone === 2) {
        if (i % 2) box(p, 0x69452a, s * 10, 2.62, Z, 0.42, 5.2, 0.42, cyl);
        box(p, 0x67964c, s * 21, 0.1, Z, 18, 0.2, 10);
        continue;
      }
      box(p, wall, s * 17, h / 2, Z, 8, h, 9.95);
      for (let j = 4; j < h; j += 3) {
        box(p, 0xffedcd, s * 12.94, j, Z, 0.58, 0.29, 10);
        for (let q of [-3, 0, 3])
          box(p, glass, s * 12.95, j + 1.35, Z + q, 0.22, 1.79, 1.61);
      }
      box(p, navy, s * 12.99, 1.56, Z, 0.24, 3, 8.6);
      sign(
        p,
        [zones[city], "चाय • समोसा", "INDIA TEXTILES", "मिठाई घर", "PHARMACY"][
          i % 5
        ],
        ["#045f64", "#d62c35", "#1b4081"][i % 3],
        "white",
        s * 12.7,
        3.52,
        Z,
        8,
        1.22,
        (-s * pi) / 2,
      );
      for (let q = 0; q < 9; q++)
        box(
          p,
          q % 2 ? white : red,
          s * 12,
          2.81,
          Z - 4 + q,
          2,
          0.18,
          1,
        ).rotation.z = s * 0.24;
      if (i % 2) {
        box(p, 0x70402c, s * 10, 2.6, Z, 0.47, 5, 0.47, cyl);
        for (let k of [-1, 1])
          box(
            p,
            0x5f3522,
            s * 10 + k * 0.62,
            4.38,
            Z,
            0.23,
            2.49,
            0.23,
            cyl,
          ).rotation.z = -k * 0.59;
      } else {
        box(p, 0x7e3d25, s * 10, 0.66, Z, 1.47, 1.14, 3.4);
        for (let j = -5; j <= 5; j++)
          box(p, 0xb46838, s * 9.26, 0.68, Z + j * 0.3, 0.06, 1.02, 0.27);
        for (let q of [-1, 1])
          box(
            p,
            black,
            s * 9.19,
            0.46,
            Z + q,
            0.62,
            0.13,
            0.62,
            cyl,
          ).rotation.z = pi / 2;
        for (let j = 0; j < 16; j++)
          box(
            p,
            [red, yellow, 0x769228][j % 3],
            s * (9.56 + (j % 3) * 0.28),
            1.49,
            Z + Math.sin(j) * 1.23,
            0.33,
            0.32,
            0.32,
            leaf,
          );
        box(p, i % 4 ? 0x017778 : 0xc62925, s * 10, 2.41, Z, 2.4, 0.21, 4);
        for (let q of [-1, 1]) {
          box(p, navy, s * 10, 1.67, Z + q * 1.4, 0.09, 2, 0.09);
          box(
            p,
            q === 1 ? red : yellow,
            s * 10,
            1.32,
            Z + q * 0.62,
            1.38,
            0.29,
            1.18,
          );
        }
      }
      if (city === 3) {
        box(p, 0x9a5942, s * 18, 10, Z, 2, 20, 2, cyl);
        box(p, white, s * 18, 18, Z, 2.1, 1, 2.1, cyl);
      }
      if (city === 0 && i % 3 === 0) {
        box(p, wall, s * 15, h + 1, Z, 5, 4, 5, ball);
        box(p, yellow, s * 15, h + 3, Z, 0.24, 2, 0.24);
      }
    }
    box(p, black, s * 8.84, 3, 13, 0.19, 6, 0.19);
    box(p, black, s * 8.84, 5, 13, 0.83, 2.43, 0.58);
    for (let i = 0; i < 3; i++)
      box(
        p,
        [0x85252b, 0x996910, 0x21ff81][i],
        s * 8.84,
        5.74 - i * 0.74,
        13.31,
        0.51,
        0.51,
        0.21,
        ball,
      );
  }
  if (zone === 1) {
    for (let s of [-1, 1]) {
      let a = group(p, s * 12.5, 0, -23);
      a.rotation.y = (-s * pi) / 2;
      box(a, 0xffcd86, 0, 6, 0, 19, 12, 1);
      for (let j = -4; j <= 4; j++) {
        box(a, 0x9a4e37, j * 2, 6, 0.6, 1.55, 7, 0.2);
        box(a, 0x9a4e37, j * 2, 9.46, 0.6, 1.55, 2, 0.2, ball);
        box(a, 0xffe2aa, j * 2, 12.5, 0, 1.42, 2, 1.42, ball);
      }
      box(a, 0xffcb7a, 0, 12, 0, 7, 6, 6, ball);
      box(a, yellow, 0, 15, 0, 0.3, 2, 0.3);
      sign(
        a,
        "बड़ा इमामबाड़ा   •   BARA IMAMBARA",
        "#863824",
        "white",
        0,
        4,
        0.76,
        16,
        1.35,
      );
      batch(a);
    }
  }
  if (city === 2) {
    box(p, 0x999da2, 0, 8, -34, 60, 1, 8);
    for (let s of [-1, 1]) box(p, grey, s * 9, 4, -34, 1, 8, 2);
  }
  box(p, navy, 8.7, 3.7, -10, 0.21, 7.4, 0.21);
  sign(
    p,
    city ? "✚ Hospital ↑" : -z < 1250 ? "RUMI DARWAZA ↑" : "✚ KGMU ↑",
    "#006958",
    "white",
    6.64,
    6.54,
    -10,
    5.42,
    1.41,
  );
  if (city === 2 || (!city && z === 0)) {
    gate(p, -49);
    const hub = group(p, 0.001, 0, -49);
    boostGate(hub);
  }
  const n = -z / 100;
  if (n % 3 === 1) {
    for (const signSide of [-1, 1]) {
      const dest = [
        "HAZRATGANJ",
        "RUMI DARWAZA",
        "INDIRA NAGAR",
        "GOMTI NAGAR",
        "ALAMBAGH",
        "KGMU TRAUMA CENTRE",
      ];
      box(p, navy, signSide * 8.35, 3.5, -36, 0.2, 7, 0.2);
      box(p, white, signSide * 4.2, 6.7, -36, 8.32, 2.02, 0.19);
      sign(
        p,
        dest[(2 * Math.floor(n / 3) + (signSide > 0 ? 1 : 0)) % 6] + " ↑",
        "#006347",
        "white",
        signSide * 4.2,
        6.7,
        -35.88,
        8.16,
        1.88,
      );
    }
  }
  for (const side of [-1, 1]) {
    streetProp(
      p,
      "ENV_StreetLight_Heritage",
      side * 8.95,
      13,
      5.4,
      (-side * Math.PI) / 2,
    );
    streetProp(p, "PRP_Cone_01", side * 7.85, -32, 0.85);
  }
  if (n % 2 === 0)
    streetProp(p, "PRP_Stall_Chai", -10.6, -14, 2.8, Math.PI / 2);
  decorate(p, zone);
  batch(p);
  pave(p);
  ornament(p, zone);
  personnel(p, zone);
  advertising(p);
  curveChunk(p);
}
function dispose(p) {
  p.traverse((o) => {
    if (o.userData.shared) return;
    if (o.userData.rim || o.material === tar) o.geometry.dispose();
    if (o.material?.transparent && o.material.isMeshStandardMaterial)
      o.material.dispose();
    if (o.isSprite && o.material !== mist) o.material.dispose();
    if (o.material?.isMeshBasicMaterial && !o.material.map)
      o.material.dispose();
    if (o.isInstancedMesh) o.dispose();
    else if (o.material === vertex) o.geometry.dispose();
  });
  p.removeFromParent();
}
function isInScene(obj) {
  let cur = obj;
  while (cur) {
    if (cur === S || cur === showroom) return true;
    cur = cur.parent;
  }
  return false;
}
// Static meshes replace only the matching visual, never an articulated player.
function enhance(slot, id, axis, span, yaw = 0) {
  if (location.protocol === "file:" && !window.rescueAssets) return;
  const tier = !window.rescueAssets && cfg.quality && innerWidth >= 960 && (!software || slot === model) ? "models" : "models_low";
  const path = landmarks.includes(id)
    ? "glb/03_Environment/" + id + ".glb"
    : "enhanced/" + tier + "/" + id.split("_")[0] + "/" + id + ".glb";
  loadGLB(path).then(asset => {
    if (!asset || !isInScene(slot)) return;
    const bounds = new T.Box3().setFromObject(asset);
    const size = bounds.getSize(new T.Vector3());
    const center = bounds.getCenter(new T.Vector3());
    const scale = span / Math.max(0.01, size[axis]);
    asset.position.set(-center.x, -bounds.min.y, -center.z);
    const pivot = new T.Group();
    pivot.scale.setScalar(scale);
    if (id === "ENV_Landmark_RumiDarwaza" && axis === "x") pivot.scale.x *= 1.86;
    pivot.rotation.y = yaw;
    pivot.add(asset);
    slot.children.forEach(child => child.visible = false);
    slot.add(pivot);
    slot.userData.enhanced = id;
  });
}
function player() {
  if (hero) dispose(hero);
  hero = group(S);
  flash = [];
  arms = [];
  feet = [];
  spin = [];
  doors = [];
  crew = [];
  jets = [];

  if (bike) {
    live = null;
    motor(hero, true);
  } else {
    live = fleet(van());
    hero.add(live.p);
  }
}
function streamRoad() {
  // Geometry is bent in route coordinates. Translating it would split the seams.
  while (parts.length && parts[0].position.z + d > 74) {
    const z = parts.at(-1).position.z - 100;
    dispose(parts.shift());
    block(z);
  }
}
function world() {
  pulse = 0;
  if (road) {
    rain.geometry.dispose();
    rain.material.dispose();
    dispose(road);
  }
  road = group(S);
  parts = [];
  traffic = [];
  S.background = new T.Color(city === 1 ? 0x91b4cb : 0x83d4fd);
  S.fog = new T.Fog(city === 1 ? 0xa6bece : 0xffb484, 16, 141);
  if (city !== 1) {
    S.background = cfg.daylight ? blueSky : sky;
    if (cfg.daylight) S.fog = new T.Fog(0xc7e4f7, 32, 145);
  }
  sun.color.set(cfg.daylight ? 0xfff1d8 : 0xffbf82);
  for (let i = 0; i < 3; i++) block(-100 * i);
  if (!city) {
    let count = road.children.length;
    landmark();
    for (let a of road.children.slice(count)) {
      a.position.x += pathX(-a.position.z);
      a.rotation.y = -Math.atan(slope(-a.position.z));
    }
  }
  buildMetro();
  hospital = group(road, 0, 0, -2512);
  const clinic = group(hospital);
  box(clinic, white, 0, 6, 0, 30, 12, 7);
  box(clinic, glass, 0, 2.9, 3.5, 13, 6, 0.4);
  if (!city) enhance(clinic, "ENV_KGMU_Building_01", "x", 30);
  sign(clinic, "EMERGENCY", "#e62031", "white", 0, 7, 3.6, 14, 2);
  terminal();
  hospital.position.x = pathX(2512);
  hospital.rotation.y = -Math.atan(slope(2512));
  let a = [];
  for (let i = 0; i < 1100; i++) {
    let x = Math.random() * 40 - 20,
      y = Math.random() * 18,
      z = 10 - Math.random() * 60;
    a.push(x, y, z, x + 0.08, y - 0.47, z);
  }
  rain = put(
    road,
    new T.LineSegments(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(a, 3),
      ),
      new T.LineBasicMaterial({
        transparent: true,
        opacity: 0.46,
        color: white,
      }),
    ),
  );
  rain.visible = city === 1;
  player();
  for (let [x, z, k] of [
    [-5, -12, "bus"],
    [5, -17, "auto"],
    [-2, -26, "car"],
    [2, -39, "scooter"],
    [6, -50, "car"],
  ])
    spawn(x, -z, k, 0);
}
function spawn(x, pos, k, speed) {
  let p = group(road, x + pathX(pos), 0, -pos),
    w = 1,
    l = 2;
  if (k === "kit" || k === "can") {
    const kit = k === "kit";
    box(p, kit ? white : 0x008fff, 0, 1, 0, 1.12, 1, 0.8, kit ? cube : cyl);
    box(p, kit ? red : yellow, 0, 1, 0.42, 0.7, 0.18, 0.07);
    if (kit) box(p, red, 0, 1, 0.43, 0.18, 0.72, 0.08);
    else box(p, white, 0, 1.59, 0, 0.55, 0.19, 0.55, cyl);
    box(p, kit ? 0x35ff96 : 0x1dfcff, 0, 0.1, 0, 1.9, 0.1, 1.9, cyl);
    sign(
      p,
      kit ? "+ TIME" : "NITRO",
      kit ? "#007358" : "#00519e",
      "white",
      0,
      2,
      0,
      1.95,
      0.54,
    );
  } else if (k === "cow") {
    streetProp(p, "CHR_Animal_Cow_01", 0, 0, 1.55, Math.PI / 2);
    w = 1.25;
    l = 0.6;
  } else if (k === "breaker") {
    for (let j = -4; j <= 4; j++)
      box(p, j % 2 ? black : yellow, j * 0.6, 0.11, 0, 0.6, 0.23, 1.1);
    w = 2.7;
    l = 0.52;
  } else if (k === "rickshaw") {
    streetProp(p, "VEH_ERickshaw_01", 0, 0, 2, Math.PI);
    w = 0.85;
    l = 1.45;
  } else if (k === "puddle") {
    box(p, 0x3485ad, 0, 0.017, 0, 3.6, 0.024, 4, cyl);
    w = 1.75;
  } else if (k === "ramp") {
    box(p, black, 0, 0.41, 0, 3.6, 0.22, 6).rotation.x = 0.18;
    for (let j = -2; j <= 2; j++)
      box(p, yellow, 0, 0.55 - j * 0.18, j, 3.5, 0.04, 0.36).rotation.x = 0.18;
    w = 1.8;
    l = 3;
  } else if (k === "hole") {
    box(p, black, 0, 0.015, 0, 2.4, 0.025, 2.7, cyl);
    l = 1;
  } else if (k === "barrier") {
    for (let j = -3; j <= 3; j++)
      box(p, j % 2 ? white : 0xff5020, j * 0.5, 0.55, 0, 0.51, 1.1, 0.64);
    sign(p, "⚠ WORKS", "#ffb210", "black", 0, 1.34, 0, 2, 0.6);
    w = 1.75;
    l = 0.4;
  } else {
    const body = group(p);
    body.add(trafficModel(k, traffic.length));
    if (k === "auto" || k === "car") {
      const variants = k === "auto" ? ["Auto_GreenYellow", "Auto_BlackYellow"]
        : ["Car_Sedan_01", "Car_Hatchback_01"];
      enhance(body, "VEH_" + variants[traffic.length % 2], "z", k === "auto" ? 2.6 : 4, pi);
    }
    if (k === "bus") {
      w = 1.43;
      l = 3.5;
    }
    if (k === "car" && !speed) {
      sign(p, "⚠", "#ff5428", "white", 0, 1.86, 1.52, 0.84, 0.61);
    }
    if (k === "auto") {
      w = 0.79;
      l = 1.3;
    }
    if (["rider", "scooter"].includes(k)) {
      w = 0.45;
      l = 1;
    }
  }
  traffic.push({ p, x, pos, k, speed, w, l, target: x });
}

const icon = (n) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  {
    settings: "M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6h4V4zM14 14v6h4v-6z",
    garage: "M2 21V8L12 3l10 5v13M6 21V11h12v10M6 15h12M6 19h12",
    bike: "M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M23 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l5-8h5l4 8M8 11l4 5 4-6M12 5h2l2 5M5 8h3",
    go: "M5 12h14m-6-6 6 6-6 6",
    pause: "M8 5v14M16 5v14",
  }[n] +
  '"/></svg>';
let actions = [];
function btn(label, fn, cl = "", disabled = false) {
  return (
    '<button class="' +
    cl +
    '" data-id="' +
    (actions.push(fn) - 1) +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    label +
    "</button>"
  );
}
// Keep a swipe distinct from a tap, even when the browser suppresses compatibility clicks.
let studioTouch;
ui.addEventListener("pointerdown", (e) => {
  if (state !== "studio" || e.pointerType !== "touch") return;
  const button = e.target.closest("button");
  studioTouch = button
    ? { button, x: e.clientX, y: e.clientY, id: e.pointerId }
    : null;
});
ui.addEventListener("pointercancel", () => (studioTouch = null));
ui.addEventListener("pointerup", (e) => {
  const p = studioTouch;
  if (!p || p.id !== e.pointerId) return;
  studioTouch = null;
  if (
    state === "studio" &&
    Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10 &&
    !p.button.disabled &&
    p.button.isConnected
  ) {
    e.preventDefault();
    p.button.click();
  }
});
ui.onclick = (e) => {
  if (state === "studio" && e.pointerType === "touch") return;

  let b = e.target.closest("button");
  if (b?.dataset.id) actions[b.dataset.id]();
};
function page(mode, html) {
  held.clear();
  state = mode;
  ui.className =
    mode === "team"
      ? "team"
      : ["home", "garage"].includes(mode)
        ? ""
        : mode === "play"
          ? "play"
          : "modal";
  ui.innerHTML = html;
  keys = {};
  drag = null;
}
function panel(mode, title, html) {
  page(mode, "<section><h2>" + title + "</h2>" + html + "</section>");
}
let tab = 0,
  index = 0,
  model,
  previewFleet,
  anim = 0,
  stageRect;
const motions = [
  "Idle",
  "Walk",
  "Run",
  "Driving",
  "Lean-out",
  "Kick",
  "Punch",
  "Wave",
  "Knockback",
];
const showroom = new T.Scene(),
  lens = new T.PerspectiveCamera(33, 1, 0.05, 80),
  basePlate = group(showroom);
showroom.background = texture(768, 768, (c) => {
  let g = c.createRadialGradient(384, 380, 20, 384, 380, 595);
  g.addColorStop(0, "#234b60");
  g.addColorStop(0.58, "#101e31");
  g.addColorStop(1, "#070e19");
  c.fillStyle = g;
  c.fillRect(0, 0, 768, 768);
  c.strokeStyle = "#89caff0a";
  for (let i = 0; i < 768; i += 32) {
    c.strokeRect(i, 0, 1, 768);
    c.strokeRect(0, i, 768, 1);
  }
});
showroom.add(new T.HemisphereLight(0xf5fcff, 0x9ea5ca, 1.72));
put(showroom, new T.DirectionalLight(0xffebcb, 2.3), -4, 6, 4);
put(showroom, new T.DirectionalLight(0x7ddcff, 3.9), 3, 3, -4);
for (let [n, c, y] of [
  [1, 0x192431, -0.135],
  [0.982, 0x8290aa, -0.104],
  [0.971, 0x192433, -0.081],
  [0.886, 0x2e4256, -0.062],
])
  box(basePlate, c, 0, y, 0, n * 2, 0.11, n * 2, cyl);
const strip = new T.MeshBasicMaterial({ color: 0xffc431 });
for (let r of [0.88, 0.96])
  put(
    basePlate,
    new T.Mesh(new T.TorusGeometry(r, 0.006, 6, 96), strip),
    0,
    -0.001,
    0,
  ).rotation.x = pi / 2;
for (let j = 0; j < 64; j++) {
  let u = (j * pi) / 32;
  box(
    basePlate,
    j % 4 ? grey : strip,
    0.92 * Math.sin(u),
    0,
    0.92 * Math.cos(u),
    0.023,
    0.009,
    0.047,
  ).rotation.y = u;
}
const edgeMat = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader:
    "void main(){vec4 v=projectionMatrix*modelViewMatrix*vec4(position,1.);v.xy+=normalize((normalMatrix*normal).xy+vec2(.00001))*.0025*v.w;gl_Position=v;}",
  fragmentShader: "void main(){gl_FragColor=vec4(1.,.85,.39,1.);}",
});
function outline(p) {
  let items = [];
  p.traverse((m) => {
    if (m.material === vertex) items.push(m);
  });
  for (let m of items) {
    let edge = put(m, new T.Mesh(m.geometry, edgeMat));
    edge.renderOrder = -1;
  }
}
const chosen = (i) => (i < 5 ? drive() : i < 20 ? member() : van());
import { buildDesign, designs } from "./designs.js";
const collection = ["People", "Transport", "City", "Equipment", "Effects"];
const prefixes = ["CHR", "VEH", "ENV", "PRP", "UI3D"];
const category = (name) =>
  name.startsWith("FX_") ? 4 : prefixes.indexOf(name.split("_")[0]);
const titleOf = (name) =>
  name
    .replace(/^[^_]+_/, "")
    .replace(/_01$/, "")
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
let exhibit = false;
function showDesign(i) {
  exhibit = true;
  if (model) dispose(model);
  previewFleet = null;
  model = group(showroom);
  const name = designs[i],
    section = category(name);
  const object = buildDesign(name, box, batch, sign);
  const bounds = new T.Box3().setFromObject(object);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  const scale = 1.85 / Math.max(size.y, Math.hypot(size.x, size.z));
  object.position.set(-center.x, -bounds.min.y, -center.z);
  model.add(object);
  enhance(model, name, "y", size.y);
  model.scale.setScalar(scale);
  model.userData.focus = Math.max(0.35, (size.y * scale) / 2);
  angle = -0.42;
  actions = [];
  const step = (n) => showDesign((i + n + designs.length) % designs.length);
  const back = () => openStudio(index);
  page(
    "studio",
    "<div class=studioTop>" +
      btn("‹ Studio", back) +
      "<strong>LUCKNOW • 3D COLLECTION</strong></div>" +
      "<div class=studioTabs>" +
      collection
        .map((label, k) =>
          btn(
            label,
            () => showDesign(designs.findIndex((n) => category(n) === k)),
            k === section ? "current" : "",
          ),
        )
        .join("") +
      "</div>" +
      "<div class=rosterList>" +
      designs
        .map((n, k) =>
          category(n) === section
            ? btn(titleOf(n), () => showDesign(k), k === i ? "current" : "")
            : "",
        )
        .join("") +
      "</div>" +
      "<div class=viewport><div class=spinKeys>" +
      btn("↶", () => (angle -= 0.6)) +
      btn("Reset view", () => (angle = -0.42)) +
      btn("↷", () => (angle += 0.6)) +
      "</div></div>" +
      "<div class=specs><small>" +
      collection[section] +
      " / " +
      (i + 1) +
      " OF " +
      designs.length +
      "</small><h3>" +
      titleOf(name) +
      "</h3><div class=ability>Drag to rotate this procedural model.</div>" +
      btn("Return to studio", back, "gold") +
      "</div>" +
      "<div class=slots>" +
      btn("‹ Previous", () => step(-1)) +
      btn("Next ›", () => step(1)) +
      "</div>",
  );
  ui.className = "studio collection";
  stageRect = ui.querySelector(".viewport");
  ui.querySelectorAll(".current").forEach((el) =>
    el.scrollIntoView({ inline: "nearest", block: "nearest" }),
  );
}

function openStudio(i) {
  exhibit = false;
  index = i;
  tab = catalog[i].tab;
  anim = 0;
  angle = tab < 4 ? -0.27 : 2.46;
  renderStudio(true);
}
function renderStudio(rebuild) {
  let car = tab >= 4,
    item = catalog[index],
    locked = car && !cfg.owned.includes(index),
    active = chosen(index) === index;
  if (rebuild) {
    if (model) dispose(model);
    previewFleet = car ? fleet(index) : null;
    model = car ? previewFleet.p : person(index);
    showroom.add(model);
    outline(model);
  }
  let names = car
    ? ["Speed", "Acceleration", "Handling", "Armour", "Heal", "Nitro"]
    : ["Speed", "Kick", "Punch", "Heal", "Agility"];
  let role = car ? "Vehicle" : tab === 0 ? "Driver" : "Crew";
  actions = [];
  let rows = catalog
    .map((m, i) =>
      m.tab === tab
        ? btn(
            "<span>" +
              m.name +
              "</span><b>" +
              (chosen(i) === i
                ? "✓"
                : i >= 20 && !cfg.owned.includes(i)
                  ? "◈ " + m.cost
                  : "›") +
              "</b>",
            () => openStudio(i),
            index === i ? "current" : "",
          )
        : "",
    )
    .join("");
  let select = btn(
    active
      ? "✓ Selected"
      : locked
        ? "Unlock & select  ◈ " + item.cost
        : "Select " + role,
    () => {
      if (locked) {
        if (cfg.cash < item.cost || cfg.owned.includes(index)) return;
        cfg.cash -= item.cost;
        cfg.owned.push(index);
      }
      cfg[
        role === "Vehicle" ? "vehicle" : role === "Driver" ? "driver" : "member"
      ] = index;
      save();
      bike = false;
      renderStudio(false);
    },
    "gold",
    active || (locked && cfg.cash < item.cost),
  );
  let html =
    "<div class=studioTop>" +
    btn("‹ Back", closeStudio) +
    "<div class=switch>" +
    btn("Human Models", () => openStudio(drive()), car ? "" : "current") +
    btn("Vehicles", () => openStudio(van()), car ? "current" : "") +
    "</div><strong>◈ " +
    cfg.cash +
    "</strong></div>" +
    "<div class=studioTabs>" +
    tabs
      .map((n, j) =>
        j >= 4 === car
          ? btn(
              n,
              () => openStudio(catalog.findIndex((o) => o.tab === j)),
              j === tab ? "current" : "",
            )
          : "",
      )
      .join("") +
    btn("3D Collection", () => showDesign(0), "archive") +
    "</div>" +
    "<div class=rosterList>" +
    rows +
    "</div><div class=viewport><div class=spinKeys>" +
    btn("↶", () => (angle -= 0.61)) +
    btn(
      car
        ? index === 26
          ? anim
            ? "Lean out"
            : "Ride"
          : anim
            ? "Close door"
            : "Side door"
        : motions[anim],
      () => {
        anim = (anim + 1) % (car ? 2 : motions.length);
        renderStudio(false);
      },
    ) +
    btn("↷", () => (angle += 0.61)) +
    "</div></div>" +
    "<div class=specs><small>" +
    tabs[tab] +
    " / " +
    role +
    "</small><h3>" +
    item.name +
    "</h3><div class=ability>" +
    item.ability +
    "</div>" +
    names
      .map(
        (n, j) =>
          "<div class=meterRow>" +
          n +
          '<div><div style="width:' +
          item.stats[j] * 10 +
          '%"></div></div></div>',
      )
      .join("") +
    select +
    (locked && cfg.cash < item.cost
      ? "<div class=need>Earn " +
        (item.cost - cfg.cash) +
        " more rescue points</div>"
      : "") +
    "</div>" +
    "<div class=slots>" +
    [drive(), member(), van()]
      .map((id, k) =>
        btn(
          "<small>" +
            ["Driver", "Crew", "Vehicle"][k] +
            "</small> " +
            catalog[id].name,
          () => openStudio(id),
        ),
      )
      .join("") +
    "</div>";
  page("studio", html);
  ui.className = "studio" + (locked ? " locked" : "");
  ui.querySelectorAll(".current").forEach((el) =>
    el.scrollIntoView({ inline: "nearest", block: "nearest" }),
  );
  stageRect = ui.querySelector(".viewport");
}
function closeStudio() {
  if (model) dispose(model);
  model = previewFleet = null;
  R.domElement.style.filter = "";
  home();
}
function drawStudio() {
  let rect = stageRect.getBoundingClientRect(),
    w = innerWidth,
    h = innerHeight,
    car = !exhibit && tab >= 4,
    moto = index === 26;
  let size = car ? (moto ? 2.18 : 4.08) : 1.06,
    target = car ? (moto ? 1.04 : 1.5) : 1;
  basePlate.scale.set(size, 1, size);
  model.rotation.y = angle;
  if (car) previewFleet.animate(t, anim ? 3 : 0, 1, 0, true);
  else if (exhibit) target = model.userData.focus;
  else pose(model, motions[anim].toLowerCase(), t);
  let length = car ? (moto ? 4.7 : 9.1) : 2.8;
  let distance =
    Math.max(
      (length * h) / rect.width,
      ((car ? (moto ? 3.65 : 6.21) : 2.76) * h) / rect.height,
    ) / 0.592;
  lens.position.set(0, target + distance * (car ? 0.287 : 0.127), distance);
  lens.lookAt(0, target, 0);
  lens.setViewOffset(
    w,
    h,
    w / 2 - rect.x - rect.width / 2,
    h / 2 - rect.y - rect.height / 2,
    w,
    h,
  );
  R.render(showroom, lens);
}

function foliageDetail(p, props, zone) {
  let n = cfg.quality && innerWidth >= 960 ? 4 : 1,
    o = new T.InstancedMesh(chip, foliage, props.length * n);
  props.forEach(([x, y, z], i) => {
    for (let j = 0; j < n; j++) {
      let r = Math.random,
        mat = new T.Matrix4().makeRotationFromEuler(
          new T.Euler(r() * 4, r() * 3, r() * 2),
        );
      mat.scale(
        new T.Vector3(0.42 + r() * 0.41, 0.25 + r() * 0.26, 0.42 + r() * 0.44),
      );
      mat.setPosition(
        x + (r() - 0.5) * 1.92,
        y + (r() - 0.5) * 1.85,
        z + (r() - 0.5) * 1.92,
      );
      o.setMatrixAt(i * n + j, mat);
      o.setColorAt(
        i * n + j,
        new T.Color(
          (zone === 2
            ? [0x85a82b, 0x377143, 0x92b143, 0x414f21]
            : [0xa8230b, 0xf29222, 0x9e3511, 0x6b6a1a])[(j + i) % 4],
        ),
      );
    }
  });
  o.frustumCulled = false;
  p.add(o);
}
const chip = new T.IcosahedronGeometry(0.5, 0);

function home() {
  actions = [];
  world();
  d = x = jump = roll = bounce = 0;
  page(
    "home",
    `<nav><small><span class=flag>•</span> &nbsp; INDIA &nbsp; / &nbsp; ${bike ? "ROAD RAGE" : arcade ? "AMBULANCE ARCADE" : "RESCUE SERIES"}</small><div class=row><span class=box><b>◈</b> ${cfg.cash}</span>${btn(icon("settings"), () => settings(home))}</div></nav>
<main><h1>${bike ? "ROAD" : "SIREN"}<br><b>${bike ? "RAGE" : "RUSH"}</b></h1>
<div class="box route row">${btn("‹", () => cycle(-1))}<div><small class=yellow>${city > cfg.open ? "LOCKED" : "CITY 0" + (city + 1)}</small><strong>${cities[city]}</strong></div>${btn("›", () => cycle(1))}</div>
${btn(city > cfg.open ? "Clear " + cities[city - 1] + " rescue" : (bike ? "Start challenge" : arcade ? "Start arcade" : "Start rescue") + " &nbsp; " + icon("go"), brief, "gold", city > cfg.open)}</main>
<footer><div class=row>${btn("Driver Studio", () => openStudio(drive()))}${btn(icon("garage") + " &nbsp; Garage", () => openStudio(van()))}${btn(
      icon("bike") + " &nbsp; " + (bike ? "Rescue" : "Road Rage"),
      () => {
        arcade = false;
        bike = !bike;
        home();
      },
    )}${btn(arcade ? "Rescue" : "✦ Arcade", () => {
      bike = false;
      arcade = !arcade;
      home();
    })}</div>${btn("? &nbsp; Controls", () => controls(home), "key")}</footer>`,
  );
}
function cycle(i) {
  city = (city + i + 4) % 4;
  home();
}
function settings(back) {
  actions = [];
  panel(
    "settings",
    "Settings",
    ["sound", "quality", "steady", "calm", "daylight"]
      .map((k, i) =>
        btn(
          "<span class=between>" +
            ["Sound", "High graphics", "Reduced motion", "Disable flashes", "Daylight"][i] +
            "<b>" +
            (cfg[k] ? "ON" : "OFF") +
            "</b></span>",
          () => {
            cfg[k] = !cfg[k];
            save();
            resize();
            settings(back);
          },
        ),
      )
      .join("") + btn("Back", back, "gold"),
  );
}
function controls(back) {
  actions = [];
  panel(
    "controls",
    "Controls",
    `<p>Steer / accelerate / brake <b>← → / ↑ / ↓</b></p><p>Jump · Nitro <b>Space · Hold left Shift</b></p><p>Kick · Punch <b>A / D / Q · W / E</b></p><p>Horn · Siren corridor <b>S · H</b></p><p>Camera · Pause <b>C · Esc</b></p>Auto acceleration is on. Chain drifts, jumps on ramps and close passes for up to 5× points.` +
      btn("Back", back, "gold"),
  );
}
function garage() {
  actions = [];
  player();
  let choice = (name, k, n = 4) =>
    btn(
      "<span class=between>" +
        name +
        "<b>" +
        (["paint", "stripe", "suit", "helmet"].includes(k)
          ? '<span style="color:#' +
            {
              paint: paints,
              stripe: colors,
              suit: colors,
              helmet: [yellow, white, black, blue],
            }[k][cfg[k]]
              .toString(16)
              .padStart(6, "0") +
            '">●</span> '
          : "") +
        (cfg[k] + 1) +
        " / " +
        n +
        " ›</b></span>",
      () => {
        cfg[k] = (cfg[k] + 1) % n;
        save();
        garage();
      },
    );
  page(
    "garage",
    "<section class=garage><h2>" +
      (bike ? "Driver Studio" : "Garage") +
      "</h2><small>Drag to rotate &nbsp; <b>◈ " +
      cfg.cash +
      "</b></small>" +
      (bike
        ? choice("Riding jacket", "suit") + choice("Helmet", "helmet")
        : (van() === 20
            ? choice("Body colour", "paint") + choice("Side stripe", "stripe")
            : "") +
          choice("Decal", "decal", 3) +
          choice("Roof lights", "lights", 3) +
          ["handling", "suspension", "boost"]
            .map((k) =>
              btn(
                "<span class=between>" +
                  k +
                  " " +
                  cfg[k] +
                  "/3 <b>" +
                  (cfg[k] >= 3 ? "MAX" : "+ ◈ 100") +
                  "</b></span>",
                () => {
                  cfg.cash -= 100;
                  cfg[k]++;
                  save();
                  garage();
                },
                "",
                cfg.cash < 100 || cfg[k] >= 3,
              ),
            )
            .join("")) +
      btn(bike ? "Inspect ambulance" : "Driver Studio", () => {
        bike = !bike;
        garage();
      }) +
      btn("Main menu", home, "gold") +
      "</section>",
  );
}
function brief() {
  actions = [];
  panel(
    "brief",
    cities[city],
    "<small class=yellow>" +
      zones[city] +
      " / 2,500 M / 60 SEC</small><p>" +
      (bike
        ? "Knock out " + (3 + city) + " purple riders and finish in time."
        : arcade
          ? "Rescue the patient. Strike from the side door to clear riders."
          : "Reach the hospital before time or stability runs out. A collision costs 2 seconds. Pass close for siren energy.") +
      "</p>Auto acceleration on · Arrows to drive · Space to jump · Hold left Shift for nitro · A/D kick · W punch · S horn · H clear traffic · C camera · Esc pause" +
      btn("Drive " + icon("go"), start, "gold") +
      btn("Customise & upgrade", garage) +
      btn("Back", home),
  );
}
function clearInputs() {
  keys = {};
  if (typeof held !== "undefined" && held.clear) held.clear();
  drag = null;
  heldBoost = false;
}
function pause() {
  clearInputs();
  actions = [];
  panel(
    "pause",
    "Paused",
    btn("Resume", hud, "gold") +
      btn("Restart", start) +
      btn("Settings", () => settings(pause)) +
      btn("Touch: " + (cfg.simpleControls ? "Simple" : "Full"), () => {
        cfg.simpleControls = !cfg.simpleControls;
        save();
        pause();
      }) +
      btn("Perf Debug: " + (cfg.debugHud ? "On" : "Off"), () => {
        cfg.debugHud = !cfg.debugHud;
        save();
        updateDebugPanel(0);
        pause();
      }) +
      btn("Controls", () => controls(pause)) +
      btn("Main menu", home),
  );
}
let next,
  row,
  skip = 0;
function start() {
  simAccum = hudAccum = 0;
  corridor = cooldown = 0;
  drift = chain = comboTime = ringIndex = 0;
  heldBoost = false;
  last = performance.now();
  if (!ctx && window.AudioContext) {
    ctx = new AudioContext();
    osc = ctx.createOscillator();
    gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
  }
  ctx?.resume();
  world();
  traffic.forEach((o) => dispose(o.p));
  traffic = [];
  d =
    x =
    v =
    miss =
    hits =
    score =
    ko =
    jump =
    vy =
    bounce =
    roll =
    slow =
    boost =
    attack =
    cool =
    row =
    until =
      0;
  skip = 0;
  pulse = 0;
  next = 39;
  remain = 60;
  health = cap();
  steering = 0;
  loadTime = bike ? 0 : member() === 19 ? 0.05 : 0.35;
  side = 1;
  camSide = 0;
  sparks = cam = 0;
  jet = clocked = 0;

  ready = true;
  power = bike ? 3 : 100;
  hud();
  if (!bike) {
    notice = "LOADING STRETCHER";
    until = t + loadTime;
  }
}
function hud() {
  last = performance.now();
  actions = [];
  page("play", instruments());
  drawHUD();
}
function finish(win) {
  let reward = Math.floor(score / 100) + (win ? 150 : 0),
    unlock = win && !bike && city === cfg.open && city < 3,
    stars = win ? 1 + (remain >= 15 ? 1 : 0) + (hits === 0 ? 1 : 0) : 0,
    starBar = "★".repeat(stars) + "☆".repeat(3 - stars);
  if (unlock) cfg.open++;
  cfg.cash += reward;
  save();
  actions = [];
  panel(
    "result",
    win
      ? bike
        ? "Challenge won"
        : "Patient delivered"
      : health <= 0
        ? "Patient unstable"
        : remain <= 0
          ? "Time expired"
          : "Target missed",
    `<div style="text-align:center;font-size:28px;color:#ffd23b;letter-spacing:4px;margin-bottom:6px">${starBar}</div><small class=yellow>${cities[city]} · ${Math.floor(d)} M</small><p>Drive time <b>${clocked.toFixed(1)} s</b></p><p>Time left <b>${remain.toFixed(1)} s</b></p><p>Near misses <b>${miss}</b></p><p>Collisions <b>${hits}</b></p><p>${bike ? "Knockouts" : "Stability"} <b>${bike ? ko : Math.ceil((health * 100) / cap()) + "%"}</b></p><p>Score <b>${score}</b></p><p>Reward <b>+ ◈ ${reward}</b></p>${unlock ? cities[cfg.open] + " unlocked!" : ""}` +
      btn("Restart", start, "gold") +
      btn("Main menu", home),
  );
}
function toast(msg) {
  if (/COLLISION|KICK|PUNCH/.test(msg)) sparks = 0.52;
  burst(msg);
  notice = msg;
  until = t + 1;
}
function surge() {
  if (state !== "play" || boost > 0 || power < (bike ? 1 : 10)) return;
  power -= bike ? 1 : 6;
  boost = bike
    ? 2.7
    : 2.7 + (drive() === 1 ? 0.8 : 0) + (stats()[5] - 6) * 0.12;
  if (bike) toast("NITRO");
  else shock();
}
let kind;
function strike(k, direction) {
  if (cool > 0 || state !== "play") return;
  kind = k;
  let rival = traffic
    .filter((o) => o.k === "rider" && !o.done)
    .sort((a, b) => Math.abs(a.pos - d) - Math.abs(b.pos - d))[0];
  side = direction ?? (rival && rival.x < x ? -1 : 1);
  if (k === 2) buzz(18);
  attack = 0.34;
  cool = bike
    ? k === 1
      ? 0.4
      : 0.65
    : k === 1
      ? member() === 12
        ? 0.21
        : member() === 10
          ? 0.35
          : 0.44
      : drive() === 2 || member() === 6
        ? 0.32
        : 0.65;
}
function rows() {
  while (next < d + 156) {
    let lane = ((row * 3 + Math.floor(row / 3) + city) % 4) * 4 - 6,
      k =
        ((bike || arcade) && row % 2 === 0) ||
        (row % 11 === 5 && Math.floor(row / 11) % 2 === 1)
          ? "rider"
          : [
              "auto",
              "car",
              "hole",
              "bus",
              "ramp",
              "scooter",
              "barrier",
              "cow",
              "rickshaw",
              "breaker",
              "car",
            ][row % 11];
    spawn(
      lane,
      next,
      k,
      k === "rider"
        ? 25
        : ["hole", "ramp", "barrier", "cow", "breaker"].includes(k) ||
            row % 11 === 7
          ? 0
          : 11 + (row % 6),
    );
    if (row % 3 !== 0 || row % 5 === 2)
      spawn(lane > 0 ? lane - 8 : lane + 8, next + 3, "auto", 13);
    if (row % 6 === 3 && !bike) spawn(-lane, next + 14, "puddle", 0);
    if (row % 4 === 1)
      spawn(-lane, next + 17, row % 8 === 1 ? "kit" : "can", 0);
    next += 34 - city;
    row++;
  }
}
function playerHitbox() {
  return computePlayerHitbox({
    isBike: bike,
    isSmall: small(),
    vanId: van(),
    driverId: drive(),
  });
}
function tick(dt) {
  pulse = Math.max(0, pulse - dt);
  corridor = Math.max(0, corridor - dt);
  cooldown = Math.max(0, cooldown - dt);
  clocked += dt;
  loadTime -= dt;
  if (!bike && health > 0 && slow <= 0)
    health = Math.min(
      cap(),
      health +
        dt *
          ((member() === 16
            ? 2.6
            : member() === 18
              ? 1.4
              : member() === 15
                ? 0.85
                : 0) +
            (stats()[4] === 9 ? 1.25 : 0)),
    );
  jet -= dt;
  if (power < 100) ready = false;
  else if (!ready && !bike) {
    toast("BOOST READY!");
    ready = true;
  }
  remain -= dt;
  comboTime -= dt;
  if (down("ShiftLeft") && !down("ArrowDown")) {
    if (!heldBoost && boost <= 0 && power >= (bike ? 1 : 10)) {
      surge();
      heldBoost = true;
      soundFX(60, 245, 0.75, 0, "sawtooth");
    }
    if (heldBoost && boost > 0 && !bike) {
      power = Math.max(
        0,
        power -
          (dt * 94) /
            (2.7 + (drive() === 1 ? 0.8 : 0) + (stats()[5] - 6) * 0.12),
      );
      if (!power) boost = 0;
    }
  } else if (heldBoost) {
    boost = 0;
    heldBoost = false;
  }
  boost -= dt;
  slow -= dt;
  cool -= dt;
  attack -= dt;
  let dir = (down("ArrowRight") ? 1 : 0) - (down("ArrowLeft") ? 1 : 0);
  if (drag && !dir) dir = T.MathUtils.clamp((drag.goal - x) * 2, -1, 1);
  roll += (dir - roll) * Math.min(1, dt * (drive() === 3 ? 17 : 9));
  if (!small()) dir = roll;
  if (v > 30 && Math.abs(roll) > 0.63 && Math.abs(x) < 7 && jump === 0) {
    drift += dt;
    if (drift > 0.46) {
      award(200, "BHAUKAAL DRIFT", 16);
      drift = -0.45;
    }
  } else drift = 0;
  if (small()) {
    steering += (dir - steering) * Math.min(1, dt * 15);
    dir = steering;
  }
  x = T.MathUtils.clamp(
    x +
      dt *
        dir *
        (10 +
          cfg.handling +
          (bike
            ? 0
            : (stats()[2] - 6) * 1.05 +
              (drive() === 3 ? 2 : 0) +
              (member() === 6 ? 1.3 : 0))),
    -7.1,
    7.1,
  );
  v +=
    ((loadTime > 0 || down("ArrowDown")
      ? 0
      : slow > 0
        ? 19
        : jet > 0
          ? 83
          : boost > 0
            ? (bike
                ? 68
                : (boost > 1.85 ? 93 : 73) +
                  (drive() === 1 ? 12 : 0) +
                  (stats()[5] - 6) * 2) +
              cfg.boost * 3
            : bike
              ? 44
              : 44 + (stats()[0] - 6) * 1.35) +
      (down("ArrowUp") && !down("ArrowDown") && slow <= 0 && loadTime <= 0
        ? 8
        : 0) -
      v) *
    dt *
    (bike ? 4 : 4 + (stats()[1] - 6) * 0.46 + (drive() === 2 ? 1.8 : 0));
  let extra = Math.min(skip, dt * 42);
  skip -= extra;
  let prevD = d;
  d += dt * v + extra;
  if (!bike && boost <= 0) power = Math.min(100, power + dt * (7 + cfg.boost));
  bounce *= Math.exp(-dt * 6);
  if (jump > 0 || vy > 0) {
    vy -= 26 * dt;
    jump += vy * dt;
    if (jump <= 0) {
      jump = vy = 0;
      buzz(20);
      soundFX(125, 35, 0.21);
      bounce = -0.18;
      if (Math.abs(roll) > 0.62 && !bike) {
        injury(van() === 24 ? 1 : Math.max(0, 8 - cfg.suspension * 2));
        toast("ROUGH LANDING");
      } else toast("CLEAN LANDING");
    }
  }
  const ring =
    city === 2 ? 49 + 100 * ringIndex : city ? Infinity : [49, 1310][ringIndex];
  if (d >= ring) {
    ringIndex++;
    if (Math.abs(x) < 3.1) {
      jet = 1.8;
      award(250, "RUMI BOOST", 35);
      soundFX(90, 450, 0.6);
    }
  }
  rows();
  const hb = playerHitbox();
  for (let o of traffic) {
    let prevPos = o.pos;
    o.pos += dt * o.speed;
    let prevDz = prevPos - prevD;
    let dz = o.pos - d;
    if (!o.done && o.k === "rider" && dz < 55 && dz > 5)
      o.target = T.MathUtils.clamp(x + (x > 0 ? -2.1 : 2.1), -7, 7);
    if ((boost > 0 || corridor > 0) && !bike && o.speed && dz < (member() === 8 ? 80 : 55) && dz > 1 && !o.done)
      o.target = o.x > x ? 7.3 : -7.3;
    let rate = member() === 7 ? 12 : 6;
    o.x += T.MathUtils.clamp(o.target - o.x, -dt * rate, dt * rate);
    // Compute lateral distance & edge AFTER traffic completes movement
    let dx = Math.abs(x - o.x),
      edge = dx - o.w - hb.halfW;
    o.p.position.set(o.x + pathX(o.pos), 0, -o.pos);
    o.p.rotation.y = -Math.atan(slope(o.pos));
    if (o.blast > 0) {
      o.blast -= dt;
      let a = Math.min(1, (0.75 - o.blast) * 2);
      o.p.position.x += o.direction * (1 - (1 - a) ** 3) * 9;
      o.p.position.y = Math.sin(pi * a) * (o.k === "barrier" ? 2.5 : 0.46);
      o.p.rotation.z = o.direction * Math.sin(pi * a) * 0.48;
      o.p.rotation.y += o.direction * a * 0.59;
      if (a >= 1) o.p.visible = false;
    }
    if (o.done) continue;
    if (o.k === "kit" || o.k === "can") {
      o.p.position.y = 0.2 + 0.17 * Math.sin(5 * t);
      if (Math.abs(dz) < 2 && dx < 1.8 && jump < 1.8) {
        o.done = true;
        o.p.visible = false;
        if (o.k === "kit") {
          health = Math.min(cap(), health + 18);
          remain += 3;
          toast("MEDKIT +3 SEC");
        } else {
          power = bike ? Math.min(3, power + 1) : Math.min(100, power + 42);
          toast("NITRO +");
        }
      }
      continue;
    }
    if (
      o.k === "rider" &&
      attack > 0 &&
      (kind === 1 || (o.x - x) * side >= 0) &&
      Math.abs(dz) < (kind === 1 ? 4 : 3) &&
      dx < (kind === 1 ? 2.3 : 3.6) + (!bike && member() === 9 ? 1.7 : 0)
    ) {
      ko++;
      let prize = kind === 1 && member() === 14 && !bike ? 600 : 300;
      award(prize, kind === 1 ? "PUNCH!" : "KICK!", 30);
      o.done = true;
      side = o.x < x ? -1 : 1;
      o.p.rotation.z = -side * 0.94;
      o.target = side * (prize === 600 ? 14 : 8);
      o.blast = 0.75;
      o.direction = side;
      soundFX(154, 38, 0.24);
      continue;
    }
    if (
      !bike &&
      o.k === "barrier" &&
      (kind === 1 || (o.x - x) * side >= 0) &&
      attack > 0 &&
      dz > 0 &&
      dz < (member() === 9 ? 8 : 6) &&
      edge < (kind === 2 ? 1.6 : 0.8)
    ) {
      o.done = true;
      o.blast = 0.75;
      o.direction = side = o.x === x ? side : o.x < x ? -1 : 1;
      award(member() === 11 ? 300 : 100, "BARRIER BREAK", 20);
      sparks = 0.52;
      continue;
    }
    const clearance = COLLIDER_HEIGHT[o.k] ?? 0.65;
    if (jump > clearance && dz < 0) {
      o.done = true;
      continue;
    }
    if (o.k === "ramp" && Math.abs(dz) < 2 && dx < 1.65 && jump === 0) {
      leap(true);
      skip = van() === 24 && !bike ? 46 : 32;
      award(150, "STUNT", 25);
      o.done = true;
      continue;
    }
    if (o.k === "ramp") continue;
    if (!bike && o.k === "barrier" && member() === 13 && dz < 20 && dz > 0) {
      o.done = true;
      o.blast = 0.75;
      o.direction = 1;
      toast("GATE OPEN");
      continue;
    }
    if (sweptOverlap(prevDz, dz, o.l + hb.halfL) && edge < 0 && jump < (COLLIDER_HEIGHT[o.k] ?? 0.65)) {
      o.done = true;
      if (o.k === "breaker") {
        slow = 0.55;
        bounce = 0.28;
        toast("SPEED BREAKER");
        continue;
      }
      if (o.k === "cow") {
        slow = 1.2;
        v = 2;
        horn();
        toast("COW CROSSING");
        continue;
      }
      if (o.k === "puddle") {
        if (van() !== 23) {
          slow = 0.65;
          toast("WET ROAD");
        }
        continue;
      }
      if (o.k === "barrier" && member() === 11 && !bike) {
        injury(9);
        o.p.visible = false;
        toast("BARRIER BREAK");
        continue;
      }
      bounce = van() === 24 ? 0.13 : 0.31;
      if (o.k === "hole") {
        if (!bike && van() !== 24) injury(Math.max(0, 6 - cfg.suspension));
        toast("POTHOLE");
        continue;
      }
      hits++;
      buzz(55);
      comboTime = 0;
      remain -= 2;
      slow = 1.13;
      v = 13;
      jet = boost = 0;
      if (!bike) injury(18);
      toast("COLLISION  −2 S");
      o.p.visible = false;
    } else if (dz < -o.l - 2.4) {
      o.done = true;
      if (edge >= 0 && edge < 1 && o.speed) {
        miss++;
        award(100, "NEAR MISS", 22);
      }
    }
  }
  traffic = traffic.filter((o) => {
    if (o.pos < d - 22) {
      dispose(o.p);
      return false;
    }
    return true;
  });
  remain = Math.max(0, remain);
  health = Math.max(0, health);
  d = Math.min(d, 2500);
  if (!remain || !health || d >= 2500)
    return remain > 0 && health > 0 && !bike && d >= 2500
      ? celebrate()
      : finish(remain > 0 && health > 0 && (!bike || ko >= 3 + city));
}
sun = put(S, new T.DirectionalLight(0xffbf82, 4.2));
S.add(sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -29,
  right: 29,
  bottom: -29,
  top: 29,
  near: 0.1,
  far: 95,
});
sun.shadow.normalBias = 0.035;
R.shadowMap.type = T.PCFShadowMap;
S.add(new T.HemisphereLight(0xffe4d8, 0xb2a1a7, 2.03));
const sirenGlow = new T.PointLight(0xff2d44, 0, 18, 2);
sirenGlow.position.set(0, 2.4, 0);
S.add(sirenGlow);
function resize() {
  R.setPixelRatio(
    software ? 0.52 : cfg.quality
      ? Math.min(innerWidth < 800 ? 1.12 : 1.4, devicePixelRatio)
      : 0.8,
  );
  R.setSize(innerWidth, innerHeight);
  C.aspect = innerWidth / innerHeight;
  C.updateProjectionMatrix();
  R.shadowMap.enabled = cfg.quality && !software;
}
onresize = resize;
resize();
onkeydown = (e) => {
  if (state === "studio") {
    if (e.code === "Escape") exhibit ? openStudio(index) : closeStudio();
    if (e.code === "ArrowLeft") angle -= 0.52;
    if (e.code === "ArrowRight") angle += 0.52;
    return;
  }
  if (e.code === "F3") {
    e.preventDefault();
    cfg.debugHud = !cfg.debugHud;
    save();
    updateDebugPanel(0);
    return;
  }
  if (state === "play" && (e.code === "Space" || e.code.startsWith("Arrow")))
    e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === "Escape") {
    if (state === "play") pause();
    else if (state === "pause") hud();
    return;
  }
  if (state !== "play") return;

  action(e.code);
};
onkeyup = (e) => (keys[e.code] = false);
onblur = () => {
  clearInputs();
  if (state === "play") pause();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearInputs();
    if (state === "play") pause();
  }
});
window.addEventListener("orientationchange", () => {
  clearInputs();
  setTimeout(resize, 120);
});
onpointerdown = (e) => {
  if (!e.target.closest("button,section"))
    drag = { id: e.pointerId, a: e.clientX, x, angle, goal: x };
};
onpointermove = (e) => {
  if (drag?.id === e.pointerId) {
    drag.goal = drag.x + (26 * (e.clientX - drag.a)) / innerWidth;
    angle = drag.angle + (e.clientX - drag.a) * 0.012;
  }
};
onpointerup = onpointercancel = (e) => {
  if (drag?.id === e.pointerId) drag = null;
};
const FIXED_DT = 1 / 60;
let lastShadow = -Infinity,
  last = performance.now(),
  cam = 0,
  simAccum = 0,
  hudAccum = 0,
  fpsEma = 60,
  lowFpsTime = 0,
  adaptiveTier = 0,
  debugEl = null,
  debugAccum = 0;

function updateDebugPanel(dt) {
  if (!cfg.debugHud) {
    if (debugEl) {
      debugEl.remove();
      debugEl = null;
    }
    return;
  }
  if (!debugEl) {
    debugEl = document.createElement("div");
    debugEl.id = "perfDebug";
    debugEl.style.cssText =
      "position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:5000;background:#071329d9;border:1px solid #60eaff66;color:#92efff;font:12px/1.35 monospace;padding:4px 10px;border-radius:6px;pointer-events:none;white-space:nowrap";
    document.body.appendChild(debugEl);
  }
  debugAccum += dt;
  if (debugAccum >= 0.25 || dt === 0) {
    debugAccum = 0;
    const info = R.info;
    debugEl.textContent = `FPS: ${Math.round(fpsEma)} | Calls: ${info.render.calls} | Tris: ${info.render.triangles} | Geo: ${info.memory.geometries} | Tex: ${info.memory.textures} | Q: ${cfg.quality ? (adaptiveTier ? "AUTO" : "HIGH") : "LOW"}`;
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  if (contextLost) {
    last = now;
    return;
  }
  let rawDt = (now - last) / 1000;
  let dt = Math.min(0.1, Math.max(0.0001, rawDt));
  last = now;
  t += dt;
  // Smooth FPS estimate & adaptive quality scaling for mobile/low-end GPUs
  if (rawDt > 0.002) fpsEma = 1 / (0.92 / fpsEma + rawDt * 0.08);
  if (state === "play" && cfg.quality && !software) {
    if (fpsEma < 26) {
      lowFpsTime += dt;
      if (lowFpsTime > 2.5 && adaptiveTier < 2) {
        adaptiveTier++;
        lowFpsTime = 0;
        R.setPixelRatio(adaptiveTier === 1 ? 0.9 : 0.72);
        if (adaptiveTier >= 2) R.shadowMap.enabled = false;
      }
    } else {
      lowFpsTime = Math.max(0, lowFpsTime - dt * 0.5);
    }
  }
  if (state === "studio") {
    drawStudio();
    updateDebugPanel(dt);
    return;
  }
  if (state === "play") {
    simAccum = Math.min(simAccum + dt, 0.12);
    while (simAccum >= FIXED_DT && state === "play") {
      tick(FIXED_DT);
      simAccum -= FIXED_DT;
    }
    hudAccum += dt;
    if (hudAccum >= 0.066) {
      hudAccum = 0;
      drawHUD();
    }
  }
  updateDebugPanel(dt);
  if (state === "victory" && t >= finishAt) finish(true);
  let mobile = C.aspect < 0.8,
    studio = state === "garage",
    run = state === "play",
    menu = state === "home" || studio || state === "brief";
  for (let { light, s } of flash)
    light.color.set(
      cfg.calm || Math.sin(t * 15) * s > 0
        ? s === 1
          ? [blue, red, yellow][cfg.lights]
          : [red, blue, yellow][cfg.lights]
        : 0x303448,
    );
  // Dynamic emergency siren glow cast onto nearby traffic, walls & road
  if (sirenGlow) {
    const active = run || studio || menu;
    const allowGlow = active && !software && !cfg.calm && !mobile && cfg.quality && adaptiveTier === 0;
    sirenGlow.position.set(x, jump + 2.5, -d);
    sirenGlow.intensity = allowGlow ? (boost > 0 ? 4.5 : 2.6) : 0;
    sirenGlow.color.set(
      Math.sin(t * 15) > 0
        ? [blue, red, yellow][cfg.lights]
        : [red, blue, yellow][cfg.lights],
    );
  }
  if (gain) {
    gain.gain.setTargetAtTime(
      run && cfg.sound ? (boost > 0 ? 0.053 : 0.015) : 0,
      ctx.currentTime,
      0.03,
    );
    osc.frequency.value =
      boost > 0 && !bike ? 710 + 230 * Math.sin(t * 11) : 55 + v * 1.8;
  }
  if (run) streamRoad();
  moveMetro();
  sun.position.set(-21, 19, -25 - d);
  sun.target.position.set(0, 0, -d - 9);
  rain.position.set(0, -((t * 13) % 6), -d);
  road.position.x = -pathX(d);
  ripple();
  contact.position.set(x, .035, -d);
  contact.rotation.y = menu ? -.62 : -Math.atan(slope(d)) - roll * .17;
  contact.scale.set(bike || small() ? 1.8 : 4.6, bike || small() ? 3.4 : 7.4, 1);
  contact.material.opacity = .88 / (1 + jump);
  hero.position.set(x, jump + (bike ? bounce * Math.cos(28 * t) : 0), -d);
  hero.rotation.set(
    -bounce * 0.24 + (run && slow > 0 ? 0.045 : 0),
    studio ? angle : menu ? -0.62 : -Math.atan(slope(d)) - roll * 0.17,
    menu ? 0 : -roll * (bike || small() ? 0.32 : 0.068),
  );
  if (bike) {
    hero.children
      .filter((o) => o.name === "fire")
      .forEach((o) => (o.visible = run && boost > 0));
    for (let i = 0; i < 2; i++) {
      arms[i].rotation.y = attack > 0 && kind === 1 ? (1 - 2 * i) * 1.55 : 0;
      feet[i].rotation.z = attack > 0 && kind === 2 ? (2 * i - 1) * 1.4 : 0;
    }
  }
  camSide +=
    ((cameraMode === 0 ? (mobile ? 0.45 : 3.65) : 0) - camSide) *
    Math.min(1, dt * 6);
  if (state === "victory") {
    C.position.set(x + 3, 4.2, -d + 11);
    C.lookAt(x, 3, -d - 4);
  } else if (menu) {
    cam = 0;
    let off = mobile ? 0 : (-(studio ? 2.4 : 2.65) * C.aspect) / 1.65,
      dist = mobile
        ? Math.max(11, (bike ? 3.4 : 7.3) / C.aspect)
        : bike
          ? 6.6
          : 9.3;
    C.position.set(off, studio ? 4.4 : 3.47, dist);
    C.lookAt(off, mobile ? (studio ? (bike ? -1.2 : -2.3) : 1.48) : 1.77, 0);
  } else if (["play", "result", "pause"].includes(state)) {
    cam += (x - cam) * Math.min(1, dt * 9);
    let y = cfg.steady ? 0 : jump * 0.38;
    C.position.set(
      cam +
        camSide -
        slope(d) * (cameraMode === 2 ? 2 : mobile ? 17 : 10.7) +
        0,
      (cameraMode === 2 ? 22 : bike ? 4.5 : 4.86) + y,
      -d + (cameraMode === 2 ? 2 : mobile ? 17 : 10.7),
    );
    C.lookAt(
      cam * (mobile ? 1 : 0.79) - camSide * .73 +
        (mobile ? slope(d) * 9 : pathX(d + 13) - pathX(d)),
      (mobile ? 1.42 : 1.57) + y,
      -d - (cameraMode === 2 ? 3 : 9),
    );
  }
  particles(run, dt);
  effects(run, studio, dt);

  for (let part of parts) {
    let dz = -part.position.z - d;
    part.visible = dz >= -71 && dz < (software ? 111 : cfg.quality ? 184 : 125);
    if (part.visible)
      for (let a of part.children)
        if (a.userData.role !== undefined)
          a.visible = dz - a.position.z < (cfg.quality ? 50 : 25);
  }
  // Refresh the moving sun shadow at 30 Hz while retaining full-rate motion.
  R.shadowMap.autoUpdate = false;
  if (!run || now - lastShadow >= 32) {
    R.shadowMap.needsUpdate = true;
    lastShadow = now;
  }
  R.render(S, C);
}
home();
requestAnimationFrame(loop);
