"""Start three vendor apps and the gateway on loopback."""

import os
import subprocess
import sys
import time

from fastapi.staticfiles import StaticFiles

from api.index import app
from vendors import apps

admissions, registrar, finance = apps
app.mount("/", StaticFiles(directory="dist", html=True))

if __name__ == "__main__":
    children = []
    try:
        for index, name in [
            (1, "admissions"),
            (2, "registrar"),
            (3, "finance"),
            (0, "app"),
        ]:
            children.append(
                subprocess.Popen(
                    [
                        sys.executable,
                        "-m",
                        "uvicorn",
                        "local:" + name,
                        "--port",
                        str(8100 + index),
                    ],
                    env={**os.environ, "VENDOR_HTTP": "1"},
                )
            )
        while all(p.poll() is None for p in children):
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        for p in children:
            p.terminate()
        for p in children:
            p.wait()
