"""
Antigravity Studio v3.0 — Headless Blender 4.5 LTS Verification Scene
======================================================================
Demonstrates true 3D-to-2D Monument-Valley / Saul-Bass Architectural Colonnade +
Revolving Brushed-Brass Armillary + Volumetric God-Ray Fog + Grease Pencil v3 LineArt!
Invoked cleanly via `blender_kit.py`.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy  # type: ignore

# Allow importing sibling studio/core/blender_kit.py inside Blender Python
CORE_DIR = str(Path(__file__).resolve().parent)
if CORE_DIR not in sys.path:
    sys.path.insert(0, CORE_DIR)

import blender_kit as bk  # noqa: E402


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", default="still")
    ap.add_argument("--frame", type=int, default=30)
    ap.add_argument("--fstart", type=int, default=1)
    ap.add_argument("--fend", type=int, default=60)
    ap.add_argument("--w", type=int, default=1920)
    ap.add_argument("--h", type=int, default=1080)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--engine", default="BLENDER_EEVEE_NEXT")
    ap.add_argument("--samples", type=int, default=32)
    ap.add_argument("--out", default="")
    ap.add_argument("--out-dir", default="")
    return ap.parse_args(argv)


def build_scene(args):
    scene = bk.reset_scene(
        w=args.w, h=args.h, fps=args.fps,
        engine=args.engine, samples=args.samples,
        view_transform="AgX", look="AgX - Medium High Contrast",
    )
    bk.setup_world_atmosphere(
        scene,
        bg_color=(0.016, 0.024, 0.042, 1.0),
        bg_strength=0.40,
        fog_density=0.014,
        fog_color=(0.78, 0.84, 0.94, 1.0),
        fog_anisotropy=0.62,
    )

    # Dedicated collection for Grease Pencil v3 LineArt tracing
    arch_col = bpy.data.collections.new("Architecture")
    scene.collection.children.link(arch_col)

    def link_arch(obj):
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        arch_col.objects.link(obj)
        return obj

    # Materials: Stylized 3-tone architectural stone + obsidian floor + brushed brass + molten sun core
    mat_stone = bk.create_stylized_toon_material(
        "MonumentStone",
        lit_color=(0.94, 0.89, 0.80, 1.0),
        mid_color=(0.56, 0.54, 0.56, 1.0),
        shadow_color=(0.14, 0.17, 0.25, 1.0),
        rim_color=(1.0, 0.78, 0.38, 1.0),
        rim_strength=0.42,
    )
    mat_floor = bk.create_pbr_material("ObsidianFloor", base_color=(0.04, 0.055, 0.085, 1.0), metallic=0.25, roughness=0.22, coat_weight=0.6)
    mat_brass = bk.create_pbr_material("BrushedBrass", base_color=(0.93, 0.72, 0.30, 1.0), metallic=0.95, roughness=0.18)
    mat_core = bk.create_pbr_material("MoltenCore", base_color=(1.0, 0.76, 0.24, 1.0), emission_color=(1.0, 0.68, 0.18, 1.0), emission_strength=14.0)

    # Ground plane
    bpy.ops.mesh.primitive_plane_add(size=44, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.data.materials.append(mat_floor)

    # Stepped Monument Altar Plinth
    for idx, (r, h, z) in enumerate([(2.4, 0.30, 0.15), (1.75, 0.34, 0.47), (1.25, 0.26, 0.77)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=h, location=(0, 0, z))
        obj = link_arch(bpy.context.active_object)
        obj.data.materials.append(mat_stone)

    # Semicircular Classical Colonnade Columns + Architrave Lintels (gives dramatic 3D perspective!)
    col_count = 7
    col_radius = 6.2
    for i in range(col_count):
        ang = math.radians(-18 + i * 36)
        cx = math.cos(ang) * col_radius
        cy = math.sin(ang) * col_radius + 1.4
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.34, depth=5.2, location=(cx, cy, 2.6))
        col_obj = link_arch(bpy.context.active_object)
        col_obj.data.materials.append(mat_stone)
        # Column capital block
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, 5.32))
        cap = link_arch(bpy.context.active_object)
        cap.scale = (0.92, 0.92, 0.24)
        cap.data.materials.append(mat_stone)

    # Hero Revolving Brass Armillary Sphere + Glowing Molten Core
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.46, location=(0, 0, 2.55))
    core = bpy.context.active_object
    core.data.materials.append(mat_core)

    rings = []
    for idx, (maj_r, min_r, tilt) in enumerate([(1.65, 0.055, (0.35, 0.2, 0.0)), (1.25, 0.042, (-0.5, 0.8, 0.2)), (0.90, 0.032, (0.9, -0.4, 0.3))]):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=72, minor_segments=16,
            major_radius=maj_r, minor_radius=min_r,
            location=(0, 0, 2.55), rotation=tilt,
        )
        ring = link_arch(bpy.context.active_object)
        ring.data.materials.append(mat_brass)
        rings.append((ring, tilt, idx))

    # Keyframe smooth armillary rotation across frames
    f_end = max(args.fend, args.frame + 1, 60)
    for ring, tilt, idx in rings:
        ring.rotation_euler = tilt
        ring.keyframe_insert(data_path="rotation_euler", frame=1)
        speed = (0.8 + idx * 0.55) * (1 if idx % 2 == 0 else -1)
        ring.rotation_euler = (tilt[0] + speed * 0.7, tilt[1] + speed * 1.1, tilt[2] + speed * 0.4)
        ring.keyframe_insert(data_path="rotation_euler", frame=f_end)

    # Cinema Three-Point Lighting + Core Point Light
    bk.add_cinema_three_point_lights(
        scene,
        target=(0.0, 0.0, 2.1),
        key_pos=(6.2, -6.2, 8.4), key_energy=3200.0,
        rim_pos=(-6.5, 5.2, 4.8), rim_energy=1500.0,
        fill_pos=(-4.8, -6.0, 3.2), fill_energy=280.0,
    )
    core_l = bpy.data.lights.new("CoreWarm", "POINT")
    core_l.color = (1.0, 0.72, 0.28)
    core_l.energy = 420.0
    core_l.shadow_soft_size = 0.4
    core_l_obj = bpy.data.objects.new("CoreWarm", core_l)
    core_l_obj.location = (0.0, 0.0, 2.55)
    scene.collection.objects.link(core_l_obj)

    # Smooth 3D Camera Dive with subtle optical DOF
    bk.add_camera_track(
        scene,
        start_loc=(-1.4, -10.8, 3.0),
        end_loc=(0.9, -7.8, 2.45),
        target_loc=(0.0, 0.0, 2.25),
        lens_mm=36.0,
        dof_fstop=4.0,
        frame_start=1,
        frame_end=f_end,
    )

    # Grease Pencil v3 LineArt tracing crisp architectural 3D-to-2D hand-inked contours!
    bk.add_lineart_grease_pencil(
        scene,
        source_collection=arch_col,
        line_color=(0.05, 0.07, 0.10, 1.0),
        thickness=16.0,
        crease_threshold=0.58,
        noise_pos=0.003,
        noise_thickness=0.18,
    )

    return scene


def main():
    args = parse_args()
    scene = build_scene(args)
    if args.mode == "still":
        scene.frame_set(args.frame)
        scene.render.filepath = args.out
        bpy.ops.render.render(write_still=True)
    else:
        scene.frame_start = args.fstart
        scene.frame_end = args.fend
        scene.render.filepath = str(Path(args.out_dir) / "frame_")
        bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    main()
