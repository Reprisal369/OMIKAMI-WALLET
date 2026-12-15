# Changelog

All notable changes to OMIKAMI WALLET are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> Status: every version below is **read-only** and **testnet-only (Ethereum
> Sepolia)**. Nothing has been published or deployed. The wallet holds no keys,
> signs nothing, and takes no custody. Version tags mark stable local
> checkpoints so a future change that breaks something can be rolled back to a
> known-good state. The first PUBLIC release is gated on: GitHub CI active,
> Actions pinned to commit SHAs, CSP enforced at hosting, and an independent
> external review (see `MAINNET_CHECKLIST.md` and `docs/reviews/`).

## [Unreleased]

- **Removed the premature ERC-20 approve/revoke *construction* module
  (`@omikami/security` `tx-approve`) and its tests (STATUS: REVIEW).** That was a
  Stage-2.2 *write* feature built ahead of its place in the roadmap: the first
  write release is send-only by design (§8), and no signing/transaction path
  belongs in the tree before the external review. The read-only allowance
  *detection* (`allowance.ts` — surfacing approvals and flagging unlimited/risky
  ones) is unaffected and stays; a revoke *action* can return as Stage 2.2 after
  send, post-review. Unit count returns to **199**. `transactionsEnabled` stays
  false everywhere.
- **Gate 8 (reproducible builds) — largely resolved (STATUS: REVIEW; docs only).**
  Two independent clean builds on the pinned toolchain (Node 22, pnpm 10.34.5,
  `--frozen-lockfile`) are now byte-identical (manifest SHA-256 `34a18454…b59c8`,
  29 files); the static dir is the deterministic `omikami-<version>` and no host
  paths leak. Added `docs/reviews/REPRODUCIBLE_BUILD.md`; updated
  `RELEASE_CHECKLIST.md` and `REVIEWER_HANDOFF.md`. Still open before mainnet:
  cross-OS/arch confirmation.
- **Dependency security patch (2 advisories → 0) + external-review package
  refreshed (STATUS: REVIEW; no functionality change).** Patched a fresh critical
  `cross-spawn` (dev-only, via eslint) and high `ws` (via viem) through pnpm
  overrides (`cross-spawn >=7.1.0`, `ws >=8.23.0`); `pnpm audit` back to **0**.
  Rewrote `docs/reviews/REVIEWER_HANDOFF.md` for the current state: read-only vs
  Phase 2 scope separation, security evidence (unit **199**, all gates green),
  simulation / state-machine / gated-send summary, Gate 8 (reproducible builds)
  status, remaining risks and untested paths, a **verified reviewer shortlist**
  (free community + professional, with official source links) and a reviewer
  evaluation checklist. External validation still pending — not audited.
- **STATUS: REVIEW — simulation wired into the transaction lifecycle
  (`tx-state-machine`; no transactions enabled).** Added an explicit, optional
  `simulating` step to the pure state machine (design §9):
  `previewing → simulating → previewing (+ advisory result)`. A signature cannot
  be requested while a pre-flight is in flight (`requestSignature` only fires
  from `previewing`), so the user can never sign mid-simulation. The verdict is
  advisory and carried forward to `awaiting-signature` / `pending`; a `revert`
  result is surfaced loudly by the UI but does NOT hard-block — the wallet is the
  final authority (§4.6), and the hard gate stays the wrong-network check (P5).
  New unit tests; `transactionsEnabled` stays false.
- **STATUS: REVIEW — Phase 2 read-only transaction simulation (`@omikami/security`
  `tx-simulation`; no transactions enabled).** A pre-flight engine that runs a
  read-only gas-estimation / `eth_call`-style check over the approved RPC to
  detect whether a transaction WOULD revert, classified as **passed / warning /
  revert / unverified / unavailable**. Honest by design: a clean pre-flight is
  NEVER called "safe" (only "would not revert under current state"); balance
  changes are **not fabricated** and not computed — a documented limitation, no
  tracing service added; every uncertainty (wrong/unknown network, no account,
  timeout, malformed, conflicting source) **fails closed** to `unavailable` and
  makes no RPC call when a precondition already fails; unverified tokens are
  `unverified`, never `passed`; stale results (account/network/input change) are
  discarded. The injected read client's type exposes only `estimateGas` — no
  signing/sending capability — and the forbidden-pattern gate blocks write APIs
  here too. Wired read-only into the Transfer-preview panel (advisory verdict;
  no new input, no send control, no new egress — bundle still 31 files / 0
  unknown hosts). Covered by mocked-provider unit tests (+21) and a Playwright
  test (SIM-1) proving a verdict renders and no signing reaches the provider.
  `transactionsEnabled` stays false; THREAT_MODEL.md updated (P6, REVIEW).
  Unit 173 → **194**.
