/**
 * Studio stage shared by the 3D viewer and the thumbnail renderer: soft image-based light
 * from a small room environment, one shadow-casting key light, a cool rim light and a
 * transparent floor that only shows the contact shadow.
 */
import {
  ACESFilmicToneMapping,
  Box3,
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function setupRenderer(r: WebGLRenderer) {
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.outputColorSpace = SRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFSoftShadowMap;
  r.setClearColor(0x000000, 0);
}

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export type Stage = {
  scene: Scene;
  camera: PerspectiveCamera;
  /**
   * Frames the object: centres it on the floor and places the camera at a 3/4 view. Pass
   * `bounds` (world space) to frame a precomputed box, e.g. the union of an animation.
   */
  frame: (o: Object3D, fill?: number, bounds?: Box3) => { radius: number };
  dispose: () => void;
};

export function createStage(renderer: WebGLRenderer): Stage {
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.85;

  const camera = new PerspectiveCamera(30, 1, 0.05, 50);

  const key = new DirectionalLight('#fff6ec', 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);

  const rim = new DirectionalLight('#cfe6ff', 1.4);
  scene.add(rim);

  const floorShadow = new Mesh(
    new PlaneGeometry(1, 1),
    new ShadowMaterial({ opacity: 0.22, transparent: true }),
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.receiveShadow = true;
  scene.add(floorShadow);

  const blobTex = blobTexture();
  const blob = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.001;
  scene.add(blob);

  const frame = (o: Object3D, fill = 1, bounds?: Box3) => {
    const box = bounds?.clone() ?? new Box3().setFromObject(o);
    const c = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    o.position.x -= c.x;
    o.position.z -= c.z;
    o.position.y -= box.min.y;
    const radius = size.length() / 2;
    const fp = Math.max(size.x, size.z);
    floorShadow.scale.setScalar(fp * 3);
    blob.scale.set(size.x * 1.5 + 0.3, size.z * 1.5 + 0.3, 1);

    key.position.set(radius * 1.6, radius * 3, radius * 1.4);
    key.target.position.set(0, 0, 0);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -radius * 1.4;
    sc.right = sc.top = radius * 1.4;
    sc.near = 0.1;
    sc.far = radius * 8;
    sc.updateProjectionMatrix();
    rim.position.set(-radius * 2, radius * 1.5, -radius * 2);

    const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.98 * fill;
    const dir = new Vector3(0.78, 0.42, 1).normalize();
    camera.position.copy(dir.multiplyScalar(dist));
    camera.position.y += size.y * 0.1;
    camera.near = dist / 50;
    camera.far = dist * 10;
    camera.lookAt(0, size.y * 0.45, 0);
    camera.updateProjectionMatrix();
    return { radius };
  };

  return {
    scene,
    camera,
    frame,
    dispose: () => {
      env.dispose();
      pmrem.dispose();
      room.traverse((m) => (m as Mesh).geometry?.dispose());
      blobTex.dispose();
      floorShadow.geometry.dispose();
      blob.geometry.dispose();
    },
  };
}
