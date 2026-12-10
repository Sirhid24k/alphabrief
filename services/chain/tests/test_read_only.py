"""Guards the service's first promise: it reads the chain and does nothing else.

These tests read the source of `app/` as a syntax tree, so they hold even for
code paths no other test runs.
"""

import ast
from pathlib import Path

APP = Path(__file__).parent.parent / "app"
SOURCES = sorted(APP.glob("*.py"))

# Everything the service may call on the SDK client.
ALLOWED_CLIENT_CALLS = {
    "client.connect",
    "client.close",
    "client.block",
    "client.query_map",
    "client.subnets.all",
    "client.subnets.subnet_names",
    "client.subnets.metagraph",
}

# SDK methods that plan, sign or send a transaction, or touch keys.
WRITE_METHODS = {
    "execute",
    "execute_tool",
    "plan",
    "preflight",
    "submit_call",
    "submit_shielded",
    "submit_signature",
    "prepare_call",
    "compose",
    "register_wallet",
    "multisig",
    "set_weights",
    "mine_pow_registration",
}

KEY_WORDS = ("wallet", "signer", "keyfile", "mnemonic", "seed", "private_key")


def dotted(node: ast.AST) -> str | None:
    parts: list[str] = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if isinstance(node, ast.Name):
        parts.append(node.id)
        return ".".join(reversed(parts))
    return None


def trees() -> list[tuple[Path, ast.Module]]:
    return [(path, ast.parse(path.read_text(encoding="utf-8"))) for path in SOURCES]


def test_there_is_source_to_check() -> None:
    assert {path.name for path in SOURCES} >= {"main.py", "chain.py", "summary.py", "metrics.py"}


def test_only_the_adapter_imports_the_sdk() -> None:
    importers = set()
    for path, tree in trees():
        for node in ast.walk(tree):
            names = []
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                names = [node.module or ""]
            if any(name.split(".")[0] == "bittensor" for name in names):
                importers.add(path.name)
    assert importers == {"chain.py"}


def test_the_sdk_client_is_used_for_reads_only() -> None:
    calls = set()
    for _, tree in trees():
        for node in ast.walk(tree):
            if isinstance(node, ast.Call):
                name = dotted(node.func)
                if name and name.split(".")[0] == "client":
                    calls.add(name)
    assert calls == ALLOWED_CLIENT_CALLS


def test_no_method_that_plans_signs_or_submits_is_called() -> None:
    offenders = [
        f"{path.name}:{node.lineno} .{node.attr}"
        for path, tree in trees()
        for node in ast.walk(tree)
        if isinstance(node, ast.Attribute) and node.attr in WRITE_METHODS
    ]
    assert offenders == []


def test_no_identifier_refers_to_a_wallet_or_key() -> None:
    offenders = []
    for path, tree in trees():
        for node in ast.walk(tree):
            names: list[str] = []
            if isinstance(node, ast.Name):
                names = [node.id]
            elif isinstance(node, ast.Attribute):
                names = [node.attr]
            elif isinstance(node, ast.alias):
                names = [node.name, node.asname or ""]
            elif isinstance(node, ast.arg):
                names = [node.arg]
            for name in names:
                if any(word in name.lower() for word in KEY_WORDS):
                    offenders.append(f"{path.name}:{getattr(node, 'lineno', '?')} {name}")
    assert offenders == []
