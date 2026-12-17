// Foot tracking by WebAR.rocks.hand (MIT, files in public/try-on/v1). It runs on the phone, and no video is sent anywhere.
// The library needs its own older three.js, loaded as a global, so its objects are typed loosely here.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { preload } from "react-dom";

declare const THREE: any;
declare const HandTrackerThreeHelper: any;

// Browsers keep these files for a year, so a changed file needs a new folder name.
const FILES = "/try-on/v1";
const SCRIPTS = ["WebARRocksHand.js", "three.min.js", "GLTFLoader.js", "HandTrackerThreeHelper.js", "OneEuroLMStabilizer.js"];
// What the tracker has learned about feet. By far the biggest file.
const NETWORK = { url: `${FILES}/NN_FOOT_31.json`, bytes: 19_597_238 };

// Where a right shoe sits on the tracked foot, measured on photos of feet.
// x points to the shoe's right, y to the toe, z up the leg.
const SHOE = { length: 1.17, centerX: -0.025, centerY: -0.005, soleZ: -0.289 };
// The invisible foot and leg must shrink and move with SHOE, or they cut holes in the top of the shoe.
const OCCLUDER = { scale: 0.855, x: -0.0025, y: -0.0587, z: -0.022 };

/** One tracked foot. The library was made for hands first, hence the name. Landmarks run from -1 to 1 across the screen. */
export type Foot = { isDetected: boolean; detected: number; isRightHand: boolean; landmarks: [number, number][] };

export class CameraError extends Error {}

let network: Promise<string> | undefined;

/** Downloads the tracker once, however often it's asked. Safe to call before the camera is wanted. */
export function downloadTracker(onProgress: (done: number) => void) {
  for (const name of SCRIPTS) preload(`${FILES}/${name}`, { as: "script" });
  network ??= fetchNetwork(onProgress).catch((error) => {
    network = undefined;
    throw error;
  });
  return network;
}

async function fetchNetwork(onProgress: (done: number) => void) {
  const response = await fetch(NETWORK.url, { priority: "low" });
  if (!response.ok || !response.body) throw new Error(`Could not load the tracker: ${response.status}`);
  const parts: BlobPart[] = [];
  let received = 0;
  const reader = response.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    parts.push(part.value);
    received += part.value.length;
    onProgress(Math.min(1, received / NETWORK.bytes));
  }
  return URL.createObjectURL(new Blob(parts));
}

const scripts = new Map<string, Promise<void>>();

/** Scripts download side by side but run in the order they were added. Each runs once, also when someone tries again. */
function loadScript(name: string) {
  const loaded = scripts.get(name) ?? new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = false;
    script.src = `${FILES}/${name}`;
    script.onload = () => resolve();
    script.onerror = () => {
      scripts.delete(name);
      reject(new Error(`Could not load ${name}`));
    };
    document.head.append(script);
  });
  scripts.set(name, loaded);
  return loaded;
}

const loadModel = (url: string) =>
  new Promise<any>((resolve, reject) => new THREE.GLTFLoader().load(url, (gltf: any) => resolve(gltf.scene), undefined, reject));

/** Unpacks a compressed shape into plain numbers, because the library can't mirror compressed ones for the left foot. */
function unpack(attribute: any) {
  const { count, itemSize } = attribute;
  const max: Record<string, number> = { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 };
  const divisor = attribute.normalized ? (max[(attribute.array ?? attribute.data.array).constructor.name] ?? 1) : 1;
  const out = new Float32Array(count * itemSize);
  const read = ["getX", "getY", "getZ", "getW"];
  for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = attribute[read[k]](i) / divisor;
  return new THREE.BufferAttribute(out, itemSize);
}

