# Assets pipeline

Equipment models and thumbnails are hosted on the assets bucket (`VITE_ASSET_BASE_URL`), never bundled in the app.

## Equipment models (.glb)

1. Model low-poly (5k–20k triangles), real-world scale (1 unit = 1 m), one texture atlas.
2. Export glTF binary (`.glb`) from Blender.
3. Optimize (meshopt geometry + WebP textures). Target ≤ 1 MB:
   ```
   npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp
   ```
4. Upload to the bucket as `equipment/<id>.glb`.
5. Set the URL (relative paths are resolved against the asset base URL):
   ```sql
   update equipment set model_url = 'equipment/leg_press.glb' where id = 'leg_press';
   ```
   The 3D button appears on that card automatically.

To test the viewer with any model, upload any `.glb` and set one row's `model_url` to it (a full `https://` URL also works).

## Procedural models and bundled thumbnails (until real models exist)

The app ships procedural three.js versions of every seed item (`apps/web/src/features/equipment/machines.ts`) and renders their thumbnails into `apps/web/public/equipment/<id>.webp`. After changing a model, start `pnpm dev` in `apps/web` and run `node scripts/render-thumbs.mjs <path-to-chrome>`. A hosted `thumbnail_url` or `model_url` always takes priority.

## Thumbnails

`blender_render_thumbs.py` renders a 512 × 512 transparent PNG per model with a fixed 3/4 camera and soft studio light:

```
blender -b -P assets-pipeline/blender_render_thumbs.py -- path/to/glb-folder path/to/out-folder
```

Convert to WebP (≤ 30 KB each), upload as `equipment/<id>.webp`, then:

```sql
update equipment set thumbnail_url = 'equipment/leg_press.webp' where id = 'leg_press';
```

## Exercise frames

Two frames (start/end) per exercise, WebP, 480 px wide, ≤ 30 KB each, uploaded as `exercises/<id>/0.webp` and `1.webp`, then:

```sql
update exercises set media_frames = array['exercises/bench/0.webp','exercises/bench/1.webp'] where id = 'barbell_bench_press';
```

Check the licence of any third-party images first (see DECISIONS.md).
