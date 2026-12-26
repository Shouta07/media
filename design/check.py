"""グランドデザインの数値が守られているかを確かめる。使い方: python3 design/check.py"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COLOR = re.compile(r"--([a-z-]+):\s*(#[0-9A-Fa-f]{6})")
FILES = ["design/index.html", "slides/deck-16x9.html", "slides/paper-a4.html"]
# (文字や枠, 地, 下限)
PAIRS = [
    ("sumi", "paper", 7), ("sumi", "wakaba-pale", 7), ("sumi", "hinata-pale", 7), ("sumi", "hinata", 7),
    ("sumi", "wakaba", 7), ("midori", "paper", 7), ("midori", "wakaba-pale", 4.5), ("midori", "hinata-pale", 4.5),
    ("paper", "midori", 7), ("paper", "midori-dark", 7), ("sumi-sub", "paper", 7), ("sumi-sub", "wakaba-pale", 4.5),
    ("aka", "paper", 4.5), ("border", "paper", 3), ("border", "wakaba-pale", 3),
]


def luminance(value):
    parts = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    low, high = sorted((luminance(a), luminance(b)))
    return (high + 0.05) / (low + 0.05)


def main():
    errors = []
    tokens = dict(COLOR.findall((ROOT / "design/tokens.css").read_text(encoding="utf-8")))
    for fg, bg, need in PAIRS:
        got = contrast(tokens[fg], tokens[bg])
        print(f"{'OK' if got >= need else 'NG'}  {fg} / {bg}  {got:.1f}:1（{need}:1 以上）")
        if got < need:
            errors.append(f"{fg} と {bg} の差が足りない")
    allowed = {v.upper() for v in tokens.values()}
    for name in FILES:
        text = (ROOT / name).read_text(encoding="utf-8")
        for key, value in COLOR.findall(text):
            if tokens.get(key, "").upper() != value.upper():
                errors.append(f"{name}: --{key} が tokens.css と違う（{value}）")
        for value in set(re.findall(r"#[0-9A-Fa-f]{6}\b", text)):
            if value.upper() not in allowed:
                errors.append(f"{name}: 決めていない色 {value}")
        if "gradient(" in text:
            errors.append(f"{name}: グラデーションがある")
    for value in set(re.findall(r"#[0-9A-Fa-f]{6}\b", (ROOT / "design/ring.svg").read_text(encoding="utf-8"))):
        if value.upper() not in allowed:
            errors.append(f"design/ring.svg: 決めていない色 {value}")
    for error in errors:
        print("NG ", error)
    print("問題なし" if not errors else f"{len(errors)} 件の問題")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
