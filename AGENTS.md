# MDHexpress — Agent Workspace Rules

## 1. Mandatory Local Git Author (Vercel Hobby Protection)

This repository MUST always commit with the repository-local Git identity (NEVER use `--global`):

```powershell
git config --local user.name "hdexpress965"
git config --local user.email "hdexpress965@gmail.com"
```

- **Why:** The Vercel Hobby project is connected to `hdexpress965/madiha-ecommerce`. Vercel Hobby blocks deployments if the latest commit author/committer email does not match the Vercel owner account (`hdexpress965@gmail.com`).
- Never overwrite local `user.name` / `user.email` with another account, and never touch global Git config.
- Before every commit, verify `git config --local --get user.name` equals `hdexpress965` and `git config --local --get user.email` equals `hdexpress965@gmail.com`.
- After every commit, verify both author and committer match:
  ```powershell
  git log -n 1 --format="SHA: %H%nAuthor: %an <%ae>%nCommitter: %cn <%ce>"
  ```

## 2. Mandatory Dual-Repo Git Push

Every requested push in this repository MUST update **both** GitHub repositories on `main`:

1. **`origin` (Personal repo):** `https://github.com/saqibh379/Madiha-Ecommerce.git`
2. **`vercel-repo` (Vercel deployment repo):** `https://github.com/hdexpress965/madiha-ecommerce.git`

`origin` is configured with dual `--push` URLs so a push to `origin` updates both repos, while `vercel-repo` remains a named remote so its tracking ref stays up to date. Do NOT remove either `pushurl` from `origin` or delete `vercel-repo`.

Required push & verification commands (Windows PowerShell 5.1 — use `;`, never `&&` or `||`):

```powershell
git push origin main
git push vercel-repo main
git rev-parse HEAD
git ls-remote origin refs/heads/main
git ls-remote vercel-repo refs/heads/main
```

Confirm all three SHAs (`HEAD`, `origin refs/heads/main`, and `vercel-repo refs/heads/main`) are identical.

## 3. Project & Security Invariants

- **Language & Stack:** Plain JavaScript (`.js` / `.jsx`, no TypeScript), React 18 + Vite 6, Tailwind CSS v4, `lucide-react` icons only (no emojis in UI), and never display the word `"PWA"` in customer-facing UI.
- **Chat Language:** Communicate with the user in Roman Urdu / English; keep code, comments, commit messages, docs, and UI copy in English.
- **Security (`SECURITY.md`):**
  - Never stage, commit, echo, or log `.env`, `.env.local`, `server/.env`, `server/.env.local`, `.vercel`, or real database credentials / cluster hostnames.
  - Never put backend secrets (`MONGODB_URI`, `JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PUSH_SECRET`) behind a `VITE_` prefix.
  - Audit `git diff --cached` before committing.
- **Deploy Docs:** For deployment, headers, env vars, or domain changes, follow `vercel.md` and `SECURITY.md`.
