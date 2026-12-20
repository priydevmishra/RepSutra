import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Box3,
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
import { buildMachine, CONTINUOUS } from './machines.ts';
import { createStage, setupRenderer } from './stage.ts';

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
 * Shows the .glb when one exists, otherwise a procedural model of the machine. A slow
 * turntable and a gentle "rep" of the moving parts run only while the sheet is open and the
 * tab is visible; dragging pauses both. With reduced motion it renders on demand only.
 */
export default function Equipment3D({
  id,
  category,
  url,
  fallback,
}: {
  id: string;
  category: string;
  url?: string | null;
  fallback: ReactNode;
}) {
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
    setupRenderer(renderer);
    el.appendChild(renderer.domElement);

    const stage = createStage(renderer);
    const { scene, camera } = stage;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !reduced;
    controls.dampingFactor = 0.08;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.9;
    controls.maxPolarAngle = Math.PI * 0.49;
    const render = () => renderer.render(scene, camera);
    if (reduced) controls.addEventListener('change', render);

    let idleTimer = 0;
    let interacting = false;
    controls.addEventListener('start', () => {
      interacting = true;
      controls.autoRotate = false;
      clearTimeout(idleTimer);
    });
    controls.addEventListener('end', () => {
      interacting = false;
      idleTimer = window.setTimeout(() => (controls.autoRotate = !reduced), 2500);
    });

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
    let rep: ((p: number) => void) | undefined;
    let cancelled = false;
    let raf = 0;
    const continuous = CONTINUOUS.has(id);

    const place = (o: Object3D) => {
      model = o;
      scene.add(o);
      const { radius } = stage.frame(o);
      const box = new Box3().setFromObject(o);
      controls.target.set(0, box.getSize(new Vector3()).y * 0.45, 0);
      controls.minDistance = radius * 1.2;
      controls.maxDistance = radius * 5;
      controls.update();
      resize();
      setState('ready');
      if (!reduced) loop();
    };

    // One rep every ~3.6 s: ease out, short hold, ease back. Calm, never snappy.
    const t0 = performance.now();
    let paused = 0;
    let pausedAt = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (interacting) {
        if (!pausedAt) pausedAt = performance.now();
      } else if (pausedAt) {
        paused += performance.now() - pausedAt;
        pausedAt = 0;
      }
      const t = ((pausedAt || performance.now()) - t0 - paused) / 1000;
      if (rep) {
        if (continuous) rep(t / 2.4);
        else {
          const ph = (t % 3.6) / 3.6;
          rep(
            0.5 -
              0.5 *
                Math.cos(Math.min(1, Math.max(0, ph < 0.5 ? ph * 2.4 : (1 - ph) * 2.4)) * Math.PI),
          );
        }
      }
      controls.update();
      render();
    };

    const procedural = () => {
      const b = buildMachine(id, category);
      rep = b.rep;
      place(b.root);
    };

    if (url) {
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
        url,
        (gltf) => {
          if (cancelled) return dispose(gltf.scene);
          gltf.scene.traverse((o) => {
            o.castShadow = true;
            o.receiveShadow = true;
          });
          place(gltf.scene);
        },
        undefined,
        () => !cancelled && procedural(),
      );
    } else {
      procedural();
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(idleTimer);
      ro.disconnect();
      controls.dispose();
      if (model) dispose(model);
      stage.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [id, category, url]);

  if (state === 'failed') return <>{fallback}</>;
  return (
    <div className="relative h-full w-full">
      {state === 'loading' && <div className="absolute inset-0">{fallback}</div>}
      <div
        ref={host}
        className={`h-full w-full touch-none ${state === 'ready' ? 'fade-in' : 'opacity-0'}`}
      />
    </div>
  );
}