/** Our models have the toe along +x and up along +y. Turns, scales and places one to match SHOE. */
function fitShoe(scene: any) {
  scene.updateMatrixWorld(true);
  const turn = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  const shoe = new THREE.Group();
  const box = new THREE.Box3();
  scene.traverse((part: any) => {
    if (!part.isMesh) return;
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries<any>(part.geometry.attributes)) {
      if (["position", "normal", "uv"].includes(name)) geometry.setAttribute(name, unpack(attribute));
    }
    const index = part.geometry.index;
    geometry.setIndex(index ? Array.from(index.array as ArrayLike<number>) : Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(turn, part.matrixWorld));
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox);
    // Shiny metal needs surroundings to reflect. Without them it turns black.
    part.material.metalness = 0;
    part.material.metalnessMap = null;
    const mesh = new THREE.Mesh(geometry, part.material);
    mesh.frustumCulled = false;
    shoe.add(mesh);
  });
  const scale = SHOE.length / (box.max.y - box.min.y);
  const place = new THREE.Matrix4()
    .makeTranslation(
      SHOE.centerX - (scale * (box.min.x + box.max.x)) / 2,
      SHOE.centerY - (scale * (box.min.y + box.max.y)) / 2,
      SHOE.soleZ - scale * box.min.z,
    )
    .scale(new THREE.Vector3(scale, scale, scale));
  for (const mesh of shoe.children) mesh.geometry.applyMatrix4(place);
  return shoe;
}

/** Starts the camera and puts the shoe on up to two feet. */
export async function startTryOn(options: { modelUrl: string; video: HTMLCanvasElement; overlay: HTMLCanvasElement; onProgress: (done: number) => void; onFeet: (feet: Foot[]) => void }) {
  const { modelUrl, video, overlay, onProgress, onFeet } = options;
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError("The camera only works on a secure (https) page.");
  const [networkUrl] = await Promise.all([downloadTracker(onProgress), ...SCRIPTS.map(loadScript)]);

  const size = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    return [Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio)] as const;
  };
  for (const canvas of [video, overlay]) [canvas.width, canvas.height] = size();

  // Tracking settings come from the library's foot demo. The search sizes and overlaps were tuned on photos of feet.
  const three = await HandTrackerThreeHelper.init({
    poseLandmarksLabels: ["ankleBack", "ankleOut", "ankleIn", "ankleFront", "heelBackOut", "heelBackIn", "pinkyToeBaseTop", "middleToeBaseTop", "bigToeBaseTop"],
    enableFlipObject: true,
    freeZRot: false,
    threshold: 0.9,
    scanSettings: {
      multiDetectionSearchSlotsRate: 0.5,
      multiDetectionMaxOverlap: 0.9,
      multiDetectionOverlapScaleXY: [0.5, 1],
      multiDetectionEqualizeSearchSlotScale: true,
      multiDetectionForceSearchOnOtherSide: true,
      multiDetectionForceChirality: 1,
      disableIsRightHandNNEval: true,
      overlapFactors: [2, 2, 1],
      translationScalingFactors: [0.3, 0.3, 1],
      nScaleLevels: 4,
      scale0Factor: 1.15,
    },
    VTOCanvas: overlay,
    handTrackerCanvas: video,
    NNsPaths: [networkUrl],
    maxHandsDetected: 2,
    stabilizationSettings: { NNSwitchMask: { isRightHand: false, isFlipped: false } },
    landmarksStabilizerSpec: { minCutOff: 0.001, beta: 20 },
    callbackTrack: (feet: Foot[]) => onFeet(feet.filter((f) => f.isDetected)),
  }).catch((reason: unknown) => {
    throw reason === "WEBCAM_UNAVAILABLE"
      ? new CameraError("We couldn't use your camera. Allow camera access for this site, then try again.")
      : reason;
  });

  three.renderer.outputEncoding = THREE.sRGBEncoding;
  const sun = new THREE.DirectionalLight(0xffffff, 0.7);
  sun.position.set(0.3, 1, 0.6);
  three.scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b4ae, 0.9), sun);

  const [shoe, leg] = await Promise.all([loadModel(modelUrl), loadModel(`${FILES}/occluder.glb`)]);
  HandTrackerThreeHelper.add_threeObject(fitShoe(shoe));
  // An invisible leg, so the real one hides the parts of the shoe behind it.
  const occluder = leg.children[0];
  occluder.scale.multiplyScalar(OCCLUDER.scale);
  occluder.position.add(new THREE.Vector3(OCCLUDER.x, OCCLUDER.y, OCCLUDER.z));
  HandTrackerThreeHelper.add_threeOccluder(occluder);

  window.addEventListener("resize", () => HandTrackerThreeHelper.resize(...size()));
}
