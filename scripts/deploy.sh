#!/usr/bin/env bash
# Deploys one image tag on the server and rolls back automatically if the new version is unhealthy.
# Usage (on the server, as root):   bash /opt/support-app/scripts/deploy.sh <image-tag>
set -euo pipefail

main() {
  local TAG="${1:?usage: deploy.sh <image-tag>}"
  local REGION="${AWS_REGION:-eu-north-1}"
  local APP_DIR="/opt/support-app"
  cd "$APP_DIR"

  echo "==> Getting the latest compose file and scripts"
  git pull --ff-only

  echo "==> Logging in to ECR"
  export ECR_REGISTRY="$(aws sts get-caller-identity --query Account --output text).dkr.ecr.${REGION}.amazonaws.com"
  aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$ECR_REGISTRY"

  echo "==> Loading secrets from Parameter Store into .env (never stored in git)"
  umask 077
  aws ssm get-parameters-by-path --path /support-app/prod/ --with-decryption --region "$REGION" \
    --query "Parameters[].[Name,Value]" --output text \
    | awk -F'\t' '{ name=$1; sub(".*/", "", name); print name "=" $2 }' > .env.new
  mv .env.new .env
  chmod 600 .env

  local PREVIOUS=""
  [ -f .current_tag ] && PREVIOUS="$(cat .current_tag)"

  echo "==> Deploying tag: $TAG (previous: ${PREVIOUS:-none})"
  export TAG
  docker compose pull
  docker compose up -d --no-build

  echo "==> Waiting for the app to become healthy"
  for i in $(seq 1 30); do
    if curl -fsS http://localhost/api/health > /dev/null; then
      echo "$TAG" > .current_tag
      echo "$PREVIOUS" > .previous_tag
      docker image prune -f > /dev/null
      echo "==> Healthy. Deployed $TAG"
      return 0
    fi
    sleep 5
  done

  echo "==> UNHEALTHY after 150 seconds"
  if [ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$TAG" ]; then
    echo "==> Rolling back to $PREVIOUS"
    export TAG="$PREVIOUS"
    docker compose up -d --no-build
  fi
  return 1
}

main "$@"