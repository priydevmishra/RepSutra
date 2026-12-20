import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { Box3, Group, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStage, setupRenderer } from '../equipment/stage.ts';
import { PATTERNS, patternFor } from './patterns.ts';
import { makeKit } from './props.ts';
import { bodyMaterial, createHuman, loadHuman, type HumanAsset } from './humanModel.ts';
import { intensities, loadFor } from './muscles.ts';
import { buildFigure, D, disposeTree, makeMaterials, type Figure } from './rig.ts';

const HUMAN_URL = '/models/human.glb';

/**
 * Animated 3D demo of an exercise: a realistic human body (public/models/human.glb) performing
 * the exercise's movement pattern on simple equipment, with the muscles it loads glowing red
 * (main movers deep red, helpers lighter, pulsing once per rep). If the body file can't load,
 * the procedural mannequin stands in. One WebGL canvas, created on mount and fully released on
 * unmount; it only draws while the tab is visible. With reduced motion it starts paused.
 */
export default function HumanDemo3D({
  exerciseId,
  name,
  interactive = true,
  fallback,
  primary,
  secondary,
}: {
  exerciseId: string;
  name?: string;
  /** Muscle words from the exercise, used for custom exercises with no built-in map. */
  primary?: string[];
  secondary?: string[];
  /** Drag to orbit. Off inside tappable areas (the workout player). */
  interactive?: boolean;
  fallback: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [playing, setPlaying] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const playingRef = useRef(playing);
  playingRef.current = playing;
  // Arrays from props change identity on re-render; key the effect on their contents.
  const muscleKey = JSON.stringify([primary ?? [], secondary ?? []]);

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

    let cleanup = () => {};
    let disposed = false;
    const setup = (asset: HumanAsset | null) => {
      const pattern = PATTERNS[patternFor(exerciseId, name)] ?? PATTERNS.idle!;
      const mats = makeMaterials();
      const rig = buildFigure(mats);
      let fig: Figure = rig;
      let setPulse = (_v: number) => {};
      if (asset) {
        const mat = bodyMaterial(asset);
        const [pri, sec] = JSON.parse(muscleKey) as [string[], string[]];
        mat.setHeat(intensities(loadFor(exerciseId, pri, sec)));
        setPulse = mat.setPulse;
        fig = createHuman(asset, rig, mat, { fist: pattern.fist, palm: pattern.palm });
      }
      const content = new Group();
      const propsG = new Group();
      content.add(fig.root, propsG);
      const props = pattern.props?.(makeKit(mats)) ?? [];
      for (const p of props) propsG.add(p.obj);
      content.rotation.y = (pattern.yaw ?? 0) * D;
      scene.add(content);

      const pose = (t: number) => {
        fig.apply(pattern.pose(t));
        for (const p of props) p.update?.(fig.state);
      };

      // Frame the whole animation (figure + attached props), not just one frame of it.
      const bounds = new Box3();
      for (let i = 0; i < 12; i++) {
        pose(i / 12);
        content.updateMatrixWorld(true);
        bounds.expandByObject(fig.root);
        for (const p of props) if (p.frame !== false) bounds.expandByObject(p.obj);
      }
      stage.frame(content, 1.02, bounds);
      const size = bounds.getSize(new Vector3());

      const controls = interactive ? new OrbitControls(camera, renderer.domElement) : null;
      if (controls) {
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI * 0.49;
        controls.target.set(0, size.y * 0.45, 0);
        const dist = camera.position.distanceTo(controls.target);
        controls.minDistance = dist * 0.45;
        controls.maxDistance = dist * 2;
        controls.update();
      }

      const render = () => renderer.render(scene, camera);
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

      // Start mid-way through the first rep so a paused demo still shows the movement.
      let clock = pattern.dur * 0.25;
      let last = performance.now();
      let raf = 0;
      const minFrame = interactive ? 0 : 1000 / 30;
      let lastDraw = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (document.hidden) {
          last = now;
          return;
        }
        if (now - lastDraw < minFrame) return;
        lastDraw = now;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (playingRef.current) clock += dt;
        const phase = (clock / pattern.dur) % 1;
        pose(phase);
        // The red glow swells toward the hardest point of each rep.
        setPulse(0.72 + 0.23 * (0.5 - 0.5 * Math.cos(phase * Math.PI * 2)));
        controls?.update();
        render();
      };
      pose(0.25);
      resize();
      setState('ready');
      raf = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        controls?.dispose();
        if (asset) rig.root.traverse(() => {}); // rig meshes are never added to the scene
        disposeTree(rig.root);
        disposeTree(content);
      };
    };
    loadHuman(HUMAN_URL)
      .catch(() => null)
      .then((asset) => !disposed && setup(asset));

    return () => {
      disposed = true;
      cleanup();
      stage.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [exerciseId, name, interactive, muscleKey]);

  if (state === 'failed') return <>{fallback}</>;
  return (
    <div className="relative h-full w-full">
      {state === 'loading' && <div className="absolute inset-0">{fallback}</div>}
      <div
        ref={host}
        className={`h-full w-full ${interactive ? 'touch-none' : ''} ${state === 'ready' ? 'fade-in' : 'opacity-0'}`}
      />
      {interactive && state === 'ready' && (
        <button
          type="button"
          onClick={() => setPlaying((x) => !x)}
          aria-label={playing ? 'Pause demo' : 'Play demo'}
          className="pressable absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card/80 text-fg shadow-raised backdrop-blur"
        >
          {playing ? <Pause size={18} strokeWidth={2} /> : <Play size={18} strokeWidth={2} />}
        </button>
      )}
    </div>
  );
}
