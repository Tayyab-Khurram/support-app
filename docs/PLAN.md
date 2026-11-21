# Plan
## Current state
Next.js + Node + Postgres, deployed by hand over SSH. No tests, no Docker, no alerts.
## Risks (highest first)
1. .env and API keys committed to Git
2. AI call has no timeout or error handling (hangs or crashes the backend)
3. Missing input validation crashes the backend (empty ticket)
4. Database URL (with password) is logged at startup
5. Manual deploys, no health check, no alerts
## Changes
Move secrets to AWS Parameter Store; Dockerize; GitHub Actions deploy; timeout/retries/friendly error; /health + email alert; runbook.
## Not changing
Features, UI, cloud provider.
## I need from the client
Repo access, AWS permissions, OpenAI dashboard access to rotate the key.