- **Phase 2 groundwork started (owner decision, 2026-11-03).** The external
  security review is now deferred to before mainnet / real funds, rather than
  gating testnet build work. Transaction *groundwork* may land on the testnet
  track, but **no transactions are enabled**: `transactionsEnabled` stays false
  for every chain and no write/sign code exists. Mainnet remains gated on the
  external review and a contract audit where applicable.
- **Expanded pure-security unit coverage** (test-only, no product code, no
  version bump): added `packages/security/src/edge-cases.test.ts` — 19 edge-case
  tests for address-validation casing, address-poisoning partial-match negatives
  (both ends must match), connect-error message/name routing, security-status
  variants, allowance-risk precedence (zero/unlimited over unverified), and
  quarantine scoping. Security package 74 → 93 tests; suite total 94 → 113.
- **Manual refresh on Token balances** (read-only UX; no version bump, no new
  wallet capability): the balances panel now shows an "Updated HH:MM:SS"
  timestamp and a quiet **Refresh** button that re-runs the existing read-only
  `balanceOf` reads via wagmi's `refetch`. It only re-reads what the panel
  already shows — no new chain interaction, no signing, no new egress — and
  appears only when connected on Sepolia. Covered by e2e test 16, which asserts
  the control's accessible name is "Refresh" (never a transaction verb).
- **Phase 2 write-surface boundary (scaffolding only, no transactions).** Added
  `apps/web/src/lib/tx/` — the single reviewed location where wallet write/sign
  APIs may ever live (design §5) — containing **pure types only** (`TxRequest`
  §4.7, `TxState` §9, `TxErrorKind` §10) and no write code. Converted the M1
  forbidden-pattern gate to a **scoped allowlist**: the write/sign/switch rule
  is now exempt ONLY under `apps/web/src/lib/tx/` and still fails everywhere
  else (every other rule — key material, storage, eval — still applies in the
  tx module too). `transactionsEnabled` remains false; the read-only invariant
  and its e2e proofs are unchanged. THREAT_MODEL.md records the Phase-2 status.
- **Dependency security patch (12 advisories → 0).** A fresh batch of advisories
  landed (same pattern as 0.5.8). Fixed: Next.js `16.3.8 → 16.4.4` (2 critical
  RCE + 1 high DoS — server-side features our static export never uses, but the
  audit gate flags them regardless); `zod → 4.6.6` (high ReDoS/memory);
  `vitest → 4.1.12` (@vitest/mocker code-injection); and pnpm overrides
  `vite 8.3.5` (file-serving / XSS) + `minimatch >=11.0.1` (ReDoS) — all
  dev/test-only, not shipped in the export. `pnpm audit` back to **0** (was
  2 critical · 3 high · 6 moderate · 1 low); all gates green; egress unchanged
  (bundle 31 files, 0 unknown hosts); still read-only, no transactions.
- **Phase 2 pure send-construction core (`@omikami/security` `tx-build`, no
  transactions enabled).** Added pure, unit-tested logic to build the immutable
  `TxRequest` for a native or ERC-20 `transfer` and to decode it back from its
  own calldata, plus `assertShownEqualsSigned` — the P3 structural guarantee
  that re-decodes the outgoing request and hard-blocks any divergence between
  what the UI showed and what would be signed. Decoding refuses non-`transfer`
  calldata, token calls carrying native value, and undecodable bytes (no blind
  signing, P2). Contains **no wallet write/sign APIs** (viem `encode/decode`
  only), so it lives in `@omikami/security`, not the write-surface module. The
  shared `TxRequest`/`TxState`/`TxErrorKind` types moved to `@omikami/types` as
  the single source of truth; `apps/web/src/lib/tx/` now re-exports them.
  `transactionsEnabled` stays false; nothing is wired into the UI. New unit
  tests for build/decode/round-trip/P3-tampering.
- **Phase 2 pure transaction-flow building blocks (`@omikami/security`
  `tx-flow`, no transactions enabled).** Added the fail-safe helpers a later
  send flow will compose, all pure and wallet-API-free: `classifyTxError` +
  `txErrorMessage` (the safe, non-leaking error taxonomy of design §10),
  mirroring the read-only `classifyConnectError` hygiene; `checkTransactionNetwork`
  (the wrong-network gate, threat P5 — only the exact intended chain passes, an
  unknown chain blocks, and the app never switches networks for you); and
  `buildVerifiedSend` (builds the request together with the preview it decodes
  to, §4.7). The actual broadcast stays injected at the write-surface boundary
  later. New unit tests; `transactionsEnabled` remains false; still read-only.
