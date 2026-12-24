#!/usr/bin/env python3
"""src/ 의 조각들을 이어 붙여 한 파일(모노의_하수처리장.html)로 만든다.

사용법: python3 build.py
내용을 고칠 때는 src/ 안의 파일을 고친 뒤 이 스크립트를 다시 실행한다.
"""
import os
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE / "src"
OUT = HERE / "모노의_하수처리장.html"
ORDER = ["core", "art", "chart", "model", "props", "dict", "drill", "problems", "problems2", "home",
         "m1_monod", "m1b_monod", "m1c_monod", "m2_growth", "m2b_growth", "m3_cod", "m3b_cod",
         "m4_plant", "m4b_plant", "m4c_game", "m5_exam", "boot"]


def main(out=OUT):
    page = (SRC / "index.html").read_text("utf-8")
    parts = [(SRC / f"{n}.js").read_text("utf-8").rstrip() for n in ORDER if (SRC / f"{n}.js").exists()]
    js = "\n\n".join(parts)
    if "</script" in js:
        sys.exit("스크립트 안에 </script 가 있으면 페이지가 깨진다")
    css = [(SRC / f"{n}.css").read_text("utf-8").strip() for n in ["style"] + ORDER if (SRC / f"{n}.css").exists()]
    page = page.replace("@@STYLE@@", "\n\n".join(css))
    page = page.replace("@@SCRIPT@@", js)
    # 새 이름으로 쓴 다음 이름을 바꾼다. OneDrive 가 옛 파일을 클라우드에만 두었어도 기다리지 않는다
    out = pathlib.Path(out)
    tmp = out.with_name("." + out.name + ".새로")
    tmp.write_text(page, "utf-8")
    os.replace(tmp, out)
    print(f"{out}  {len(page.encode()) / 1024:.0f} KB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else OUT)
