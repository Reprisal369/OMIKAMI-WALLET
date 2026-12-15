# OMIKAMI WALLET — Reviewer handoff

STATUS: REVIEW — **external validation pending.** This wallet has **NOT** been
externally audited and must not be described as audited or "secure/unhackable"
until an independent review is complete and its findings are resolved. This is
the "send this" page; depth lives in `SECURITY_AUDIT_SCOPE.md`,
`docs/design/PHASE_2_TRANSACTIONS.md`, `THREAT_MODEL.md` and
`docs/reviews/AUDIT_PACKAGE_v0.5.4.md`.

_Last updated: 2026-12-02._

## 1. What to send the reviewer

1. Repository: `https://github.com/Reprisal369/OMIKAMI-WALLET` (public, MIT).
2. **Review base:** the latest `main` commit (confirm the exact SHA at send time
   with `git rev-parse origin/main`). Product version in `package.json` is
   **`0.5.8`** (unreleased/untagged — all Phase 2 read-only work sits on `main`
   above tag `v0.5.7`). Reviewing `main` HEAD is recommended so the reviewer sees
   the current read-only invariant **and** the Phase 2 modules together.
3. The **immutable read-only audit candidate** `v0.5.5` (`1b1bbc2`) is preserved
   and unmodified; it is the clean, minimal read-only snapshot if the reviewer
   prefers a frozen baseline for the read-only-only scope.
4. Live preview: `https://omikami-wallet.pages.dev` (read-only, Sepolia testnet).
5. Key docs: `SECURITY_AUDIT_SCOPE.md`, `THREAT_MODEL.md`,
   `docs/design/PHASE_2_TRANSACTIONS.md`, `docs/reviews/AUDIT_PACKAGE_v0.5.4.md`,
   `docs/reviews/EXTERNAL_AUDIT_PREP.md`, `PROJECT_STATE.md`.

No credentials, secrets, or test accounts are provided or needed — the reviewer
uses their own injected wallet on Sepolia (the app never receives keys). **Do
not grant repository write access or share secrets** — the repo is public and
read-only review needs nothing more.

## 2. Two scopes — please keep them separate

**Scope A — the read-only wallet (shipped & live).** A non-custodial Ethereum
wallet/DeFi dashboard on Sepolia testnet: balances, tokens, activity, allowances,
a transfer *preview*, and a read-only pre-flight simulation. It holds no keys,
signs nothing, and has no reachable path to move funds.

**Scope B — the Phase 2 transaction architecture (code-present, GATED OFF).**
Since `v0.5.5` a full transaction pipeline was written **in code only, disabled
on every network**. `transactionsEnabled` is `false` for Sepolia, mainnet and
any unknown chain (`packages/chain-config`); no wallet hook is connected; the one
wallet-write entry point is unreachable dead code. Scope B is a **design + code
review of the plan and its containment**, not a live transaction surface.

## 3. Security-relevant changes since v0.5.5 (Scope B summary)
All pure, unit-tested, `@omikami/security` unless noted; all gated off.
- **`tx-build`** — builds the single immutable `TxRequest` and decodes it from
  its own bytes; `assertShownEqualsSigned` is the P3 guarantee ("what you see is
  what would be signed"); refuses non-`transfer`/garbage calldata (no blind
  signing).
- **`tx-flow`** — safe error taxonomy; wrong-network gate (P5); `buildVerifiedSend`;
  the master write gate `assertTransactionsEnabled` + `TransactionsDisabledError`.
- **`tx-state-machine`** — pure lifecycle: idle → building → previewing →
  **simulating** → awaiting-signature → pending → confirmed|failed|replaced|dropped;
  every failure is safe; mis-ordered calls are no-ops; a signature cannot be
  requested mid-simulation.
- **`tx-simulation`** — read-only pre-flight (gas-estimate / `eth_call`) detecting
  whether a tx would revert; verdicts passed/warning/revert/unverified/unavailable;
  **never reports "safe"**; **does not compute balance deltas** (documented
  limitation — no tracing service added); fails closed on any uncertainty.
- **Write-surface boundary** `apps/web/src/lib/tx/send.ts` — the ONLY place a
  wallet write (`sendTransaction`) may live; guarded by `assertTransactionsEnabled`
  (always throws in this build); imported nowhere (dead code).
- **Forbidden-pattern CI gate** narrowed so only `sendTransaction`, only under
  `apps/web/src/lib/tx/`, is exempt; all hooks/`writeContract`/signing/`switchChain`
  are forbidden everywhere, enforced at build time (probe-verified).
- UI: the Transfer-preview panel shows the decoded request + advisory simulation
  verdict — display only, no send control, no new egress.