- **Dependency security patch (7 advisories → 0).** Next.js `16.4.4 → 16.4.6`
  resolves 7 moderate advisories (information disclosure / cache poisoning /
  image-SVG / HttpOnly-cookie — all server-side cache and image features our
  static export never uses, but the audit gate flags them regardless). `pnpm
  audit` back to **0**; all gates green; egress unchanged (bundle 31 files,
  0 unknown hosts); still read-only, no transactions.
- **Phase 2 transaction lifecycle state machine (`@omikami/security`
  `tx-state-machine`, no transactions enabled).** A pure reducer composing the
  earlier building blocks into the explicit lifecycle of design §9: `idle →
  previewing → awaiting-signature → pending → confirmed | failed | replaced |
  dropped`. Two safety properties are structural: every failure transition
  lands on `failed` (or a terminal receipt) with a safe error kind — never a
  silent proceed — and every transition fires ONLY from its expected source
  state, so a mis-ordered call is a no-op that cannot skip a guard (e.g. jump
  straight to `pending`). The wrong-network gate runs before `awaiting-signature`
  (P5). Side effects (sign, broadcast, poll) stay injected at the write-surface
  boundary; the machine itself touches no wallet API. New unit tests cover the
  happy path, safe failures, and mis-ordered-call no-ops; still read-only.
- **Transfer preview now shows the exact request that would be built (read-only,
  no send control).** The Transfer-preview panel feeds valid input through
  `buildVerifiedSend` and displays the resulting `TxRequest` (to, value,
  calldata, chain id) alongside the values **decoded from those same bytes**
  (recipient, amount) — making the P3 "what you see is what would be signed"
  guarantee visible on the site — plus the wrong-network check (P5). It is
  display-only: no new inputs and no send/sign control, so the read-only
  invariant holds (still exactly three inputs, zero transaction buttons).
  Covered by new e2e test 22. `transactionsEnabled` stays false.
- **First gated wallet-write entry point (`apps/web/src/lib/tx/send.ts`, still
  unreachable).** The first real write code: `sendGatedTransaction` hands the
  exact `TxRequest` to an injected wallet — but only after `assertTransactionsEnabled`
  (new, in `@omikami/security`) passes, and it never does in this build
  (`transactionsEnabled` is false everywhere), so the wallet call is unreachable
  and no signature is ever requested. This is the single, reviewed choke point
  for all future writes; it lives in the M1-exempt `tx/` directory, and the
  forbidden-pattern gate still fails on a `sendTransaction` anywhere else
  (proven by probe). The pure gate (`assertTransactionsEnabled` +
  `TransactionsDisabledError`) is unit-tested; nothing is wired into the UI.
- **STATUS: REVIEW — pre-connection security hardening (no transactions
  enabled, no hook connected).** Hardened and proved the containment of the
  disabled transaction module:
  - **Narrowed the forbidden-pattern exception** to the single `sendTransaction`
    primitive under `apps/web/src/lib/tx/` only. The broad write/sign/switch
    rule (hooks, `writeContract`, `signTypedData`, `switchChain`, …) is now
    forbidden **everywhere, including `tx/`** — the smallest exception the
    current code needs. Verified by 6 probes (`sendTransaction` inside tx/ OK;
    outside tx/ FAILS; `useSendTransaction`/`writeContract`/`signTypedData`
    inside tx/ all FAIL).
  - **Mocked-provider unit tests for the real wallet invocation** (`apps/web`
    gains a node-only vitest runner): gate OFF → `TransactionsDisabledError` and
    **zero** calls to the wallet; gate ON (wiring proof) → the exact request,
    once; rejected-wallet propagation without retry; request not mutated.
  - **Adversarial security scenarios** (pure, no wallet): network change during
    preparation blocks (P5), unknown/disconnected network fails closed, stale /
    mismatched preview is rejected (P3), duplicate submission is prevented
    (re-sign and re-request are no-ops; terminal states are final), the request
    embeds no sender.
  - **Playwright runtime security proofs** (mocked provider records every
    method): no signing/write method ever reaches the provider, no send/sign
    control exists while disabled, unsupported networks stay blocked, read-only
    functionality unaffected. (Run in CI; skipped locally without a browser.)
  - Verified: `transactionsEnabled` false on every network, no reachable signing
    path (`tx/send.ts` imported nowhere), mainnet blocked, no gate conflict.
    Full suite green; unit 160 → **173**. PROJECT_STATE.md + THREAT_MODEL.md
    (REVIEW item P11) updated. **Nothing enabled, merged, deployed, or tagged.**

