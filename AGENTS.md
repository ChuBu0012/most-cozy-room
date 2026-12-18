# Blender Workshop — Cozy Room Project

Project workspace for modeling a stylized isometric cozy morning studio bedroom in Blender 4.2 via MCP (`blender-1`).

## Key Paths

- **Reference:** [ห้องนอนสตูดิโอแสนอบอุ่นยามเช้า.png](references/ห้องนอนสตูดิโอแสนอบอุ่นยามเช้า.png) — Isometric diorama, warm morning sunlight through blinds, light wood floor, soft white/pastel palette, rounded props, plants, glowing orb lamps, plushies.
- **Exports & Renders:** `output_blender/` — Save exported models (`.glb`, `.fbx`, `.blend`) and rendered previews here.
- **Skills:** `.agents/skills/` — Consult relevant domain skills before modeling/lighting/exporting:
  - Mood & style: `cozy-wholesome-mood`, `isometric-style`, `stylized-style`
  - Modeling & layout: `blender-modeler`, `prop-artist`, `environment-artist`, `set-dressing`
  - Shading & lookdev: `materials`, `lighting`, `rendering`, `lookdev`
  - Export: `export-pipeline`, `asset-optimization`

## Blender MCP Conventions

- **MCP Server:** `blender-1` (Blender 4.2.3 LTS, `BLENDER_EEVEE_NEXT`, unit scale `1.0` = 1 meter).
- **Safe Scripting:**
  - Look up shader nodes by `type` (e.g., `n.type == "BSDF_PRINCIPLED"`), never by localized name.
  - Set colors on Principled BSDF inputs (`Base Color`, `Roughness`, `Emission Color`); `material.diffuse_color` is viewport-only.
  - Read enum identifiers dynamically when needed rather than hardcoding.
- **Scene Organization:**
  - `COL_Room` (architecture: floor, walls, window, blinds)
  - `COL_Furniture` (bed, desk, chair, shelves, low cabinet)
  - `COL_Props` (plushies, books, plants, lamps, pegboard, rug)
  - `COL_Lighting` (sun, area fills, orb emissives, camera)
- **Naming:** `SM_<AssetName>` for meshes, `M_<MaterialName>` for materials, `COL_<Group>` for collections. Apply scale (`Ctrl+A` / `bpy.ops.object.transform_apply(scale=True)`) before modifiers or export.
- **Visual Verification:** `blender-1` runs on a remote Linux VM (`blender-vm`), so `look` may fail on local macOS temp paths. Render previews to `/tmp/` via `execute_blender_code` and transfer to `output_blender/` via base64 to inspect with `read_file`. Use the same `/tmp/` + base64 transfer for `.glb`/`.fbx` exports into `output_blender/`.