## 4. Security evidence (verified 2026-12-02 on `main`-equivalent)

| Gate | Result |
|---|---|
| install `--frozen-lockfile` · lint · typecheck · typecheck:e2e | PASS |
| forbidden-pattern (+ out-of-`tx/` probes) · secret gate | PASS |
| `pnpm audit` | **PASS — 0** (after overriding `cross-spawn >=7.1.0`, `ws >=8.23.0`; see §7) |
| build (Next static export) · bundle (31 files, **0 unknown hosts**, 0 sourcemaps) · csp | PASS |
| unit tests | **PASS — 199** (security 174 · apps/web 5 · chain-config 7 · token-registry 13) |
| Playwright e2e (desktop + mobile; incl. SEC-1..4, SIM-1) | PASS **in CI** (no browser in the dev sandbox → SKIP locally) |
| **Verified:** `transactionsEnabled` false on every network; no reachable signing path; mainnet blocked; no write API outside `tx/`. |

## 5. What we ask the reviewer to deliver
1. An explicit statement on whether the **read-only invariant** holds (Scope A):
   any reachable path that could sign or move funds?
2. An assessment of the **Phase 2 containment** (Scope B): is the gated write
   surface + `transactionsEnabled` + forbidden-gate design sound; could the gate
   be bypassed; is the simulation honest (never "safe", fails closed)?
3. Feedback on the **Phase 2 design** (`PHASE_2_TRANSACTIONS.md`): P1–P11/P6,
   the P3 shown-equals-signed guarantee, the open questions in §11.
4. Findings by severity (critical/high/medium/low/info) with file+line and repro.
5. A go / no-go recommendation for connecting the wallet hook and, separately,
   for enabling testnet transactions.
Beyond that: input handling (address poisoning, RPC-URL validation), untrusted
on-chain data rendering, supply chain, CSP/headers.

## 6. Remaining risks, untested paths & open decisions (be honest with the reviewer)
- **No external review has happened yet** — all prior assessments are internal.
- **Untested at runtime:** the single `sendTransaction` line in `tx/send.ts` (the
  pure gate around it is unit-tested; apps/web has no wallet to exercise the real
  call). When the hook is connected, add an e2e proving the connected path still
  refuses while disabled.
- **Simulation limitation:** no balance-change deltas / token-transfer effects are
  computed (needs tracing infra; deliberately not added). It answers executability
  + an advisory gas estimate only.
- **Open design decisions (`PHASE_2_TRANSACTIONS.md` §11):** Permit2 yes/no;
  swaps in-house vs external; simulation local-only vs 3rd-party; fee display;
  connector scope; batching/AA.
- **Cross-provider conflict detection** is reduced to fail-closed; full
  multi-provider cross-check is future work.

