import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const cache = new Map();
const pending = new Map();

export function loadGLB(relPath) {
  if (typeof location !== "undefined" && location.protocol === "file:" && !window.rescueAssets) {
    return Promise.resolve(null);
  }
  if (cache.has(relPath)) return Promise.resolve(cache.get(relPath).clone(true));
  if (pending.has(relPath)) {
    return pending.get(relPath).then((m) => (m ? m.clone(true) : null));
  }
  const url = window.rescueAssets?.[relPath] ?? new URL("assets/" + relPath, document.baseURI).href;
  const p = new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene || gltf.scenes?.[0];
        if (root) {
          root.traverse((o) => {
            o.userData.shared = true;
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          cache.set(relPath, root);
        }
        pending.delete(relPath);
        resolve(root || null);
      },
      undefined,
      () => {
        pending.delete(relPath);
        resolve(null);
      },
    );
  });
  pending.set(relPath, p);
  return p.then((m) => (m ? m.clone(true) : null));
}

export function getLoadedCount() {
  return cache.size;
}
