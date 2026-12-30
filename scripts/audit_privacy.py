"""Privacy & portability audit script — run before pushing changes to GitHub."""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

SCAN_EXTS = {".py", ".js", ".mjs", ".html", ".json", ".md", ".yml", ".yaml", ".txt", ".example"}
SKIP_DIRS = {".git", "__pycache__", "node_modules", ".venv", ".cache", "_qc_demo"}
SKIP_FILES = {"three.min.js", "audit_privacy.py"}

PATTERNS = [
    ("Windows drive path", re.compile(r"[A-Za-z]:\\\\(?:gemini|dsh|Users)|[A-Za-z]:\\(?:gemini|dsh|Users)", re.I)),
    ("Personal username", re.compile(r"\bLENOVO\b", re.I)),
    ("API key token", re.compile(r"AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}")),
    ("Private email", re.compile(r"[\w.+-]+@(?:qq|gmail|163|126|outlook|hotmail)\.com", re.I)),
    ("Private series leak", re.compile(r"哲人进考场|思想的肖像|格物实验室|成都一诊|王阳明|庄子|尼采|黑塞|弗洛伊德")),
    ("Local internal tool ref", re.compile(r"\bdsh-mcp\b|\bcua-driver\b|D:\\\\dsh|D:\\dsh", re.I)),
]


def scan_repo(root: Path = ROOT) -> list[str]:
    findings: list[str] = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.name in SKIP_FILES:
            continue
        if path.suffix.lower() not in SCAN_EXTS:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        rel = path.relative_to(root).as_posix()
        for label, rx in PATTERNS:
            for m in rx.finditer(text):
                line_no = text.count("\n", 0, m.start()) + 1
                findings.append(f"{rel}:{line_no} [{label}] {m.group(0)}")
    return findings


def main() -> int:
    findings = scan_repo(ROOT)
    if not findings:
        print("PRIVACY AUDIT PASS: 0 findings.")
        return 0
    print(f"PRIVACY AUDIT FAIL: {len(findings)} finding(s):")
    for f in findings:
        print("  -", f)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
