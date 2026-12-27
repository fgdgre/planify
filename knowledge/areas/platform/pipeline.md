---
kind: guard
state: draft
title: From pull request to the live site
words: [deploy, release, ci, github actions, netlify, secrets, supply chain, hacked package, rollback, publish]
covers: [.github/workflows/ci.yml, .github/CODEOWNERS, scripts/netlify-deploy.mjs, tests/unit/pipeline-secrets.spec.ts]
relates: [platform.database-changes]
sources: [109, 110]
---

A merge to `main` runs all tests, builds the site and publishes it. Nobody can push to `main` directly.

## Protections

- The key for publishing is used only by the last job, which installs no packages. A hacked package cannot read it there.
- Packages may not run their own install scripts, and the actions we use are fixed to exact versions.
- The pipeline has no key to the database.
- Changes to the pipeline itself need the review of its owner.
- A test fails if the rules for keys and packages are undone. The review of the owner and the closed `main` are settings of GitHub.

## Publishing

The new version is first uploaded hidden. The script opens it and checks the security headers. Only then it goes live. If anything fails, the old version stays.
