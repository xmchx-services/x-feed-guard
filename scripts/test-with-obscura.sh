#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OBSCURA_BIN="${OBSCURA_BIN:-/Users/ultraman/workspace/tools/obscura-v0.1.5/obscura}"
FIXTURE_URI="file://${ROOT_DIR}/tests/fixtures/x-suspicious-feed.html"

if [[ ! -x "${OBSCURA_BIN}" ]]; then
  echo "Obscura binary not found: ${OBSCURA_BIN}" >&2
  exit 1
fi

SCOPING_JSON="$("${OBSCURA_BIN}" fetch "${FIXTURE_URI}" --wait 2 --eval "JSON.stringify({
  suspiciousPostAnchors: Array.from(document.getElementById('suspicious-post').querySelectorAll('a[href]')).map(a => a.getAttribute('href')),
  suspiciousUserCellAnchors: Array.from(document.getElementById('suspicious-user-cell').querySelectorAll('a[href]')).map(a => a.getAttribute('href'))
})" | tail -n 1)"

SMOKE_JSON="$("${OBSCURA_BIN}" fetch "${FIXTURE_URI}" --wait 2 --eval "JSON.stringify({
  hiddenCount: document.querySelectorAll('.xfg-hidden').length,
  placeholderCount: document.querySelectorAll('.xfg-placeholder').length,
  processed: Array.from(document.querySelectorAll('article, [data-testid=\"UserCell\"]')).map(node => ({
    id: node.id,
    hidden: node.classList.contains('xfg-hidden'),
    handle: node.dataset.xfgHandle || null,
    score: node.dataset.xfgScore || null
  }))
})" | tail -n 1)"

node - <<'NODE' "${SCOPING_JSON}" "${SMOKE_JSON}"
const [scopingRaw, smokeRaw] = process.argv.slice(2);
const scoping = JSON.parse(scopingRaw);
const smoke = JSON.parse(smokeRaw);

console.log("Obscura fixture smoke test");
console.log(JSON.stringify({ scoping, smoke }, null, 2));

const suspiciousPostScopedCorrectly =
  JSON.stringify(scoping.suspiciousPostAnchors) === JSON.stringify(["/onlyfans_goddess", "https://t.me/example"]);
const suspiciousUserCellScopedCorrectly =
  JSON.stringify(scoping.suspiciousUserCellAnchors) === JSON.stringify(["/fansly_daily"]);

if (!suspiciousPostScopedCorrectly || !suspiciousUserCellScopedCorrectly) {
  console.error("\nResult: Obscura DOM subtree scoping differs from Chrome on this fixture.");
  console.error("Use this only as a coarse smoke test, not as the source of truth for selector-correctness.");
  process.exit(2);
}

if (smoke.hiddenCount === 0) {
  console.error("\nResult: plugin smoke test did not hide any suspicious nodes.");
  process.exit(3);
}

console.log("\nResult: coarse smoke test passed.");
NODE
