#!/usr/bin/env python3
"""Backwards-compatible Phase 0A wrapper delegating to parameterized build_paleomap.py."""

from __future__ import annotations

import sys

from build_paleomap import main


if __name__ == "__main__":
    argv = sys.argv[1:] or ["--snapshot", "maastrichtian-70ma"]
    main(argv)
