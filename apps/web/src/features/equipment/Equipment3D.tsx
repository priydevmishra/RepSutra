import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type Material,
  type Mesh,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

function dispose(root: Object3D) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    mesh.geometry?.dispose();
    const mats = (
      Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
    ) as Material[];
    for (const m of mats) {
      for (const v of Object.values(m))
        if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
      m.dispose();
    }
  });
}

/**
 * The only WebGL canvas in the app. Plain three.js (no r3f) keeps this lazy chunk small.
 * Renders on demand: only when the model loads, the user drags, or the size changes.
 */
export default function Equipment3D({ url, fallback }: { url: string; fallback: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setState('failed');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(40, 1, 0.01, 100);
    scene.add(new HemisphereLight(new Color('#ffffff'), new Color('#8a8f96'), 1.6));
    const sun = new DirectionalLight('#ffffff', 1.6);
    sun.position.set(3, 5, 2);
    scene.add(sun);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = false;
    const render = () => renderer.render(scene, camera);
    controls.addEventListener('change', render);

    const resize = () => {
      const w = el.clientWidth || 300;
      const h = el.clientHeight || 300;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let model: Object3D | null = null;
    let cancelled = false;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loader.load(
      url,
      (gltf) => {
        if (cancelled) return dispose(gltf.scene);
        model = gltf.scene;
        const box = new Box3().setFromObject(model);
        const size = box.getSize(new Vector3()).length() || 1;
        const center = box.getCenter(new Vector3());
        model.position.sub(center);
        scene.add(model);
        camera.position.set(size * 0.75, size * 0.55, size * 0.75);
        camera.near = size / 100;
        camera.far = size * 10;
        camera.updateProjectionMatrix();
        controls.minDistance = size * 0.4;
        controls.maxDistance = size * 3;
        controls.target.set(0, 0, 0);
        controls.update();
        resize();
        setState('ready');
      },
      undefined,
      () => !cancelled && setState('failed'),
    );

    return () => {
      cancelled = true;
      ro.disconnect();
      controls.dispose();
      if (model) dispose(model);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [url]);

  if (state === 'failed') return <>{fallback}</>;
  return (
    <div className="relative h-full w-full">
      {state === 'loading' && <div className="absolute inset-0">{fallback}</div>}
      <div ref={host} className="h-full w-full touch-none" />
    </div>
  );
}
