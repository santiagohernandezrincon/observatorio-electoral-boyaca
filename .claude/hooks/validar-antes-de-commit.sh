#!/usr/bin/env bash
# Hook de Claude Code (PreToolUse, antes de `git commit`): corre
# scripts/validar.py y bloquea el commit si algo falla (salida 2; el
# mensaje de error le llega a Claude por stderr). Ver .claude/settings.json.
PY=$(command -v python3 || command -v python || command -v py)
if [ -z "$PY" ]; then
  echo "No se encontró Python: no se pudo correr scripts/validar.py" >&2
  exit 2
fi
exec "$PY" "${CLAUDE_PROJECT_DIR:-.}/scripts/validar.py" --hook
