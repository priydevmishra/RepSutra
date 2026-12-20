# Realistic demo body

`build_human.py` turns MakeHuman's CC0 assets into `apps/web/public/models/human.glb`.

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman
cd makehuman && git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs makehuman/data/targets/macrodetails makehuman/data/targets/torso makehuman/data/targets/armslegs
pip install numpy scipy
python3 build_human.py makehuman/makehuman/data ../../apps/web/public/models/human.glb
```

Environment knobs: `HEIGHT` (default 1.78 m before rig fitting) and `IDEAL` (MakeHuman ideal
proportions weight, default 1). The joints are refitted to the procedural rig in
`apps/web/src/features/session/rig.ts`; if the rig's lengths change, update `RIG` in the script.
