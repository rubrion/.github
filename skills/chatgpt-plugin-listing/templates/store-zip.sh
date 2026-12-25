#!/usr/bin/env bash
# Packs docs/store/chatgpt into the ZIP the OpenAI Plugins dashboard takes.
# Refuses while plugin.json still has a TODO (the demo video link).
set -euo pipefail
cd "$(dirname "$0")/../docs/store/chatgpt"
if grep -q 'TODO' plugin.json; then echo "plugin.json still has a TODO (demo_recording_url). Fill it in first." >&2; exit 1; fi
python3 -m json.tool plugin.json >/dev/null && python3 -m json.tool mcp.json >/dev/null
out=../APP-chatgpt.zip
rm -f "$out"
zip -qr "$out" plugin.json mcp.json assets
echo "wrote docs/store/APP-chatgpt.zip"
