# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A two-service Docker Compose app (`frontend` = Next.js app, `backend` = dependency-free Node HTTP server) with GitHub Actions CI/CD that deploys to a target machine over SSH. Hosted at the private GitHub repo `fmmmendes/devops-playground`; `main` is the default branch.

## Commands

Run an environment locally (dev and prod can run side by side because the compose project name includes the suffix):

```bash
docker compose --env-file .env.dev  up -d --build --wait   # project devops-playground-dev,  http://localhost:8081
docker compose --env-file .env.prod up -d --build --wait   # project devops-playground-prod, http://localhost:8080
docker compose --env-file .env.dev down
curl localhost:8081/api/hello                                # frontend (Next.js) -> /api proxy -> backend
```

Always pass `--env-file`: `docker-compose.yml` fails without `ENV_SUFFIX` by design.

Tests (Node built-in runner in both services):

```bash
cd backend  && npm test
cd frontend && npm ci && npm test && npm run build                          # same steps CI runs
cd backend  && node --test test/app.test.js --test-name-pattern="health"    # single test
```

Reproduce the pipeline's checks locally (Docker only, nothing to install):

```bash
docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.7 -color -ignore SC2029
docker run --rm -v "$PWD":/repo -w /repo aquasec/trivy:0.58.0 fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 .
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.58.0 image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 local/backend:latest
```

## Architecture

- **One compose file, two env files.** `docker-compose.yml` is shared; `.env.dev` / `.env.prod` set `ENV_SUFFIX` (used in `name: devops-playground-${ENV_SUFFIX}` and passed to the app as `APP_ENV`) and `FRONTEND_PORT`. They hold no secrets. Image names are `${IMAGE_PREFIX}/{backend,frontend}:${IMAGE_TAG}`; locally these default to `local/...:latest` and the pipeline overrides them through shell env (which beats the env file).
- **Frontend never talks to the backend by host port.** The Next.js route handler `frontend/app/api/[...path]/route.js` proxies `/api/*` to `BACKEND_URL` (default `http://backend:3000`, read at request time so one image serves every environment); only the frontend publishes a port (container port 3000). nginx is intentionally not part of this project; it is planned as a separate project. The backend is `service_healthy`-gated before the frontend starts.
- **Both images run as non-root.** Both use `node:22-alpine` and run as `node`. The frontend is a multi-stage Next.js `standalone` build; both final images have npm deleted on purpose, to keep CVEs out of the scan.

### CI/CD (`.github/workflows/`)

- `ci.yml` — runs on `pull_request` and is also a reusable workflow (`workflow_call`). Jobs: `test` (backend/frontend tests, frontend build, compose validation with throwaway env values, since `.env.*` are gitignored and PR jobs have no environment secrets) and `security` (Trivy fs scan, actionlint; dependency review and CodeQL run only on public repos because private repos on a personal account can't enable GitHub Advanced Security) in parallel, then `build` (matrix over backend/frontend: build, Trivy scan, then push to GHCR tagged with the commit SHA). Fork PRs build and scan but do not push. `test` and `security` are the job names to set as required status checks.
- `cd.yml` — runs on push to `main` (PR merges only; main is meant to be PR-protected). Calls `ci.yml`, then `deploy-dev`, and stops. Prod is never deployed automatically.
- `deploy-prod.yml` — manual only (`workflow_dispatch`, from `main`, input `sha` = full commit SHA). Its `verify` job requires a successful `cd.yml` run (ci + deploy-dev) for that SHA, then calls `deploy.yml` with `env_name: prod` and `image_tag: <sha>` (images already built by `cd`). That verification must not be removed.
- `deploy.yml` — reusable SSH deploy used by both environments. It always runs in the `dev` GitHub environment, so every deploy (including prod) uses the dev environment's secrets and vars; `env_name` only selects the target directory and env file name. It copies `docker-compose.yml` and `deploy/deploy.sh` to `$DEPLOY_PATH/<env>/` on the target, writes the `ENV_FILE` secret there as `.env.<env>`, then runs `deploy.sh <env> <image-prefix> <tag>` remotely. `deploy.sh` logs in to GHCR (token over stdin), `compose pull`, `up --wait`, and smoke-tests `/api/hello`. Dev and prod receive the same image tag. Images are rebuilt on the merge commit, not reused from the PR build.
- Needed GitHub config (not in the repo): secrets in the `dev` environment only: `ENV_FILE` (full contents of the env file, written to the target by `deploy.yml` as `.env.<env>` for both dev and prod; the repo's local `.env.dev`/`.env.prod` are not deployed), `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`; variable `DEPLOY_PATH` in `dev`; `.github/CODEOWNERS` has a placeholder owner to replace.

## Known state

- Actions are pinned to version tags, not commit SHAs. Verify a tag exists before pinning it (`gh api repos/<owner>/<repo>/tags`): `dependency-review-action@v4` and `trivy-action@0.28.0` (no `v`) both failed to resolve.
- Only the GitHub environment `dev` is used by the workflows; `prod` is not referenced (no required-reviewer gate any more, the manual `deploy-prod.yml` trigger is the gate).
- `.gitignore` ignores `.env.*`; `.env.dev`/`.env.prod` are local-only unless force-added.
- Images are built, scanned and pushed in `build`, but the push step rebuilds from the gha cache rather than pushing the scanned image.

## Plugins

* Make sure if rtk is enabled and configured correctly, notify if not.
* Use ECC plugin is enabled and configured correctly, notify if not.

### rtk Command output

Command output here is condensed to save tokens, keeping every signal and
dropping costly noise. Treat it as the complete result: run commands
normally, and batch related commands into one call to avoid extra turns.
Truncated results state their recovery path in their own output. Re-run a
command as `rtk bypass <cmd>` only when its result is unusable: empty when
output was clearly expected, contradicting its exit code, or garbled.

## DO NOT

* create commits
* create PRs