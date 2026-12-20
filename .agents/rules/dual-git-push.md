---
description: Enforce repository-local hdexpress965 Git author and dual-repo push to origin and vercel-repo
---

# Permanent Dual-Repo Git Push Rule

Whenever committing or pushing code in this repository, follow this checklist without exception:

## 1. Verify Local Git Author (Never `--global`)

```powershell
git config --local user.name "hdexpress965"
git config --local user.email "hdexpress965@gmail.com"
```

Vercel Hobby blocks deployments on `hdexpress965/madiha-ecommerce` if the commit author/committer does not match `hdexpress965 <hdexpress965@gmail.com>`. Confirm no `GIT_AUTHOR_*` or `GIT_COMMITTER_*` env overrides are set.

## 2. Verify Dual-Push Remote Configuration

```powershell
git remote -v
```

Expected remotes:
- `origin` fetch: `https://github.com/saqibh379/Madiha-Ecommerce.git`
- `origin` push (both required):
  1. `https://github.com/saqibh379/Madiha-Ecommerce.git`
  2. `https://github.com/hdexpress965/madiha-ecommerce.git`
- `vercel-repo` fetch & push: `https://github.com/hdexpress965/madiha-ecommerce.git`

If either push URL is missing, restore it immediately:

```powershell
git remote set-url origin https://github.com/saqibh379/Madiha-Ecommerce.git
git remote set-url --push origin https://github.com/saqibh379/Madiha-Ecommerce.git
git remote set-url --add --push origin https://github.com/hdexpress965/madiha-ecommerce.git
git remote set-url vercel-repo https://github.com/hdexpress965/madiha-ecommerce.git
```

## 3. Audit, Commit, Dual-Push & Verify SHAs

1. Audit staged files (`git diff --cached --name-only` and `git diff --cached`) to ensure no `.env`, `server/.env`, `.vercel`, or real credentials/cluster hosts are included.
2. Commit and verify Author and Committer are both `hdexpress965 <hdexpress965@gmail.com>`:
   ```powershell
   git log -n 1 --format="SHA: %H%nAuthor: %an <%ae>%nCommitter: %cn <%ce>"
   ```
3. Push to **both** repositories and verify remote `main` heads match local `HEAD`:
   ```powershell
   git push origin main
   git push vercel-repo main
   git rev-parse HEAD
   git ls-remote origin refs/heads/main
   git ls-remote vercel-repo refs/heads/main
   ```
