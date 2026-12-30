"""
社媒发布文案合规巡检脚本（支持 CLI 参数与环境变量）
检查发布文案目录是否存在高危站外引流词（防限流/违规）。

用法：
  python pipeline/qc.py --dir ./my_social_drafts
  或设置环境变量 CINECODE_SOCIAL_DIR
"""
from __future__ import annotations

import argparse
import os
from pathlib import Path

DEFAULT_BANNED_WORDS = ["闲鱼", "微信", "加我", "私信领", "链接", "购买", "拍下", "淘宝", "拼多多", "QQ"]


def check_copy_safety(social_dir: Path, banned_words: list[str] | None = None) -> list[str]:
    words = banned_words if banned_words is not None else DEFAULT_BANNED_WORDS
    issues: list[str] = []
    if not social_dir.exists():
        return issues
    for txt_file in sorted(social_dir.rglob("*.txt")):
        content = txt_file.read_text(encoding="utf-8")
        # 忽略以 "·" 开头的配置注释行
        body = "\n".join(ln for ln in content.splitlines() if not ln.strip().startswith("·"))
        for w in words:
            if w in body:
                issues.append(f"[{txt_file.parent.name}] {txt_file.name} 检测到敏感词: {w}")
    return issues


def main() -> int:
    parser = argparse.ArgumentParser(description="Check social copy drafts for restricted promo words.")
    parser.add_argument("--dir", default=os.environ.get("CINECODE_SOCIAL_DIR", "./social_drafts"))
    args = parser.parse_args()
    social_dir = Path(args.dir)
    if not social_dir.exists():
        print(f"QC SKIP: 目录不存在 ({social_dir})，请通过 --dir 指定文案目录。")
        return 0
    issues = check_copy_safety(social_dir)
    if not issues:
        print(f"QC PASS: {social_dir} 全部 .txt 文案 0 站外引流禁词。")
        return 0
    print(f"QC WARN: 发现 {len(issues)} 处风险：")
    for item in issues:
        print("  -", item)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
