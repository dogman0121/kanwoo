import subprocess
import sys

def compose_up(path: str, *services: str):
    return subprocess.run(
        ["docker", "compose", "-f", path, "up", "-d", "--wait", *services],
        stdout=sys.stdout,
        stderr=sys.stderr,
    )