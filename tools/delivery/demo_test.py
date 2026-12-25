"""Starts the demo image as a free server would: 512 MB of memory, no swap, with a real PostgreSQL. Plays every story.

Usage (repository root): python tools/delivery/demo_test.py --image <tag> [--cpus 0.1]
With --cpus 0.1 it also checks the marks of docs/11-infrastructure/demo.md; other values only prove that the image works.
"""
import argparse
import json
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.request

READY_S, MEMORY_MB, DECISION_S = 180, 450, 2.0
EXPECTED = {"ordinary": "AUTO_APPROVE", "savings-group": "AUTO_APPROVE", "new-phone": "MANUAL_REVIEW", "sim-swap": "AUTO_DECLINE", "transfer-scam": "STEP_UP_AUTH", "mule-account": "AUTO_DECLINE",
            "ussd-night": "AUTO_DECLINE", "pos-agent": "AUTO_DECLINE", "account-takeover": "AUTO_DECLINE", "card-testing": "AUTO_DECLINE"}

args = argparse.ArgumentParser(description=__doc__)
args.add_argument("--image", required=True)
args.add_argument("--cpus", type=float, default=1.0)
args = args.parse_args()
run = secrets.token_hex(3)
network, database, app, password = f"fraud-demo-{run}", f"fraud-demo-db-{run}", f"fraud-demo-app-{run}", secrets.token_hex(12)
failed = 0


def docker(*a, check=True):
    r = subprocess.run(["docker", *a], capture_output=True, text=True, check=False)
    if check and r.returncode:
        raise SystemExit(f"docker {a[0]}: {r.stderr.strip()[-500:]}")
    return (r.stdout + (r.stderr if a[0] == "logs" else "")).strip()


def check(what, ok, detail=""):
    global failed
    failed += not ok
    print(f"{'ok  ' if ok else 'FAIL'}  {what}  {detail}", flush=True)


def ask(path, method="GET"):
    with urllib.request.urlopen(urllib.request.Request(base + path, method=method), timeout=60) as r:
        return r.read().decode()


def memory():
    value = docker("stats", "--no-stream", "--format", "{{.MemUsage}}", app).split("/")[0].strip()
    return float(value.removesuffix("MiB")) if value.endswith("MiB") else 1024 * float(value.removesuffix("GiB"))


try:
    docker("network", "create", network)
    docker("run", "-d", "--name", database, "--network", network, "-e", "POSTGRES_USER=console", "-e", f"POSTGRES_PASSWORD={password}", "-e", "POSTGRES_DB=console", "postgres:18-alpine")
    while "accepting" not in docker("exec", database, "pg_isready", "-h", "127.0.0.1", "-U", "console", check=False):
        time.sleep(0.5)
    begin = time.monotonic()
    docker("run", "-d", "--name", app, "--network", network, "--memory=512m", "--memory-swap=512m", f"--cpus={args.cpus}", "--read-only", "--tmpfs", "/tmp", "--cap-drop=ALL", "-p", "127.0.0.1::8080",
           "-e", f"POSTGRES_URI=jdbc:postgresql://{database}:5432/console", "-e", f"POSTGRES_PASSWORD={password}", "--no-healthcheck", args.image)
    base = "http://" + docker("port", app, "8080").splitlines()[0]
    while True:
        try:
            ask("/healthz")
            break
        except (OSError, urllib.error.URLError):
            if time.monotonic() - begin > 2 * READY_S or docker("inspect", "-f", "{{.State.Running}}", app) != "true":
                raise SystemExit("the demo did not start\n" + docker("logs", "--tail", "40", app)) from None
            time.sleep(0.5)
    ready = time.monotonic() - begin
    strict = args.cpus <= 0.1
    check("ready", ready <= READY_S or not strict, f"after {ready:.0f} s with {args.cpus} processors")
    for story in (s["id"] for s in json.loads(ask("/api/v1/scenarios"))["scenarios"]):
        times = []
        for _ in range(3):
            begin = time.monotonic()
            d = json.loads(ask(f"/api/v1/scenarios/{story}/runs", "POST"))
            times.append(time.monotonic() - begin)
        action = d["action"].removeprefix("DECISION_ACTION_")
        check(story, action == EXPECTED[story] and all(c["available"] for c in d["contributions"]) and not d.get("degraded") and (max(times) <= DECISION_S or not strict),
              f"{action}, score {d['riskScore']}, slowest {max(times):.2f} s")
    check("the review queue has the case", len(json.loads(ask("/api/v1/cases")).get("cases", [])) >= 1)
    used = memory()
    check("memory", used <= MEMORY_MB, f"{used:.0f} MB of 512")
finally:
    docker("rm", "-f", app, database, check=False)
    docker("network", "rm", network, check=False)
sys.exit(1 if failed else 0)
