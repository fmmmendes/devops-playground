# SSH deploy key for GitHub Actions

How to let the pipeline (`.github/workflows/deploy.yml`) connect to the target server as the user `github-actions`.

Run steps 1, 4 and 5 on your Mac, and steps 2 and 3 on the target server.

## 1. Generate a dedicated key pair (Mac)

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/github_actions_deploy -N ""
```

Leave the passphrase empty (`-N ""`), because the pipeline can't type one. This creates:

- `~/.ssh/github_actions_deploy`: private key, goes into the GitHub secret
- `~/.ssh/github_actions_deploy.pub`: public key, goes on the server

## 2. Create the `github-actions` user (server, as an admin)

```bash
sudo adduser --disabled-password --gecos "" github-actions
sudo usermod -aG docker github-actions     # needed to run docker compose
sudo mkdir -p /opt/devops-playground       # must match the DEPLOY_PATH variable
sudo chown github-actions:github-actions /opt/devops-playground
```

Anyone in the `docker` group has effectively root access on that host, so use this server only for this purpose.

## 3. Install the public key (server)

```bash
sudo install -d -m 700 -o github-actions -g github-actions /home/github-actions/.ssh
echo "PASTE_CONTENTS_OF_github_actions_deploy.pub" | sudo tee -a /home/github-actions/.ssh/authorized_keys
sudo chown github-actions:github-actions /home/github-actions/.ssh/authorized_keys
sudo chmod 600 /home/github-actions/.ssh/authorized_keys
```

## 4. Test the connection (Mac)

```bash
ssh -i ~/.ssh/github_actions_deploy github-actions@<SERVER_IP> 'docker ps && echo ok'
```

## 5. Get the values for the GitHub secrets (Mac)

```bash
cat ~/.ssh/github_actions_deploy                  # SSH_PRIVATE_KEY (include BEGIN/END lines)
ssh-keyscan -t ed25519 <SERVER_IP>                # SSH_KNOWN_HOSTS
```

Verify the `ssh-keyscan` fingerprint against the server before trusting it (the workflow uses `StrictHostKeyChecking yes`):

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub   # run on the server
```

## 6. Add them to GitHub

Add these to **both** the `dev` and `prod` environments:

```bash
gh secret set SSH_PRIVATE_KEY --env dev  < ~/.ssh/github_actions_deploy
gh secret set SSH_PRIVATE_KEY --env prod < ~/.ssh/github_actions_deploy
ssh-keyscan -t ed25519 <SERVER_IP> 2>/dev/null | gh secret set SSH_KNOWN_HOSTS --env dev
ssh-keyscan -t ed25519 <SERVER_IP> 2>/dev/null | gh secret set SSH_KNOWN_HOSTS --env prod
for e in dev prod; do
  gh secret set SSH_HOST --env $e --body "<SERVER_IP>"
  gh secret set SSH_USER --env $e --body "github-actions"
  gh variable set DEPLOY_PATH --env $e --body "/opt/devops-playground"
done
```

`SSH_HOST`, `SSH_USER` and `SSH_PRIVATE_KEY` are secrets. `DEPLOY_PATH` is a variable, not a secret. `ENV_FILE` is a separate secret per environment (see `CLAUDE.md`).

If dev and prod share one server, they get separate folders (`/opt/devops-playground/dev` and `/prod`). Their ports (8081 and 8080) and compose project names already don't clash.

## 7. Clean up

Once the secrets are stored, delete the local private key if you don't need it:

```bash
rm -P ~/.ssh/github_actions_deploy      # macOS
shred -u ~/.ssh/github_actions_deploy   # Linux
```