## 7. Gate 8 — reproducible builds (status: LARGELY RESOLVED; see REPRODUCIBLE_BUILD.md)
Two independent clean builds on the pinned toolchain (Node 22, pnpm 10.34.5,
`--frozen-lockfile`) are now **byte-identical**. As of Next 16.5 the static
export honours a deterministic build id — the static dir is
`_next/static/omikami-<version>` (e.g. `omikami-0.5.8`), not a random hash — and
no build-host paths leak into the output. 2026-12-15 evidence: both builds gave
manifest SHA-256 `34a18454…b59c8` over 29 files (`pnpm release:hash`). The SBOM
(194 deps, all permissive licenses) and release manifest are git-ignored
generated artifacts; regenerate with `pnpm sbom` / `pnpm release:hash`. Full
method, repro steps and honest caveats are in
`docs/reviews/REPRODUCIBLE_BUILD.md`. **Still open before mainnet:** independent
confirmation of byte-identical reproduction on a DIFFERENT OS/arch (a second CI
runner or the reviewer's machine). **Dependency note:** a fresh critical/high
advisory pair (`cross-spawn`, `ws` via viem) was patched via pnpm overrides on
2026-12-02, and a low minimatch advisory via the eslint 10.16 bump on 2026-12-13,
so the review base is clean (`pnpm audit` 0).

## 8. Reviewer shortlist (verified relevance + official links)

**Free / community (best-effort; not a formal audit, no liability, variable depth)**
- **wagmi + viem GitHub Discussions** — the exact libraries this app is built on;
  good for "extra eyes" and best-practice feedback.
  https://github.com/wevm/wagmi/discussions · https://github.com/wevm/viem/discussions
- A **security-minded peer** with dApp/front-end experience (independent of this repo).
- Note: **Code4rena** (https://code4rena.com/how-it-works) and **Sherlock**
  (https://sherlock.xyz) are competitive *smart-contract* audit contests funded by
  a sponsor prize pool (typically tens of thousands USD+); Sherlock's contest
  product is marked deprecated in favour of its Audit Engine. **Not a fit** for a
  read-only front-end with no contracts and no funds.

**Professional / paid (verified to do web3 front-end / dApp client security)**
- **Sigma Prime — Frontend Application Reviews** *(closest fit)*: explicitly covers
  dApp frontends, wallet integrations, signing flows and **transaction construction**
  (contract addresses, chain IDs, calldata, approval amounts, signing prompts).
  https://sigmaprime.io/services/frontend-web-application-review/ · public reports:
  https://github.com/sigp/public-audits
- **Cure53**: extensive wallet / dApp-frontend / browser-extension / MetaMask-Snap
  pentest + code-audit track record. https://cure53.de
- **Doyensec**: web3 wallet reviews incl. Zeal wallet (frontend + extension) and
  Brave Wallet. https://doyensec.com
- **Trail of Bits — Application Security** (web & API) and **Blockchain**
  (incl. off-chain / early-stage). https://trailofbits.com/services/application-security/
  (Verify frontend scope directly; they list a Uniswap browser-extension review.)

Always confirm each firm's current scope, availability and pricing on their own
site — figures and offerings change.

## 9. Reviewer evaluation checklist
- **Independence:** not a contributor to this repo; no conflict of interest;
  willing to state independence in writing.
- **Qualifications:** demonstrable **client-side web3 / dApp** app-sec work (public
  reports, references) — not smart-contract-only.
- **Scope:** read-only invariant + Phase 2 containment + Phase 2 design; input
  handling, untrusted-data rendering, supply chain, CSP/headers, build/deploy.
- **Deliverables:** findings by severity with file+line + repro; explicit
  read-only-invariant statement; go/no-go for the transaction phase; a re-test
  after fixes.
- **Pricing & terms:** fixed quote or day-rate + estimated days; what a re-test
  costs; report confidentiality/publication terms; NDA if required.
- **Logistics:** everything is public & read-only — **no repo write access, no
  secrets** to hand over.

## 10. Ready-to-send outreach message (signed Reprisal)

> **Subject:** Independent security review request — OMIKAMI WALLET (read-only, Sepolia testnet)
>
> Hi [name],
>
> I'm looking for an independent security review of a small, open-source project
> before it grows further. OMIKAMI WALLET is a **non-custodial, read-only**
> Ethereum wallet & DeFi dashboard on the **Sepolia testnet**. It reads balances,
> tokens, activity and allowances and shows a transfer *preview* with a read-only
> pre-flight simulation. It holds no keys, signs nothing, and has **no reachable
> transaction, approval, swap or mainnet path** — a full transaction pipeline
> exists in code but is **disabled on every network** (`transactionsEnabled` is
> false; the one wallet-write entry point is unreachable, enforced by a CI gate).
> Enabling it is gated on this review.
>
> The codebase is a small, fully-typed pnpm monorepo; the security-critical logic
> is a set of pure, unit-tested functions (199 unit tests), and every check runs
> in CI (lint, typecheck, forbidden-API gate, secret scan, CodeQL, bundle-egress
> allowlist, `pnpm audit` 0, Playwright on desktop + mobile).
>
> - Repo (public, MIT): https://github.com/Reprisal369/OMIKAMI-WALLET
> - Review base: latest `main` (I'll confirm the exact commit)
> - Live preview: https://omikami-wallet.pages.dev
> - Scope + evidence: `SECURITY_AUDIT_SCOPE.md`, `THREAT_MODEL.md`,
>   `docs/design/PHASE_2_TRANSACTIONS.md`, `docs/reviews/REVIEWER_HANDOFF.md`
>
> The questions I care about most: **(1)** does the read-only invariant truly hold
> — is there any reachable path that could sign or move funds? **(2)** is the
> containment of the disabled transaction architecture sound? Feedback on input
> handling (address poisoning, RPC-URL validation), untrusted on-chain data
> rendering, supply chain and the CSP/headers is very welcome. No credentials are
> needed — you'd use your own wallet on Sepolia, and nothing can move real funds.
>
> Could you share your availability, approach and a rough quote (or, for a
> community review, any time you can spare)? Happy to hop on a call.
>
> Thanks,
> Reprisal

## 11. After the review
1. Triage findings; fix criticals/highs via the normal PR + CI flow.
2. Re-run the full suite; cut a new immutable tag for the reviewed, fixed state.
3. Only then revisit the transaction phase — behind its own Phase-2 threat-model
   sign-off and, before mainnet, a separate paid audit + the `MAINNET_CHECKLIST.md`
   gates. Never describe the wallet as audited/secure until a completed review and
   resolved findings support it.
