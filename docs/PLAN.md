# Runbook: Support Desk

How to deploy, roll back and look after the app. Written for someone who did not build it.

## Where things are
- Server: one EC2 instance (Ubuntu), app files in `/opt/support-app`
- Images: AWS ECR repositories `support-backend` and `support-frontend`, tagged with the Git commit ID
- Secrets: AWS Systems Manager Parameter Store, path `/support-app/prod/`
- Alerts: Route 53 health check on `/api/health`, CloudWatch alarm, SNS email topic `support-app-alerts`
- Server access: AWS Console, EC2, Connect, Session Manager (no SSH, no key pair)

## Deploy
Push to the `main` branch. GitHub Actions runs the tests, builds and pushes the images, and deploys.
Watch it in the repository's Actions tab. If the new version is unhealthy, the server rolls back by itself and the run turns red.

## Roll back by hand
1. Find the commit ID (tag) of the last good version: GitHub commit list, or ECR repository images.
2. On the server (Session Manager, then `sudo -i`):
   `bash /opt/support-app/scripts/deploy.sh <good-commit-id>`
3. Check: `curl -fsS http://localhost/api/health`

Rolling back code does not roll back the database. Keep database changes backward-compatible.

## Look at the app
```
cd /opt/support-app
docker compose ps
docker compose logs -f backend
docker compose logs -f frontend
```

## Change a secret
1. Update the value in Parameter Store (Systems Manager, Parameter Store).
2. Redeploy the current version: `bash /opt/support-app/scripts/deploy.sh $(cat /opt/support-app/.current_tag)`

## If the alert email arrives
1. `docker compose ps`: is anything stopped or unhealthy?
2. `docker compose logs --tail=100 backend`
3. If a recent deploy caused it, roll back (above).
4. If the database container is the problem, check disk space with `df -h`.

## AI feature behaviour
The backend waits up to 8 seconds per attempt (`AI_TIMEOUT_MS`), tries up to 3 times for temporary errors (429 and 5xx), then shows users:
"Our assistant is busy right now. Please try again in a minute." The rest of the app keeps working.
