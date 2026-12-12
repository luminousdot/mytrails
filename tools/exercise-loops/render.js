// Render page for the exercise loops (dev only). Loads a Quaternius base
// character (CC0), poses its skeleton from key poses in poses.js, keeps the
// planted foot still, and renders a flat-shaded side view on a transparent
// background. window.renderLoop(name, theme) posts every frame to serve.py.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { LOOPS } from "./poses.js";

const SIZE = 352; // px; shown at 176 css px on the site (2x)
const FPS = 24;

const THEMES = {
  // Brand body colour per site theme, plus the step/prop tone.
  light: { body: 0x2f6f6a, prop: 0xc9c4b8 },
  dark: { body: 0x8fd3c8, prop: 0x6b6a62 },
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.setClearColor(0x000000, 0);
document.getElementById("stage").appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
const key = new THREE.DirectionalLight(0xffffff, 1.4);
key.position.set(3, 4, 2);
scene.add(key);

// Side view: camera on +X looking at the origin; figure faces +Z, so it faces left... see `facing` below.
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(6, 1, 0);
camera.lookAt(0, 1, 0);

const params = new URLSearchParams(location.search);
const MODEL = params.get("model") === "female" ? "Superhero_Female_FullBody" : "Superhero_Male_FullBody";

const gltf = await new GLTFLoader().loadAsync(`./model/${MODEL}.gltf`).catch((e) => {
  log(String(e));
  throw e;
});
const root = gltf.scene;
scene.add(root);

const bones = {};
root.traverse((o) => {
  if (o.isBone) bones[o.name] = o;
});
const rest = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]));
const materials = [];
root.traverse((o) => {
  if (!o.isMesh) return;
  // Flat brand colour instead of the game textures; hide eyes/face detail meshes.
  o.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  materials.push(o.material);
  o.frustumCulled = false;
});

const props = new THREE.Group();
const weights = [];
scene.add(props);
const propMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1 });

function log(s) {
  document.getElementById("log").textContent += s + "\n";
}

// ---------- Posing ----------

const euler = new THREE.Euler();
const q = new THREE.Quaternion();

/** Pose = { boneName: [x, y, z] degrees }, applied on top of the rest pose. */
function applyPose(pose) {
  for (const [name, r] of Object.entries(rest)) bones[name].quaternion.copy(r);
  for (const [name, deg] of Object.entries(pose)) {
    const b = bones[name];
    if (!b) continue;
    euler.set(...deg.map((d) => THREE.MathUtils.degToRad(d)), "XYZ");
    b.quaternion.multiply(q.setFromEuler(euler));
  }
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
}

const tmp = new THREE.Vector3();
function worldOf(name) {
  return bones[name].getWorldPosition(tmp).clone();
}

/** Mix two poses, t in 0..1. */
function mix(a, b, t) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? [0, 0, 0];
    const y = b[k] ?? [0, 0, 0];
    out[k] = x.map((v, i) => v + (y[i] - v) * t);
  }
  return out;
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function poseAt(loop, u) {
  const k = loop.keys;
  for (let i = 0; i < k.length - 1; i++) {
    if (u >= k[i].at && u <= k[i + 1].at) {
      const span = k[i + 1].at - k[i].at || 1;
      return mix(k[i].pose, k[i + 1].pose, ease((u - k[i].at) / span));
    }
  }
  return k[k.length - 1].pose;
}

/** Pose the figure for share u of the loop and pin the planted foot to its spot. */
function place(loop, u) {
  applyPose(poseAt(loop, u));
  if (loop.plant) {
    const foot = worldOf(loop.plant.bone);
    root.position.add(new THREE.Vector3(...loop.plant.at).sub(foot));
    root.updateMatrixWorld(true);
  }
  // Kettlebells hang straight down from the hands.
  weights.forEach((w, i) => w.position.copy(worldOf(i ? "hand_r" : "hand_l")));
}

function setScene(loop, theme) {
  const t = THEMES[theme];
  materials.forEach((m) => m.color.setHex(t.body));
  propMat.color.setHex(t.prop);
  props.clear();
  // A thin floor so the figure stands on something.
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, loop.floor ?? 1.1), propMat);
  floor.position.set(0, -0.006, loop.frame[0]);
  props.add(floor);
  weights.length = 0;
  if (loop.weights) {
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Group();
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), propMat);
      bell.position.y = -0.09;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 24), propMat);
      handle.position.y = -0.01;
      handle.rotation.y = Math.PI / 2;
      w.add(bell, handle);
      props.add(w);
      weights.push(w);
    }
  }
  for (const p of loop.props ?? []) {
    if (p.kind === "box") {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...p.size), propMat);
      m.position.set(...p.at);
      props.add(m);
    }
  }
  const [cx, cy, half] = loop.frame; // centre (z, y) and half-height in metres
  camera.left = -half;
  camera.right = half;
  camera.top = half;
  camera.bottom = -half;
  camera.position.set(6, cy, cx);
  camera.lookAt(0, cy, cx);
  camera.updateProjectionMatrix();
}

window.preview = (name, u = 0, theme = "light") => {
  const loop = LOOPS[name];
  setScene(loop, theme);
  place(loop, u);
  renderer.render(scene, camera);
  return "ok";
};

window.renderLoop = async (name, theme) => {
  const loop = LOOPS[name];
  setScene(loop, theme);
  const frames = Math.round(loop.seconds * FPS);
  for (let i = 0; i < frames; i++) {
    place(loop, i / frames);
    renderer.render(scene, camera);
    await fetch(`/frame?loop=${name}&theme=${theme}&i=${i}`, { method: "POST", body: renderer.domElement.toDataURL("image/png") });
  }
  return frames;
};

/** Debug: world positions of the main joints in the current pose (metres). */
window.joints = () =>
  Object.fromEntries(
    ["pelvis", "spine_03", "Head", "thigh_r", "calf_r", "foot_r", "ball_r", "thigh_l", "calf_l", "foot_l", "upperarm_r", "lowerarm_r", "hand_r"].map((n) => [
      n,
      worldOf(n).toArray().map((v) => +v.toFixed(3)),
    ]),
  );
window.applyPose = (p) => {
  applyPose(p);
  renderer.render(scene, camera);
  return window.joints();
};
window.THREE = THREE;
window.bones = bones;
log(`loaded ${MODEL}: ${Object.keys(bones).length} bones`);
window.ready = true;
