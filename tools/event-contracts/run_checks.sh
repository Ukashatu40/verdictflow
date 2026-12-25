#!/usr/bin/env bash
# Run every contract and design check from the repository root.
#   bash tools/event-contracts/run_checks.sh        summary, full output of failures
#   bash tools/event-contracts/run_checks.sh -v     full output of every check
# Needs: pip install grpcio-tools protobuf pyyaml googleapis-common-protos jsonschema openapi-spec-validator
#        npm ci --prefix tools/event-model          (Mermaid check)
#        brew install bufbuild/buf/buf                (schema lint)
#        Docker                                       (Istio, Vault, Envoy, Prometheus and Alertmanager checks)
# A missing optional tool is reported as SKIPPED. With CI=true it is a failure.
#
# The schemas are compiled first because most checks read the descriptor. The remaining checks only
# read the repository, so they run at the same time. Each has its own log and its own exit code.
set -uo pipefail
cd "$(dirname "$0")/../.."

VERBOSE=0
[ "${1:-}" = "-v" ] && VERBOSE=1
export PYTHONDONTWRITEBYTECODE=1
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
DESC="$WORK/api.desc"
NAMES=()
PIDS=()

start() { # start <name> <command...>
  local name=$1 log="$WORK/${#NAMES[@]}.log"
  shift
  NAMES+=("$name")
  "$@" >"$log" 2>&1 &
  PIDS+=($!)
}

skip() { # skip <reason>: exit code 77 means skipped
  echo "$1"
  [ "${CI:-}" = "true" ] && return 1
  return 77
}

buf_lint() {
  command -v buf >/dev/null 2>&1 || { skip "buf is not installed"; return; }
  (cd api-specs/protobuf && buf lint) && echo "no lint findings"
}

mermaid() {
  [ -d tools/event-model/node_modules/mermaid ] || { skip "run: npm ci --prefix tools/event-model"; return; }
  node tools/event-model/check_mermaid.mjs README.md diagrams docs
}

docker_runs() {
  docker info >/dev/null 2>&1
}

# analyze finds references that lead nowhere, validate finds wrong fields. Each has found something that the other did not.
istio_files() {
  docker_runs || { skip "Docker does not run"; return; }
  local tool=(docker run --rm -v "$PWD/configs:/c:ro" istio/istioctl:1.32.2)
  "${tool[@]}" analyze --use-kube=false /c/istio /c/kubernetes && "${tool[@]}" validate -f /c/istio && echo "istioctl: no findings"
}

kubernetes_files() {
  docker_runs || { skip "Docker does not run"; return; }
  python tools/delivery/validate.py
}

alert_rules() {
  docker_runs || { skip "Docker does not run"; return; }
  python tools/monitoring/rules_test.py
}

# The Collector reads its configurations; Fluent Bit runs the masks of the log standard and loads its configuration.
telemetry_files() {
  docker_runs || { skip "Docker does not run"; return; }
  local tier
  for tier in agent sampling laptop; do
    docker run --rm -v "$PWD/configs/otel:/c:ro" otel/opentelemetry-collector-contrib:0.167.0 validate --config=/c/$tier-collector.yaml || return 1
  done
  echo "Collector: three configurations valid"
  python tools/observability/logging_test.py
}

vault_policies() {
  docker_runs || { skip "Docker does not run"; return; }
  python tools/security/vault_test.py
}

# Envoy reads the whole configuration, the contracts and the certificates, and starts nothing.
envoy_config() {
  docker_runs || { skip "Docker does not run"; return; }
  local dir="$WORK/envoy"
  mkdir -p "$dir/tls" && cp configs/gateway/envoy.yaml configs/gateway/secret-*.yaml "$dir/" && cp "$DESC" "$dir/api.desc" || return 1
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=check -keyout "$dir/tls/tls.key" -out "$dir/tls/tls.crt" 2>/dev/null || return 1
  cp "$dir/tls/tls.crt" "$dir/tls/partners.pem"
  chmod -R a+rX "$WORK" && chmod a+r "$dir/tls/tls.key"
  docker run --rm -v "$dir:/etc/envoy:ro" envoyproxy/envoy:v1.40.2 envoy --mode validate -l warning -c /etc/envoy/envoy.yaml
}

