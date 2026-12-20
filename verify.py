import os
import subprocess
import sys
import time

if os.getenv("DEMO_URL"):
    sys.exit(subprocess.call(["node", "check.mjs"]))
server = subprocess.Popen(
    [
        sys.executable,
        "-m",
        "uvicorn",
        "local:app",
        "--port",
        "8135",
        "--log-level",
        "error",
    ]
)
try:
    time.sleep(1.7)
    if server.poll() is not None:
        raise RuntimeError("Server failed")
    sys.exit(subprocess.call(["node", "check.mjs"]))
finally:
    server.terminate()
    server.wait()
