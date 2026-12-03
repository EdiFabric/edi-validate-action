#!/usr/bin/env bash
# Runs edifabric validate on the files in INPUT_FILES and writes a SARIF report. It never fails the step itself:
# it saves the exit code as an output, so the report and the upload still run, and the last step decides.
set -u
set -f # patterns such as inbound/*.837 go to edifabric as they are, which works the same on every runner

# Empty settings mean "not set", as if the input weren't given.
for name in EDIFABRIC_SERIAL EDIFABRIC_TOKEN EDIFABRIC_TOKEN_CACHE EDIFABRIC_MAP EDIFABRIC_OFFLINE; do
    if [ -z "${!name:-}" ]; then unset "$name"; fi
done

files=()
while IFS= read -r line; do
    read -r -a parts <<< "$line"
    if [ "${#parts[@]}" -gt 0 ]; then files+=("${parts[@]}"); fi
done <<< "${INPUT_FILES:-}"

out="${GITHUB_OUTPUT:-/dev/null}"
if [ "${#files[@]}" -eq 0 ]; then
    echo "::error::Give the EDI files to validate in the files input."
    { echo "exit-code=2"; echo "valid=false"; } >> "$out"
    exit 0
fi

args=(validate "${files[@]}" --report sarif -o "${INPUT_SARIF_FILE:-edifabric.sarif}")
if [ "${INPUT_RECURSIVE:-true}" = "true" ]; then args+=(--recursive); fi
if [ -n "${INPUT_SNIP:-}" ]; then args+=(--snip "$INPUT_SNIP"); fi
if [ -n "${INPUT_MAX_ERRORS:-}" ]; then args+=(--max-errors "$INPUT_MAX_ERRORS"); fi

echo "edifabric ${args[*]}"
npx --yes --package "@edifabric/mcp@${INPUT_VERSION:-latest}" -- edifabric "${args[@]}"
code=$?

echo "exit-code=$code" >> "$out"
if [ "$code" -eq 0 ]; then echo "valid=true" >> "$out"; else echo "valid=false" >> "$out"; fi
exit 0
