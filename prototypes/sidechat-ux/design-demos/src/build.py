#!/usr/bin/env python3
"""Inline each direction's CSS, body, and JS into a standalone HTML prototype."""
from pathlib import Path

SRC = Path(__file__).resolve().parent
OUT = SRC.parent

DIRECTIONS = [
    ("dir-1", "原生就地 · 侧聊增强", ["dir-1.css"]),
    ("dir-2", "命令台 · 侧聊增强", ["dir-2.css"]),
    ("dir-3", "侧聊收件箱 · 侧聊增强", ["dir-3.css"]),
    ("dir-1-lite", "轻量修订 · 侧聊增强", ["dir-1.css", "dir-1-lite.css"]),
]


def build_direction(slug: str, title: str, css_files: list[str]) -> None:
    css = "\n".join((SRC / name).read_text(encoding="utf-8") for name in css_files)
    body = (SRC / f"{slug}.body.html").read_text(encoding="utf-8")
    js = (SRC / f"{slug}.js").read_text(encoding="utf-8")
    html = "\n".join([
        "<!doctype html>",
        '<html lang="zh-CN">',
        "<head>",
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        f"<title>{title}</title>",
        "<style>",
        css,
        "</style>",
        "</head>",
        "<body>",
        body,
        "<script>",
        js,
        "</script>",
        "</body>",
        "</html>",
        "",
    ])
    (OUT / f"{slug}.html").write_text(html, encoding="utf-8")


def main() -> None:
    for slug, title, css_files in DIRECTIONS:
        if not (SRC / f"{slug}.body.html").exists() or not (SRC / f"{slug}.js").exists():
            continue
        build_direction(slug, title, css_files)
        print(f"built {slug}.html")


if __name__ == "__main__":
    main()
