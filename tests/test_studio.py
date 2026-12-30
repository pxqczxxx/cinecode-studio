"""Smoke & contract tests for CineCode Studio (zero API keys, zero GPU required)."""
from __future__ import annotations

import json
import py_compile
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core import env_paths  # noqa: E402
from pipeline.qc import check_copy_safety  # noqa: E402
from scripts.audit_privacy import scan_repo  # noqa: E402


def test_env_paths_resolve_to_repo_root() -> None:
    assert env_paths.STUDIO_ROOT == ROOT
    assert (env_paths.STUDIO_ROOT / "renderers" / "common.js").is_file()
    assert isinstance(env_paths.find_ffmpeg(), str)
    assert isinstance(env_paths.find_ffprobe(), str)


def test_all_json_manifests_valid() -> None:
    json_files = [
        ROOT / "styles" / "registry.json",
        ROOT / "effects" / "catalog.json",
        ROOT / "assets" / "palettes" / "palettes.json",
        ROOT / "templates" / "project_manifest.example.json",
        ROOT / "package.json",
        *sorted((ROOT / "styles").glob("*/manifest.json")),
    ]
    for jf in json_files:
        data = json.loads(jf.read_text(encoding="utf-8"))
        assert isinstance(data, dict), f"Expected JSON object in {jf}"


def test_style_registry_matches_directories() -> None:
    reg = json.loads((ROOT / "styles" / "registry.json").read_text(encoding="utf-8"))
    reg_ids = {item["id"] for item in reg["styles"]}
    dir_ids = {p.name for p in (ROOT / "styles").iterdir() if p.is_dir()}
    assert dir_ids.issubset(reg_ids), f"Missing from registry: {dir_ids - reg_ids}"


def test_all_python_modules_compile() -> None:
    for py in sorted(ROOT.rglob("*.py")):
        if ".git" in py.parts or "__pycache__" in py.parts:
            continue
        py_compile.compile(str(py), doraise=True)


def test_copy_safety_qc(tmp_path: Path) -> None:
    clean = tmp_path / "clean"
    dirty = tmp_path / "dirty"
    clean.mkdir()
    dirty.mkdir()
    (clean / "post.txt").write_text("· 注意：不含引流词\n这是正常标题与正文。", encoding="utf-8")
    (dirty / "post.txt").write_text("加我私聊领完整资料", encoding="utf-8")
    assert check_copy_safety(clean) == []
    assert len(check_copy_safety(dirty)) == 1


def test_privacy_audit_clean() -> None:
    findings = scan_repo(ROOT)
    assert findings == [], f"Privacy/portability audit failed: {findings}"


def test_js_syntax_when_node_available() -> None:
    node = shutil.which("node")
    if not node:
        return
    targets = [
        *sorted((ROOT / "renderers").glob("*.js")),
        *sorted((ROOT / "effects").glob("*.js")),
        ROOT / "core" / "motion.js",
        ROOT / "core" / "rig_kit.js",
        *sorted((ROOT / "engine").glob("*.mjs")),
    ]
    for f in targets:
        proc = subprocess.run([node, "--check", str(f)], capture_output=True, text=True)
        assert proc.returncode == 0, f"node --check failed on {f}: {proc.stderr}"


def test_minimal_demo_exists_and_references_valid_scripts() -> None:
    demo = ROOT / "examples" / "minimal_scene.html"
    txt = demo.read_text(encoding="utf-8")
    assert "../renderers/common.js" in txt
    assert "../core/rig_kit.js" in txt
    assert "window.renderFrame" in txt