Dependency security update; still strictly read-only and testnet-only. No
first-party product-code, transaction, egress, or read-only-invariant changes.

### Security
- **Next.js `16.3.5` → `16.3.8`** — resolves multiple advisories (including
  critical/high) affecting `next` (vulnerable `<16.3.8`).
- **`sharp` override → `>=0.35.5`** — resolves the transitive `sharp` advisory
  (`<0.35.5`, pulled via `next`).
- **`source-map-js` override → `>=1.2.2`** — resolves the transitive dev/test
  advisory (`<1.2.2`, via `vitest > vite > postcss`).
- `pnpm audit` back to **0 vulnerabilities** (was **1 critical · 3 high · 4
  moderate · 1 low**).

### Verified
- All gates green: lint · typecheck (all + e2e) · unit **113** · forbidden ·
  secrets · build · bundle (0 unknown hosts — egress unchanged) · CSP · audit
  **0**. Still read-only; no transactions, no mainnet.

## [0.5.7] — 2026-09-17 — Reproducible builds (Gate 8)

Build-config change; still strictly read-only and testnet-only. No product-code
logic, transaction, egress, or read-only-invariant changes.

### Build
- **Reproducible static export (Gate 8).** Pinned the Next.js build ID
  (`generateBuildId → omikami-<version>`). Next otherwise generated a random ID
  per build, which was the *only* source of byte-level non-determinism. Two clean
  builds of the same commit now produce an **identical** `pnpm release:hash`
  manifest, so a reviewer (or CI) can independently verify that a deployment was
  built from the tagged source. Side effect: the CSP inline-script hashes are now
  stable per version too.

### Verified
- Two clean builds → **identical** manifest SHA-256. All gates green: lint ·
  typecheck (all + e2e) · unit **94** · forbidden · secrets · build · bundle
  (0 unknown hosts) · CSP · audit **0**. Still read-only; no transactions, no
  mainnet.

## [0.5.6] — 2026-09-15 — Security patch + dependency currency

Dependency security update and currency refresh; still strictly read-only and
testnet-only. No first-party product-code, transaction, egress, or
read-only-invariant changes. Supersedes the v0.5.5 audit candidate (which is now
itself outdated and carries the pre-patch `next`).

### Security (the reason for this release)
- **Next.js `16.2.12` → `16.3.5`** — resolves two advisories (critical/high)
  affecting `next` (vulnerable `<16.3.3`).
- **`sharp` override → `>=0.35.4`** — resolves the transitive `sharp` advisory
  (`<0.35.4`, pulled via `next`).
- **vitest `4.1.10` → `4.1.11`** (+ `@vitest/mocker`) — resolves the dev/test
  advisory (`<4.1.11`).
- `pnpm audit` now reports **0 vulnerabilities** (was **2 critical · 1 high · 2
  moderate**).

### Dependencies (currency, non-security)
- Rest of the dependency group brought current via reviewed Dependabot merges:
  react / react-dom `19.2.8 → 19.3.0`, viem `2.55.10 → 2.56.3`, wagmi
  `3.7.5 → 3.7.7`, plus `@tanstack/react-query`, `zod`, and dev tooling
  (`@playwright/test`, `eslint`, `typescript-eslint`, `@types/*`). **Egress
  unchanged** — the bundle gate verified viem 2.56 introduces no new host.

### Verified
- All gates green: lint · typecheck (all + e2e) · unit **94** · forbidden ·
  secrets · build · bundle (0 unknown hosts — runtime egress unchanged) · CSP ·
  audit **0**. Still read-only; no transactions, no mainnet.

## [0.5.4] — 2026-07-31 — Accessibility pass (WCAG 2.1/2.2 AA)

UI-only accessibility improvements from an internal a11y review
(`docs/reviews/ACCESSIBILITY_REVIEW.md`). No functional, security, transport,
CSP, or read-only-invariant changes; still strictly read-only and testnet-only.

### Accessibility
- Added accessible names (`aria-label`) to the icon/short explorer & transaction
  links (including the bare "↗" links) so screen readers announce their purpose.
