# OMIKAMI WALLET — Reproducible build (Gate 8)

> **STATUS: REVIEW — not independently audited.** This document records
> evidence gathered by the project itself. It is not a third-party
> attestation. Nothing here enables transactions or changes the read-only
> invariant (`transactionsEnabled` is false on every network).

Last verified: 2026-12-15, against `main` (static export of `apps/web`).

## 1. Why this exists

A reproducible build lets anyone rebuild the exact published bytes from the
exact source, so a third party can confirm that what is served matches the
reviewed source and has not been tampered with. Previously this was the open
**Gate 8** item: Next 16's Turbopack static export did not honour a pinned
`generateBuildId`, so two independent clean builds were not byte-identical.

As of Next 16.5 that no longer reproduces: the static output directory is now
the deterministic `_next/static/omikami-<version>` (e.g. `omikami-0.5.8`),
not a random hash. Two independent clean builds now produce the **same**
bytes. See the evidence below.

## 2. Pinned toolchain (the inputs that must match)

| Input | Pinned value | Where |
|---|---|---|
| Node.js | 22.x (`engines.node: ">=22"`; CI uses `node-version: 22`; 22.23.5 verified) | `package.json`, `.github/workflows/ci.yml` |
| Package manager | `pnpm@10.34.5` via Corepack | `packageManager` in `package.json` |
| Install | `pnpm install --frozen-lockfile` (lockfile is authoritative) | `pnpm-lock.yaml` |
| Build | `pnpm build` → `pnpm --filter @omikami/web build` (Next static export) | `apps/web` |

A reproducer must use the same Node major, the same pinned pnpm, and
`--frozen-lockfile` so dependency resolution is identical.

## 3. Evidence (2026-12-15)

Two independent clean builds of the same `main` tree, each from a fresh
`apps/web/.next` and `apps/web/out`, on the pinned toolchain:

- **Byte-identical.** Both builds produced manifest SHA-256
  `34a18454effadba030a3b47e96153154ebe95bd4457d8c37dbec97e9c58b59c8`
  over all 29 exported files (`pnpm release:hash`).
- **Deterministic build id.** The static directory is `omikami-0.5.8` in both
  builds — no random per-build directory.
- **No machine-specific leakage.** No absolute build-host paths
  (`/sessions/...`, `/tmp/...`, user home) appear anywhere in the export.

> Scope of this evidence: it demonstrates determinism across independent clean
> builds **on the same pinned toolchain**. Byte-identical reproduction across
> different operating systems / CPU architectures has not been independently
> confirmed here; a reviewer rebuilding on the pinned Node 22 + pnpm 10.34.5 is
> the intended confirmation path.

## 4. How to reproduce it yourself

```bash
corepack pnpm@10.34.5 install --frozen-lockfile
pnpm build            # Next static export → apps/web/out
pnpm release:hash     # writes release-manifest.json, prints manifest SHA-256
```

Compare the printed `manifest SHA-256` against `manifestSha256` in your freshly
generated `release-manifest.json`. They must match for the reviewed commit.
(Doc-only or dependency-manifest changes that do not alter `apps/web/out` do
not change the hash.)

## 5. Generated artifacts (git-ignored by design — regenerate locally)

Both files below are **intentionally git-ignored** (`.gitignore` lines 10–11):
they are generated snapshots of one build, not source, and are regenerated at
release time rather than committed (which is why their values are recorded in
this document instead).

- **`release-manifest.json`** (`pnpm release:hash`) — per-file SHA-256 of every
  file in the static export plus the combined manifest hash. The reference to
  verify a published build against. For the 2026-12-15 build:
  `manifestSha256 = 34a18454effadba030a3b47e96153154ebe95bd4457d8c37dbec97e9c58b59c8`
  over 29 files.
- **`sbom.json`** (`pnpm sbom`) — software bill of materials: every installed
  dependency with version and license, from pnpm's own resolution.
  194 components across 9 licenses, all permissive
  (MIT 153 / Apache-2.0 21 / BSD-2-Clause 6 / ISC 5 / BlueOak-1.0.0 3 /
  BSD-3-Clause 2 / MPL-2.0 2 / LGPL-3.0-or-later 1 / CC-BY-4.0 1); no copyleft
  that would encumber distribution of the app itself.

To inspect them, run the two commands above; both regenerate deterministically
from the reviewed commit.

## 6. Honest status

- **Determinism across independent clean builds on the pinned toolchain:
  demonstrated** (section 3).
- **Cross-OS / cross-arch byte-identical reproduction:** not independently
  confirmed here — relies on a reviewer (or CI on a second runner) rebuilding
  and matching the hash.
- **Tamper detection of a published build:** supported today — compare the
  served bytes against `release-manifest.json`.
- This remains a project self-assessment, not a third-party audit. The
  external review of the read-only build is still the governing open item
  before any transaction enablement; see `REVIEWER_HANDOFF.md`.
