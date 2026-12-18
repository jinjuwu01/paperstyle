"""Locate a Chromium-based browser for the Playwright tests."""
import os
from shutil import which

def chrome():
    for name in ('chromium','chromium-browser','google-chrome','google-chrome-stable'):
        path=which(name)
        if path: return path
    return os.environ.get('CHROME') or None