- Added a page `<h1>` (the wordmark) and a "Skip to main content" link; gave
  `<main>` an `id` target.
- Added a baseline keyboard focus ring (`:where(...):focus-visible` in
  `globals.css`) so small inline controls (copy, retry, explorer links) show
  focus on the dark theme.
- Linked the Settings RPC field to its help/error text via `aria-describedby`
  and `aria-invalid`.
- Raised the `--omi-danger` token to `#d46a6a` so small red text clears the
  4.5:1 contrast threshold (was 4.16:1) even over its tinted background.
- Enlarged small tap targets (copy buttons, "↗" links) to ≥24 px, and added a
  polite live announcement to the copy buttons.

### Verified
- Gates green: lint, typecheck (all + e2e), unit, forbidden, secrets, build,
  bundle, CSP. (e2e runs as a required CI check on the PR.)

## [0.5.3] — 2026-07-27 — Static-analysis (CodeQL) findings addressed

Free-tools security review (GitHub CodeQL). No new features; still read-only.

### Security
- **Fixed a polynomial regular expression (ReDoS, CodeQL High)** in
  `parseAmountInput` (`packages/security/src/send-preview.ts`): the ambiguous
  `\d*\.?\d*` amount check is replaced with the non-ambiguous `\d*(?:\.\d*)?`,
  which accepts the same input with a single, linear parse. Impact was low
  (client-side, the user's own input) but the pattern is now robust.
- Documented why the CodeQL "Bad HTML filtering regexp" alert in
  `scripts/generate-csp.mjs` is a non-issue (build-time extractor over our own
  static export, never runs on untrusted input) — dismissed as won't-fix with a
  written rationale in the code.

### Verified
- Live deployment scored **A+** on securityheaders.com (all headers present).
- All gates green: lint, typecheck (all + e2e), unit, forbidden, secrets, build,
  bundle, audit.

## [0.5.2] — 2026-07-26 — Pin RPC transports (supply-chain hardening)

Dependabot triage follow-up. No new features; still strictly read-only.

### Security
- **Explicitly pin the app's RPC transports** in `wagmi.ts` (Sepolia default →
  `11155111.rpc.thirdweb.com`, mainnet/ENS → `eth.merkle.io`) instead of relying
  on viem's built-in chain defaults. viem 2.55.10 changed the mainnet default RPC
  to `ethereum.reth.rs`; pinning keeps the app's outbound host under our control
  and aligned with the CSP `connect-src`, the bundle allowlist, and PRIVACY.md,
  so a future dependency bump can no longer silently move our egress.
- Bundle allowlist: `reth.rs` added as a **bundled-but-never-contacted** viem
  chain constant (documented), since our transport is pinned.

### Notes
- This unblocks the pending Dependabot patch update (viem 2.55.10 / wagmi 3.7.4 /
  react 19.2.8 / next 16.2.12, …): with the transport pinned and the constant
  allowlisted, the bundle gate passes and runtime egress is unchanged.

## [0.5.1] — 2026-07-26 — Internal pre-audit hardening

Hardening applied after the internal pre-audit (`docs/reviews/INTERNAL_PRE_AUDIT_v0.5.0.md`).
No new features, no architectural changes; the wallet remains strictly read-only.

### Security
- **Read-only invariant is now an enforced build gate (M1).** The forbidden-pattern
  gate fails on any wallet write/sign/switch API in source
  (`useSendTransaction`, `useWriteContract`, `useSignMessage`, `writeContract`,
  `sendTransaction`, `switchChain`, …). The read-only promise is no longer only a
  convention.
- **Token-name spoofing defense (L4).** `sanitizeTokenText` now strips Unicode
  bidirectional/format and zero-width control characters (new unit test).

### Changed
- **Balance reads gated to supported chains (L1).** On an unsupported network the
  app defers to the wrong-network warning instead of attempting a read that errors.

### Docs
- Documented the RPC-URL DNS-rebinding limitation (L3), the custom-RPC/CSP UX
  trade-off (L5), and corrected a stale note about balance transports (I3).

### Verified
- lint · typecheck (all + e2e) · unit 86 · forbidden-pattern (with M1) · secrets ·
  build · bundle 37/0/0 · audit 0 — all green.

## [0.5.0] — 2026-07-25 — Read-only allowance dashboard

### Added
- **Allowance dashboard (read-only).** Discovers ERC-20 approvals from
  `Approval` event logs (via `eth_getLogs`, never a contract call) and shows,
  per active allowance: token name, symbol, spender (with copy + explorer),
  current allowance, an unlimited-allowance warning, a risk badge, and the
  verification source. Live allowance values are read **only** for reviewed
  registry tokens; unknown token contracts are quarantined and never called
  (THREAT_MODEL D3).
