// Dev-only page: renders every procedural machine to a transparent WebP and prints them as
// JSON into #out, which `node scripts/render-thumbs.mjs` reads via headless Chrome.
import { WebGLRenderer } from 'three';
import seed from '../../../../packages/seed/equipment.json';
import { buildMachine } from '../../src/features/equipment/machines.ts';
import { createStage, setupRenderer } from '../../src/features/equipment/stage.ts';

const params = new URLSearchParams(location.search);
const size = Number(params.get('size') ?? 640);
const only = params.get('ids')?.split(',');
const type = params.get('type') ?? 'image/webp';

const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(size, size);
setupRenderer(renderer);
document.body.appendChild(renderer.domElement);

const out: Record<string, string> = {};
for (const e of seed as { id: string; category: string }[]) {
  if (only && !only.includes(e.id)) continue;
  const stage = createStage(renderer);
  const { root } = buildMachine(e.id, e.category);
  stage.scene.add(root);
  stage.frame(root, 0.8);
  stage.camera.aspect = 1;
  stage.camera.updateProjectionMatrix();
  renderer.render(stage.scene, stage.camera);
  out[e.id] = renderer.domElement.toDataURL(type, 0.8);
  stage.dispose();
}
document.getElementById('out')!.textContent = JSON.stringify(out);
document.title = 'done';