# Regenerate into a copy and compare, so a check never changes the working tree.
generated_docs() {
  local copy="$WORK/copy" rc=0 dir gen
  mkdir -p "$copy"
  tar --exclude=node_modules --exclude=target --exclude=platform/data/out -cf - configs docs diagrams api-specs deploy platform tools | tar -xf - -C "$copy" || return 1
  for gen in tools/event-model/generate_*.py tools/audit/generate_*.py tools/rules/generate_*.py tools/ml/generate_*.py tools/graph/generate_*.py tools/security/generate_*.py tools/gateway/generate_*.py tools/monitoring/generate_*.py tools/observability/generate_*.py tools/api-contracts/build_openapi.py; do
    (cd "$copy" && python "$gen") || { echo "generator failed: $gen"; rc=1; }
  done
  for dir in configs docs diagrams api-specs; do
    diff -rq -x .DS_Store "$dir" "$copy/$dir" || rc=1
  done
  [ $rc -eq 0 ] && echo "generated files match their sources"
  return $rc
}

echo "== protoc compile =="
python -m grpc_tools.protoc -I api-specs/protobuf --include_imports --descriptor_set_out="$DESC" \
  api-specs/protobuf/fraud/*/v1/*.proto || { echo "FAILED: protoc. The other checks need its output."; exit 1; }
echo "protoc OK"

TOPICS=configs/kafka/topics.yaml
MODEL=configs/events/event-model.yaml
POLICIES=configs/grpc/service-policies.yaml
ROUTES=configs/gateway/routes.yaml

start "buf lint" buf_lint
start "topology sizing" python tools/kafka-sizing/kafka_sizing.py $TOPICS configs/kafka/schema-compatibility.yaml
start "schemas against topics" python tools/event-contracts/check_schemas.py "$DESC" $TOPICS
start "event model" python tools/event-model/check_event_model.py $MODEL $TOPICS "$DESC"
start "sagas" python tools/event-model/check_sagas.py $MODEL configs/events/sagas.yaml $POLICIES
start "read models" python tools/event-model/check_read_models.py $MODEL $TOPICS configs/events/read-models.yaml
start "audit design" python tools/audit/check_audit_design.py $MODEL configs/audit/audit-design.yaml "$DESC"
start "audit hash chain" python tools/audit/hash_chain_demo.py
start "rule catalogue" python tools/rules/check_rules.py "$DESC"
start "ML and fallbacks" python tools/ml/check_ml.py
start "graph design" python tools/graph/check_graph.py
start "security design" python tools/security/check_security.py
start "Istio files" istio_files
start "gateway design" python tools/gateway/check_gateway.py
start "Envoy configuration" envoy_config
start "monitoring design" python tools/monitoring/check_monitoring.py
start "alert rules" alert_rules
start "observability design" python tools/observability/check_observability.py
start "Collector and Fluent Bit" telemetry_files
start "Vault policies" vault_policies
start "delivery design" python tools/delivery/check_delivery.py
start "delivery files" python tools/delivery/generate_delivery.py --check
start "Kubernetes files" kubernetes_files
start "error budget gate" python tools/delivery/budget_gate_test.py
start "gRPC contracts" python tools/api-contracts/check_grpc_contracts.py "$DESC" $POLICIES $ROUTES
start "OpenAPI" python -W ignore tools/api-contracts/check_openapi.py "$DESC" api-specs/openapi/fraud-api.v1.yaml $ROUTES $POLICIES
start "OpenAPI of the console" python -W ignore -m openapi_spec_validator api-specs/openapi/console-api.v1.yaml
start "event round trip" python tools/event-contracts/event_roundtrip.py
start "Mermaid syntax" mermaid
start "C4 level 2" python tools/event-model/check_c4.py diagrams/c4/c4-l2-container.md $POLICIES $TOPICS
start "generated docs" generated_docs
start "relative links" python tools/event-contracts/check_links.py

failed=0
skipped=0
for i in "${!NAMES[@]}"; do
  wait "${PIDS[$i]}"
  rc=$?
  log="$WORK/$i.log"
  case $rc in
    0) state=PASS ;;
    77) state=SKIPPED; skipped=$((skipped + 1)) ;;
    *) state="FAIL($rc)"; failed=$((failed + 1)) ;;
  esac
  printf '%-9s %-24s %s\n' "$state" "${NAMES[$i]}" "$(tail -1 "$log")"
  if [ $VERBOSE -eq 1 ] || { [ $rc -ne 0 ] && [ $rc -ne 77 ]; }; then
    sed 's/^/    /' "$log"
  fi
done

echo
if [ $failed -gt 0 ]; then
  echo "$failed of ${#NAMES[@]} CHECKS FAILED"
  exit 1
fi
echo "ALL CHECKS PASSED (${#NAMES[@]} checks, $skipped skipped)"
