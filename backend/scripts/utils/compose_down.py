import subprocess
import sys

def compose_down(path: str, *services: str):
    return subprocess.run(
        ["docker", "compose", "-f", path, "down", *services],
        stdout=sys.stdout,
        stderr=sys.stderr,
    )