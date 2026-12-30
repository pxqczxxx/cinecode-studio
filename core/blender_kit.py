r"""
Antigravity Studio v3.0 — Headless Blender 4.5 LTS Python Studio Kit (`blender_kit.py`)
========================================================================================
Dual-use module:
  A) Run from system Python as a deterministic CLI driver for headless Blender renders:
       python core/blender_kit.py --script scene.py --out out.png --mode still
       python core/blender_kit.py --script scene.py --out out.mp4 --mode anim --frames 1..120
  B) Imported inside Blender 4.5 LTS scene scripts (`import blender_kit as bk`) for:
       - `reset_scene(...)` (Eevee Next / Cycles RTX OptiX GPU, AgX color management, exact CFR)
       - `setup_world_atmosphere(...)` (real 3D volumetric scatter mist & god-rays)
       - `add_cinema_three_point_lights(...)` (warm key, cool rim, subtle fill)
       - `create_pbr_material(...)` & `create_stylized_toon_material(...)` (3D-to-2D cel/gouache shader)
       - `add_lineart_grease_pencil(...)` (Blender 4.5 GPv3 LINEART + GREASE_PENCIL_NOISE hand-inked contours!)
       - `add_camera_track(...)` (smooth 3D camera flythrough + optional real optical DOF)
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import sys as _sys
import time
from pathlib import Path

_STUDIO_ROOT = Path(__file__).resolve().parents[1]
if str(_STUDIO_ROOT) not in _sys.path:
    _sys.path.insert(0, str(_STUDIO_ROOT))
from core.env_paths import WORKSPACE_ROOT, find_blender, find_ffmpeg  # noqa: E402

DEFAULT_BLENDER_EXE = Path(find_blender() or "blender")
FFMPEG = find_ffmpeg()


# ==============================================================================
# PART B: INSIDE-BLENDER 4.5 LTS SCENE BUILDER API
# ==============================================================================
def _require_bpy():
    import bpy  # type: ignore
    return bpy


def reset_scene(
    w: int = 1920,
    h: int = 1080,
    fps: int = 60,
    engine: str = "BLENDER_EEVEE_NEXT",
    samples: int = 32,
    transparent_bg: bool = False,
    view_transform: str = "AgX",
    look: str = "AgX - Medium High Contrast",
):
    bpy = _require_bpy()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    scene.render.resolution_x = int(w)
    scene.render.resolution_y = int(h)
    scene.render.resolution_percentage = 100
    scene.render.fps = int(fps)
    scene.render.fps_base = 1.0
    scene.render.film_transparent = bool(transparent_bg)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent_bg else "RGB"
    scene.render.image_settings.color_depth = "8"

    # Color management (AgX gives cinematic highlight rolloff, zero blown-out neon clipping!)
    try:
        scene.view_settings.view_transform = view_transform
        if look:
            scene.view_settings.look = look
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.0

    eng_norm = engine.upper()
    if eng_norm in ("CYCLES", "CYCLES_OPTIX", "OPTIX"):
        scene.render.engine = "CYCLES"
        scene.cycles.device = "GPU"
        scene.cycles.samples = int(samples)
        scene.cycles.use_denoising = True
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type in ("OPTIX", "CUDA")
    else:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        scene.eevee.taa_render_samples = int(samples)
        scene.eevee.use_shadows = True
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True
        if hasattr(scene.eevee, "volumetric_tile_size"):
            scene.eevee.volumetric_tile_size = "4"

    return scene


def setup_world_atmosphere(
    scene,
    bg_color=(0.015, 0.022, 0.040, 1.0),
    bg_strength: float = 0.45,
    fog_density: float = 0.018,
    fog_color=(0.75, 0.80, 0.92, 1.0),
    fog_anisotropy: float = 0.55,
):
    bpy = _require_bpy()
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = bg_color
    bg.inputs["Strength"].default_value = bg_strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    if fog_density > 0:
        vol = nt.nodes.new("ShaderNodeVolumeScatter")
        vol.inputs["Color"].default_value = fog_color
        vol.inputs["Density"].default_value = fog_density
        vol.inputs["Anisotropy"].default_value = fog_anisotropy
        nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    return world


def shade_smooth(obj):
    """Applies smooth shading cleanly to curved mesh objects without breaking Grease Pencil contours."""
    if obj and obj.type == "MESH" and obj.data:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def _point_at(obj, target_xyz):
    from mathutils import Vector  # type: ignore
    direction = Vector(target_xyz) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def add_cinema_three_point_lights(
    scene,
    target=(0.0, 0.0, 1.2),
    key_pos=(6.5, -5.5, 7.5),
    key_color=(1.0, 0.84, 0.58),
    key_energy: float = 2400.0,
    rim_pos=(-6.0, 5.5, 4.2),
    rim_color=(0.38, 0.72, 1.0),
    rim_energy: float = 1100.0,
    fill_pos=(-5.0, -6.5, 3.0),
    fill_color=(0.55, 0.65, 0.82),
    fill_energy: float = 260.0,
):
    bpy = _require_bpy()
    created = {}
    specs = [
        ("KeySpot", "SPOT", key_pos, key_color, key_energy, 0.65),
        ("RimArea", "AREA", rim_pos, rim_color, rim_energy, 2.2),
        ("FillArea", "AREA", fill_pos, fill_color, fill_energy, 3.5),
    ]
    for name, ltype, loc, col, energy, size in specs:
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.color = col
        ldata.energy = energy
        if ltype == "SPOT":
            ldata.spot_size = 0.78
            ldata.spot_blend = 0.45
            ldata.shadow_soft_size = size
        elif ltype == "AREA":
            ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        scene.collection.objects.link(lobj)
        _point_at(lobj, target)
        created[name] = lobj
    return created


def create_pbr_material(
    name: str,
    base_color=(0.82, 0.78, 0.72, 1.0),
    metallic: float = 0.0,
    roughness: float = 0.42,
    emission_color=None,
    emission_strength: float = 0.0,
    coat_weight: float = 0.0,
):
    bpy = _require_bpy()
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
    if emission_color is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_stylized_toon_material(
    name: str,
    lit_color=(0.94, 0.89, 0.79, 1.0),
    mid_color=(0.64, 0.59, 0.53, 1.0),
    shadow_color=(0.18, 0.21, 0.29, 1.0),
    rim_color=(0.98, 0.80, 0.42, 1.0),
    rim_strength: float = 0.45,
):
    """Eevee Next 3-band stylized Monument-Valley / gouache cel shader with Fresnel Rim Light."""
    bpy = _require_bpy()
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    elems = ramp.color_ramp.elements
    elems[0].position = 0.0
    elems[0].color = shadow_color
    elems[1].position = 0.22
    elems[1].color = mid_color
    e2 = ramp.color_ramp.elements.new(0.58)
    e2.color = lit_color

    # Subtle Fresnel Rim Light so dark silhouettes pop cleanly against backgrounds
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.28
    rim_ramp = nt.nodes.new("ShaderNodeValToRGB")
    rim_ramp.color_ramp.elements[0].position = 0.62
    rim_ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    rim_ramp.color_ramp.elements[1].position = 0.82
    rim_ramp.color_ramp.elements[1].color = (rim_strength, rim_strength, rim_strength, 1)

    mix_rim = nt.nodes.new("ShaderNodeMix")
    mix_rim.data_type = "RGBA"
    mix_rim.blend_type = "ADD"
    mix_rim.inputs["B"].default_value = rim_color

    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0

    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(lw.outputs["Facing"], rim_ramp.inputs["Fac"])
    nt.links.new(rim_ramp.outputs["Color"], mix_rim.inputs["Factor"])
    nt.links.new(ramp.outputs["Color"], mix_rim.inputs["A"])
    nt.links.new(mix_rim.outputs["Result"], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_lineart_grease_pencil(
    scene,
    source_collection=None,
    line_color=(0.06, 0.08, 0.11, 1.0),
    thickness: float = 18.0,
    crease_threshold: float = 0.55,
    noise_pos: float = 0.004,
    noise_thickness: float = 0.22,
):
    """
    Blender 4.5 Grease Pencil v3 LineArt + Hand-Inked Noise Modifier.
    Automatically traces crisp 2D editorial ink contours over ALL 3D geometry from the active camera!
    """
    bpy = _require_bpy()
    gp_data = bpy.data.grease_pencils_v3.new("StudioLineArtGP")
    gp_obj = bpy.data.objects.new("StudioLineArt", gp_data)
    scene.collection.objects.link(gp_obj)

    layer = gp_data.layers.new("Lines")
    layer.frames.new(1)

    mat = bpy.data.materials.new("InkLineMat")
    bpy.data.materials.create_gpencil_data(mat)
    mat.grease_pencil.color = line_color
    gp_data.materials.append(mat)

    mod = gp_obj.modifiers.new("LineArt", "LINEART")
    if source_collection is not None:
        mod.source_type = "COLLECTION"
        mod.source_collection = source_collection
    else:
        mod.source_type = "SCENE"
    mod.target_layer = "Lines"
    mod.target_material = mat
    mod.radius = thickness / 1000.0
    mod.use_contour = True
    mod.use_crease = True
    mod.crease_threshold = crease_threshold
    mod.use_intersection = True
    mod.use_material = True
    mod.chaining_image_threshold = 0.002

    if noise_pos > 0 or noise_thickness > 0:
        nmod = gp_obj.modifiers.new("HandInkNoise", "GREASE_PENCIL_NOISE")
        nmod.factor = noise_pos
        nmod.factor_thickness = noise_thickness
        nmod.noise_scale = 3.2
        nmod.use_random = True
        nmod.step = 4  # Subtle 15fps boiling ink line rhythm at 60fps!

    return gp_obj


def add_camera_track(
    scene,
    start_loc=(0.0, -10.5, 2.6),
    end_loc=(0.0, -7.2, 2.2),
    target_loc=(0.0, 0.0, 1.5),
    lens_mm: float = 38.0,
    dof_fstop: float | None = None,
    frame_start: int = 1,
    frame_end: int = 120,
):
    bpy = _require_bpy()
    target = bpy.data.objects.new("CamTarget", None)
    target.location = target_loc
    scene.collection.objects.link(target)

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = lens_mm
    cam_data.clip_start = 0.05
    cam_data.clip_end = 200.0
    if dof_fstop is not None:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_object = target
        cam_data.dof.aperture_fstop = dof_fstop

    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    cam_obj.location = start_loc
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    con = cam_obj.constraints.new("TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    cam_obj.keyframe_insert(data_path="location", frame=frame_start)
    if frame_end > frame_start and end_loc != start_loc:
        cam_obj.location = end_loc
        cam_obj.keyframe_insert(data_path="location", frame=frame_end)
        if cam_obj.animation_data and cam_obj.animation_data.action:
            for fc in cam_obj.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "BEZIER"
                    kp.handle_left_type = "AUTO_CLAMPED"
                    kp.handle_right_type = "AUTO_CLAMPED"
    return cam_obj, target


# ==============================================================================
# PART A: EXTERNAL CLI RUNNER (Runs under System Python -> launches headless Blender + FFmpeg)
# ==============================================================================
def _parse_frame_range(spec: str) -> tuple[int, int]:
    if ".." in spec:
        a, b = spec.split("..", 1)
        return int(a), int(b)
    if "-" in spec:
        a, b = spec.split("-", 1)
        return int(a), int(b)
    v = int(spec)
    return v, v


def run_cli():
    ap = argparse.ArgumentParser(description="Antigravity Studio v3.0 Headless Blender 4.5 LTS Runner")
    ap.add_argument("--script", required=True, help="Path to Blender Python scene script")
    ap.add_argument("--out", required=True, help="Output PNG (mode=still) or MP4 (mode=anim)")
    ap.add_argument("--mode", choices=["still", "anim"], default="still", help="Render single hero still or full animation MP4")
    ap.add_argument("--frames", default="1..120", help="Frame index (still) or range 'start..end' (anim)")
    ap.add_argument("--w", type=int, default=1920)
    ap.add_argument("--h", type=int, default=1080)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--engine", default="BLENDER_EEVEE_NEXT", choices=["BLENDER_EEVEE_NEXT", "CYCLES_OPTIX"])
    ap.add_argument("--samples", type=int, default=32)
    ap.add_argument("--crf", type=int, default=16)
    ap.add_argument("--blender", default=str(DEFAULT_BLENDER_EXE))
    args = ap.parse_args()

    blender_exe = Path(args.blender)
    if not blender_exe.exists():
        raise FileNotFoundError(f"Blender executable not found: {blender_exe}")

    script_path = Path(args.script).resolve()
    out_path = Path(args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    f_start, f_end = _parse_frame_range(args.frames)

    t0 = time.perf_counter()
    if args.mode == "still":
        cmd = [
            str(blender_exe), "-b", "--factory-startup",
            "--python", str(script_path), "--",
            "--mode", "still", "--frame", str(f_start),
            "--w", str(args.w), "--h", str(args.h), "--fps", str(args.fps),
            "--engine", args.engine, "--samples", str(args.samples),
            "--out", str(out_path),
        ]
        subprocess.check_call(cmd)
        if not out_path.exists():
            raise RuntimeError(f"Expected still output missing: {out_path}")
        print(f"[BLENDER STILL OK] {out_path} ({out_path.stat().st_size / 1024:.1f} KB) in {time.perf_counter() - t0:.2f}s")
    else:
        tmp_frames = out_path.parent / f"_bl_frames_{out_path.stem}"
        if tmp_frames.exists():
            shutil.rmtree(tmp_frames, ignore_errors=True)
        tmp_frames.mkdir(parents=True, exist_ok=True)
        try:
            cmd = [
                str(blender_exe), "-b", "--factory-startup",
                "--python", str(script_path), "--",
                "--mode", "anim", "--fstart", str(f_start), "--fend", str(f_end),
                "--w", str(args.w), "--h", str(args.h), "--fps", str(args.fps),
                "--engine", args.engine, "--samples", str(args.samples),
                "--out-dir", str(tmp_frames),
            ]
            subprocess.check_call(cmd)
            # Encode strict BT.709 TV yuv420p CFR MP4
            ff_cmd = [
                FFMPEG, "-y", "-loglevel", "error",
                "-framerate", str(args.fps),
                "-start_number", str(f_start),
                "-i", str(tmp_frames / "frame_%04d.png"),
                "-c:v", "libx264", "-profile:v", "high", "-preset", "fast", "-crf", str(args.crf),
                "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
                "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart",
                str(out_path),
            ]
            subprocess.check_call(ff_cmd)
            print(f"[BLENDER ANIM OK] {out_path} ({out_path.stat().st_size / 1048576:.2f} MB) in {time.perf_counter() - t0:.2f}s")
        finally:
            shutil.rmtree(tmp_frames, ignore_errors=True)


if __name__ == "__main__":
    # Only run CLI parser if NOT invoked inside Blender
    if "bpy" not in sys.modules:
        run_cli()
