"""Validates the Kubernetes files of the delivery design with the tools of the cluster, in pinned containers. Usage (repository root):

    python tools/delivery/validate.py

  1. kustomize builds every overlay (development, staging, production per cell)
  2. kubeconform: every object against the schema of its kind, the custom kinds (Argo Rollouts, Argo CD, External Secrets,
     Chaos Mesh, OpenTelemetry) against the CRDs-catalog schemas; strict, so an unknown field is an error
  3. helm lint, and helm template with the default values gives the same objects as deploy/kubernetes/base/rule-engine.yaml
"""
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

import yaml

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from delivery_lib import Delivery  # noqa: E402

KUBECONFORM = "ghcr.io/yannh/kubeconform:v0.8.0-alpine"
HELM = "alpine/helm:4.3.3"
CATALOG = "https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json"
CHAOS_CRDS = "https://raw.githubusercontent.com/chaos-mesh/chaos-mesh/v{version}/manifests/crd.yaml"  # not in the catalog
KUBERNETES = "1.36.0"  # the version of the k3s of the cluster test


def run(*args, stdin=None):
    r = subprocess.run(args, input=stdin, capture_output=True, text=True)
    return r.returncode, r.stdout, r.stderr


def download(url, attempts=6):
    """The other side is sometimes too busy to answer (503). That says nothing about our files, so it is asked again, for about a minute."""
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError) as e:
            wrong_address = isinstance(e, urllib.error.HTTPError) and e.code < 500 and e.code != 429
            if wrong_address or attempt == attempts - 1:
                raise
            time.sleep(2 ** attempt)


def chaos_schemas(d, folder):
    """JSON schemas of the Chaos Mesh kinds, from the CRDs of the pinned version, strict like the catalog."""
    version = d.pipeline["tools"]["chaos"].split()[-1]
    crds = [x for x in yaml.safe_load_all(download(CHAOS_CRDS.format(version=version))) if x and x.get("kind") == "CustomResourceDefinition"]

    def strict(node):
        if isinstance(node, dict):
            if node.get("type") == "object" and "properties" in node and "additionalProperties" not in node:
                node["additionalProperties"] = False
            for v in node.values():
                strict(v)
        elif isinstance(node, list):
            for v in node:
                strict(v)
    for crd in crds:
        for v in crd["spec"]["versions"]:
            schema = v["schema"]["openAPIV3Schema"]
            strict(schema)
            with open(f"{folder}/{crd['spec']['names']['kind'].lower()}_{v['name']}.json", "w") as f:
                json.dump(schema, f)


def main():
    root = os.getcwd()
    d = Delivery()
    errors = []
    with tempfile.TemporaryDirectory() as out, tempfile.TemporaryDirectory() as schemas:
        chaos_schemas(d, schemas)
        for overlay in d.overlays():
            code, text, err = run("kubectl", "kustomize", f"deploy/kubernetes/overlays/{overlay}")
            if code:
                errors.append(f"kustomize {overlay}: {err.strip()[:600]}")
                continue
            with open(f"{out}/{overlay}.yaml", "w") as f:
                f.write(text)
        code, chart, err = run("docker", "run", "--rm", "-v", f"{root}/deploy/helm:/charts:ro", HELM, "template", "rule-engine", "/charts/rule-engine")
        if code:
            errors.append(f"helm template: {err.strip()[:600]}")
        else:
            with open(f"{out}/helm-rule-engine.yaml", "w") as f:
                f.write(chart)
            # Helm adds nothing of its own here: the chart sets no labels of Helm, so both must be equal
            helm = [x for x in yaml.safe_load_all(chart) if x]
            with open("deploy/kubernetes/base/rule-engine.yaml") as f:
                base = [x for x in yaml.safe_load_all(f) if x]
            key = lambda x: (x["kind"], x["metadata"]["name"])  # noqa: E731 - Helm sorts by kind
            if sorted(helm, key=key) != sorted(base, key=key):
                errors.append("helm: the chart renders other objects than deploy/kubernetes/base/rule-engine.yaml")
        code, text, err = run("docker", "run", "--rm", "-v", f"{root}/deploy/helm:/charts:ro", HELM, "lint", "--strict", "/charts/rule-engine")
        if code:
            errors.append(f"helm lint: {text.strip()[-600:]} {err.strip()[-300:]}")
        files = [f"/out/{n}" for n in sorted(os.listdir(out))] + ["/repo/deploy/kubernetes/argocd", "/repo/deploy/kubernetes/chaos"]
        code, text, err = run("docker", "run", "--rm", "-v", f"{out}:/out:ro", "-v", f"{root}:/repo:ro", "-v", f"{schemas}:/schemas:ro", KUBECONFORM, "-strict", "-summary", "-output", "text",
                              "-kubernetes-version", KUBERNETES, "-schema-location", "default", "-schema-location", CATALOG,
                              "-schema-location", "/schemas/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json", *files)
        summary = (text + err).strip().splitlines()
        if code:
            errors.append("kubeconform:\n" + "\n".join(summary[-25:]))
        else:
            print(summary[-1])
    if errors:
        sys.exit("\n".join(errors))
    print(f"validate OK: {len(d.overlays())} overlays, Helm chart equal to the generated objects")


if __name__ == "__main__":
    main()