- Pure, unit-tested logic in `@omikami/security`: `summarizeApprovals`,
  `classifyAllowanceRisk`, `isUnlimitedAllowance` (11 tests).
- e2e test 21: dashboard is read-only, empty state on clean history, no
  approve/revoke/sign controls.

### Security
- No approve, revoke, permit, sign, send, swap, bridge, staking, or deployment
  path exists. Display only.

### Verified
- Local gates green: lint, typecheck (all + e2e), unit 85/85, forbidden-pattern,
  secrets, build, bundle (34 files / 0 unknown hosts), audit 0. Playwright 38/38
  (desktop + mobile).

## [0.4.0] — 2026-07-25 — Read-only transfer preview

### Added
- **Transfer preview (read-only).** Simulates a hypothetical transfer and runs
  OMIKAMI SHIELD checks before anything could ever be signed: invalid/non-EIP-55
  address, zero-address burn, sending to a token's own contract, self-send,
  address-poisoning lookalike, over-balance, too many decimals, unverified
  token. `signingAvailable` is a literal `false`; no submit/send/sign control
  exists.
- Pure, unit-tested logic: `buildSendPreview`, `parseAmountInput` (integer-only
  amount parsing, no floating point) — 20 tests.
- e2e tests 19–20.

### Fixed
- Dependency audit: patched a dev-only advisory (brace-expansion via
  eslint→minimatch, not shipped) with a pnpm override.

## [0.3.1] — 2026-07-13 — Security & build foundation (tooling)

### Added
- Verification gates as code: forbidden-pattern gate (key material, browser
  storage, HTML injection, credential inputs, keystore, eval), secret gate,
  bundle-allowlist gate; hardened ESLint bans; root `pnpm verify`.
- Reproducible-build manifest (`release-hash`) and SBOM generation.
- CI workflow definition (prepared, not yet active; actions must be pinned to
  commit SHAs before first run).
- Documents: DEPENDENCY_POLICY, PRIVACY, INCIDENT_RESPONSE, RELEASE_CHECKLIST,
  CONTRIBUTING, LICENSE (MIT).

### Known limitations
- Next 16 Turbopack export is not yet byte-reproducible (Gate 8, pre-mainnet).
- CSP must be enforced at the hosting layer (Gate 7).

## [0.3.0] — 2026-07-13 — Activity feed + quarantine

### Added
- Read-only recent ERC-20 activity from `eth_getLogs` (no indexer), with
  direction, amount, counterparty, block, and explorer links.
- Unknown-token **quarantine**: unsolicited/unknown token contracts are listed
  by address and never called by the app.
- User-configurable Sepolia RPC endpoint with strict validation (https-only;
  rejects credentials, localhost, private/loopback/link-local/CGNAT ranges,
  IPv6 literals, bare dotless hosts) — the app's only opt-in browser storage.

## [0.2.0] — 2026-07-13 — Portfolio

### Added
- Read-only ERC-20 balances for a reviewed token registry (Sepolia USDC,
  double-sourced: Circle docs + Etherscan). Token identity is always
  chainId + EIP-55 address; names/symbols are untrusted display strings,
  sanitized before rendering.

## [0.1.0] — 2026-07-13 — Read-only shell

### Added
- Injected-wallet connect/disconnect (EIP-1193 / EIP-6963), checksummed address
  display with poisoning-aware emphasis, native balance, network + wrong-network
  warning (no auto-switching), RPC status probe, and the OMIKAMI SHIELD status
  panel.
- Non-custodial by construction: no seed phrase, private key, or keystore import
  exists anywhere; `transactionsEnabled` is false everywhere (enforced by test).
- Playwright e2e harness with a mocked EIP-1193 provider and intercepted RPC.

[Unreleased]: https://example.com/omikami-wallet/compare/v0.5.0...HEAD
[0.5.0]: https://example.com/omikami-wallet/releases/v0.5.0
[0.4.0]: https://example.com/omikami-wallet/releases/v0.4.0
[0.3.1]: https://example.com/omikami-wallet/releases/v0.3.1
[0.3.0]: https://example.com/omikami-wallet/releases/v0.3.0
[0.2.0]: https://example.com/omikami-wallet/releases/v0.2.0
[0.1.0]: https://example.com/omikami-wallet/releases/v0.1.0
