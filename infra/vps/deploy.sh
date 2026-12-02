#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
target="${1:?Uso: bash infra/vps/deploy.sh USUARIO@HOST [PORTA_SSH]}"
port="${2:-}"
infra_repo="${DIRECTCHANNEL_INFRA_REPO:-../infra-vps}"
remote_dir="/opt/apps/infra-vps"
tag="dev-$(date -u +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)"
[[ "$target" != -* && "$target" =~ ^[a-zA-Z0-9_.@:-]+$ ]] || { echo "Destino SSH inválido" >&2; exit 1; }
ssh_options=()
scp_options=()
if [ -n "$port" ]; then
    [[ "$port" =~ ^[0-9]+$ ]] || { echo "Porta SSH inválida" >&2; exit 1; }
    ssh_options=(-p "$port")
    scp_options=(-P "$port")
fi
test -f "$infra_repo/apps/manual/directchannel.yml"

docker build -f infra/vps/Dockerfile -t "directchannel-api:$tag" .
ssh "${ssh_options[@]}" "$target" "mkdir -p $remote_dir/apps/manual $remote_dir/env $remote_dir/scripts $remote_dir/docs"
scp "${scp_options[@]}" "$infra_repo/apps/manual/directchannel.yml" "$target:$remote_dir/apps/manual/directchannel.yml"
scp "${scp_options[@]}" "$infra_repo/env/directchannel.env.example" "$target:$remote_dir/env/directchannel.env.example"
scp "${scp_options[@]}" "$infra_repo/scripts/deploy-directchannel.sh" "$target:$remote_dir/scripts/deploy-directchannel.sh"
scp "${scp_options[@]}" "$infra_repo/docs/DIRECTCHANNEL.md" "$target:$remote_dir/docs/DIRECTCHANNEL.md"
docker save "directchannel-api:$tag" | gzip | ssh "${ssh_options[@]}" "$target" 'gunzip | docker load'
ssh "${ssh_options[@]}" "$target" "cd $remote_dir && bash scripts/deploy-directchannel.sh $tag"
echo "Imagem enviada: directchannel-api:$tag"
