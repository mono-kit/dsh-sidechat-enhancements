#!/usr/bin/env python3
"""Embed the three final screenshots into the six-cell thumbnail sheet."""
import base64
from pathlib import Path

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent.parent
template = (SRC / "thumbs.template.html").read_text(encoding="utf-8")
for index in (1, 2, 3):
    shot = ROOT / "shots" / f"dir-{index}.png"
    data = "data:image/png;base64," + base64.b64encode(shot.read_bytes()).decode("ascii")
    template = template.replace(f"__SHOT{index}__", data)
out = SRC.parent / "thumbs.html"
out.write_text(template, encoding="utf-8")
print(f"built {out.name} ({out.stat().st_size // 1024} KB)")
