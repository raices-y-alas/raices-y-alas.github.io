#!/usr/bin/env bash
# Genera una imagen de la propuesta visual con ChatGPT (sesión de Codex): generar.sh <nombre> <proporción> [referencia de estilo.png]
# Lee herramientas/visual/{estilo.txt,prompts/<nombre>.txt} y guarda el PNG fuera del repositorio. No repite la que ya existe.
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"; id="$1"; prop="$2"; ref="${3:-}"; sal="$HOME/Asistente/raices-y-alas-originales/codex"
[ -e "$sal/$id.png" ] && { echo "ya existe $id"; exit 0; }
tmp="$(mktemp -d)"; trap 'rm -r "$tmp"' EXIT
{ cat "$aqui/prompts/$id.txt" "$aqui/estilo.txt"; [ -z "$ref" ] || echo "REFERENCE IMAGE: same notebook, same paper colour, same ink line and washes. Take ONLY the style from it; draw the new subject described above."; } > "$tmp/p.txt"
if ~/.claude/skills/sprite-gen/.venv/bin/sprite-gen gen --provider codex --prompt-file "$tmp/p.txt" --aspect-ratio "$prop" ${ref:+--ref "$ref"} --out "$sal/$id.png" > "$tmp/log" 2>&1; then echo "lista $id"; else echo "FALLÓ $id"; tail -6 "$tmp/log"; exit 1; fi
