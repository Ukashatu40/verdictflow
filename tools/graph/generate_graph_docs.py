"""Generate schema.cypher and docs/08-graph/schema.md from configs/graph/schema.yaml. Run from the repository root."""
import pathlib

import yaml

schema = yaml.safe_load(pathlib.Path("configs/graph/schema.yaml").read_text(encoding="utf-8"))
policy = yaml.safe_load(pathlib.Path("configs/graph/policy.yaml").read_text(encoding="utf-8"))

statements = []
for label, node in [*schema["nodes"].items(), *schema["technical_nodes"].items()]:
    statements.append(f"CREATE CONSTRAINT {label.lower()}_key IF NOT EXISTS FOR (n:{label}) REQUIRE n.{node['key']} IS UNIQUE")
for i in schema["indexes"]:
    if i["kind"] == "fulltext":
        statements.append(f"CREATE FULLTEXT INDEX {i['name']} IF NOT EXISTS FOR (n:{i['target']}) ON EACH [n.{i['property']}]")
    else:
        statements.append(f"CREATE INDEX {i['name']} IF NOT EXISTS FOR ()-[r:{i['target']}]-() ON (r.{i['property']})")
pathlib.Path("configs/graph/schema.cypher").write_text("// Generated from schema.yaml by tools/graph/generate_graph_docs.py. Do not edit by hand.\n" + ";\n".join(statements) + ";\n", encoding="utf-8")


def properties(p):
    return ", ".join(f"{name}{' ' if '' in str(kind) else ''}" for name, kind in p.items())


L = ["# Graph schema (generated)", "", "Generated from configs/graph/schema.yaml by tools/graph/generate_graph_docs.py. Do not edit by hand. Decisions: [graph-design.md](graph-design.md).", "",
     "marks properties beyond the core model. All identifiers are hashes: the graph holds no card number, phone number, email or street.", "", "## Nodes", "", "| Node | Key | Properties | Filled from |", "|---|---|---|---|"]
L += [f"| {label} | {n['key']} | {properties(n['properties'])} | {n['source']} |" for label, n in schema["nodes"].items()]
L += ["", "Every node can also have ", "", "| Property | Meaning |", "|---|---|"] + [f"| {k} | {v} |" for k, v in schema["every_node"].items()]
L += ["", "## Edges", "", "| Edge | Between | Properties | Removed |", "|---|---|---|---|"]
L += [f"| {e['type']} | {'<br>'.join(e['pairs'])} | {', '.join(f'{k} ({v})' for k, v in e['properties'].items())} | {e['prune'].replace('age', str(policy['retention']['days']) + ' days after the last event').replace('owner', 'when the registration ends, or with its owner')} |" for e in schema["edges"]]
L += ["", "## Indexes", "", "Every node key has a uniqueness constraint, which is also its index. The updates need all of them.", "", "| Index | Kind | On | Why |", "|---|---|---|---|"]
L += [f"| {i['name']} | {i['kind']} | {i['target']}.{i['property']} | {i['why']} |" for i in schema["indexes"]]
L += ["", "The statements are in [schema.cypher](../../configs/graph/schema.cypher). graph-analysis runs them when it starts."]
pathlib.Path("docs/08-graph").mkdir(parents=True, exist_ok=True)
pathlib.Path("docs/08-graph/schema.md").write_text("\n".join(L) + "\n", encoding="utf-8")
print(f"wrote configs/graph/schema.cypher ({len(statements)} statements) and docs/08-graph/schema.md ({len(schema['nodes'])} nodes, {len(schema['edges'])} edges)")
