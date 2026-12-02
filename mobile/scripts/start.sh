#!/usr/bin/env bash
set -e

cd "$(dirname "$0")/.."

supported_node() {
    node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 13) ? 0 : 1)' 2>/dev/null
}

if ! supported_node; then
    nvm_script="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
    if [ -s "$nvm_script" ]; then
        # nvm é uma função de shell e não costuma estar carregado pelo make.
        . "$nvm_script"
        nvm use 22 >/dev/null || true
    fi
fi

if ! supported_node; then
    echo "O mobile exige Node.js >=22.13.0. Ative uma versão compatível e execute novamente." >&2
    exit 1
fi

exec node scripts/dev.cjs "$@"
