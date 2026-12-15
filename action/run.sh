#!/usr/bin/env bash
set -euo pipefail

# Use the action's own revision, including before the next npm release. Keep
# npm ci away from the app's dependency tree even when used as a local action.
tool=$(mktemp -d "$RUNNER_TEMP/route-impact.XXXXXXXX")
trap 'rm -rf -- "$tool"' EXIT
cp -R "$GITHUB_ACTION_PATH"/{src,package.json,package-lock.json} "$tool/"
(cd "$tool" && npm ci --omit=dev --ignore-scripts --no-fund --no-audit)

cd "$GITHUB_WORKSPACE/$RI_DIRECTORY"
args=(diff)
if [[ -n "$RI_EXPECT" ]]; then args=(verify --expect="$RI_EXPECT"); fi
args+=(--base="$RI_BASE" --format markdown)
if [[ -n "$RI_BUILD" ]]; then args+=(--build="$RI_BUILD"); fi
if [[ -n "$RI_INSTALL" ]]; then args+=(--install="$RI_INSTALL"); fi
if [[ -n "$RI_OUTPUT" ]]; then args+=(--output="$RI_OUTPUT"); fi
case "$RI_STYLES" in
  off) ;;
  also) args+=(--styles) ;;
  only) args+=(--styles-only) ;;
  *) echo 'styles must be off, also or only' >&2; exit 2 ;;
esac
case "$RI_FAIL" in true|false) ;; *) echo 'fail-on-unexpected must be true or false' >&2; exit 2 ;; esac

status=0
node "$tool/src/cli.ts" "${args[@]}" --out "$tool/result.json" > "$tool/report.md" || status=$?
if [[ "$status" -gt 1 || ! -s "$tool/result.json" ]]; then
  echo 'Route impact could not complete the comparison. See the build log.' >> "$GITHUB_STEP_SUMMARY"
  exit 2
fi
cat "$tool/report.md" >> "$GITHUB_STEP_SUMMARY"
node "$GITHUB_ACTION_PATH/action/outputs.mjs" "$tool/result.json"
if [[ "$RI_FAIL" == true ]]; then exit "$status"; fi
