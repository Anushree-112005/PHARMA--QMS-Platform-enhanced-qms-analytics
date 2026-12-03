"""
Workspace root entrypoint alias for running the backend with 'py app.py' or 'python app.py'.
"""
import sys
import os
from pathlib import Path

# Automatically ensure workspace root is on sys.path and PYTHONPATH
ROOT_DIR = str(Path(__file__).resolve().parent)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
os.environ["PYTHONPATH"] = ROOT_DIR

import uvicorn

if __name__ == "__main__":
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=True)
