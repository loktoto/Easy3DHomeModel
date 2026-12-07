#!/usr/bin/env python3
"""Check the exact public build on a maintainer's PC or a CI runner."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(*args, env=None):
    subprocess.run(args, cwd=ROOT, env=env, check=True)


def verify_download_checksums():
    downloads = ROOT / "dist/release"
    inventory = (downloads / "SHA256SUMS").read_text(encoding="ascii")
    expected = {
        f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}"
        for path in downloads.iterdir()
        if path.is_file() and path.name != "SHA256SUMS"
    }
    if len(expected) != 3 or set(inventory.splitlines()) != expected:
        raise SystemExit("Download inventory or checksum mismatch")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--with-browsers", action="store_true")
    args = parser.parse_args()
    for script in ("cloud-config.js", "cloud.js", "i18n.js", "core.js", "renderer.js", "app.js", "ui.js"):
        run("node", "--check", script)
    unit_tests = sorted(str(path.relative_to(ROOT)) for path in (ROOT / "tests").glob("*.test.cjs"))
    run("node", "--test", *unit_tests, "tests/worker-release.test.mjs")
    run(sys.executable, "scripts/package-release.py")
    verify_download_checksums()
    run(sys.executable, "scripts/check-repo-layout.py")
    run("node", "scripts/build-worker.mjs")
    if args.with_browsers:
        playwright = ("node", "node_modules/@playwright/test/cli.js", "test", "--reporter=list")
        run(*playwright)
        run(*playwright, "--config=playwright.docs.config.mjs")
        run(*playwright, "tests/e2e/release-package.spec.mjs", "tests/e2e/bluetooth-lidar.spec.mjs",
            env={**os.environ, "TEST_PACKAGED_SITE": "1"})


if __name__ == "__main__":
    main()
