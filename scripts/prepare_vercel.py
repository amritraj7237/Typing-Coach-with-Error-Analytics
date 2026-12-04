"""Copy the frontend assets to the Vercel static directory at build time."""

from pathlib import Path
from shutil import copytree, ignore_patterns


root = Path(__file__).resolve().parents[1]
copytree(root / "dist", root / "public", dirs_exist_ok=True, ignore=ignore_patterns("index.html"))
