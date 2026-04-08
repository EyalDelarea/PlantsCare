---
name: open-pr
description: Open a pull request for this repo with screenshots, correct labels, and CI validation. Use whenever finishing a feature branch and opening a PR against main.
---

# Opening a Pull Request for balcony

Follow these steps every time you open a PR in this repo. Do not skip any step.

## 1. Ensure the branch is pushed

```bash
git push -u origin <branch>
```

## 2. Take focused screenshots of every visual change

Use Playwright (`mcp__plugin_playwright_playwright__*` tools) to capture the changed UI.

**Rules:**
- Log in first using seed credentials: username `admin`, password `balcony123` at `http://localhost:3000/login`
- Crop to the **changed area only** — not the full page. A header change → screenshot just the header bar.
- Capture both **desktop (1280px wide)** and **mobile (390px wide)** if the change affects both.
- Name files descriptively: `pr<number>-<area>-desktop.png`, `pr<number>-<area>-mobile.png`
- Save to `docs/screenshots/`

```bash
# After taking screenshots with Playwright, move them:
mv screenshot-*.png docs/screenshots/
```

## 3. Commit the screenshots

```bash
git add docs/screenshots/
git commit -m "docs: add PR screenshots for <feature>"
git push
```

## 4. Open the PR

```bash
gh pr create \
  --title "<type>: <short description>" \
  --body "$(cat <<'EOF'
Closes #<issue>

## Summary
- <bullet summarising each change>

## Screenshots

**<What area changed>** — <one line explaining what the screenshot shows>
![<alt text>](https://github.com/EyalDelarea/PlantsCare/blob/<branch>/docs/screenshots/<filename>?raw=true)

**<Second area if applicable>**
![<alt text>](https://github.com/EyalDelarea/PlantsCare/blob/<branch>/docs/screenshots/<filename>?raw=true)

## Test plan
- [ ] `make dev` boots cleanly
- [ ] <specific acceptance criterion from the linked issue>
- [ ] `npm run lint` passes cleanly

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## 5. Verify CI passes

```bash
gh run list --repo EyalDelarea/PlantsCare --limit 5 --json name,status,conclusion,headBranch
```

If the **Screenshot check** fails:
- Check whether the PR body actually contains `![` (markdown image) — if not, the body edit happened after the CI triggered. Run `gh pr edit <number>` to re-save the body and trigger the `edited` event, which re-runs CI.
- Check that the job didn't fail due to runner billing — it must run on `[self-hosted, macOS, ARM64, balcony]`, not `ubuntu-latest`.

If the **Frontend lint** check fails:
- Read the annotation, fix the issue, push, let CI re-run.

## 6. After CI is green

The PR is ready for review. No further action needed unless reviewer requests changes.

---

## Screenshot CI check — how it works

The check lives in `.github/workflows/ci.yml` under the `screenshot-check` job. It:

1. Lists all changed files via the GitHub API
2. If any file under `frontend/` changed, fetches the **live** PR body via `github.rest.pulls.get()` (not the stale webhook payload)
3. Looks for a markdown image (`![`) or image URL in the body
4. Fails with a clear message if none found

The workflow triggers on `pull_request` types: `opened`, `synchronize`, `reopened`, `edited`. The `edited` type means editing the PR description after a push will re-trigger the check.
