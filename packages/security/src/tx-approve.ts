/**
 * OMIKAMI SHIELD — pure ERC-20 APPROVE / REVOKE construction (Phase 2, Stage 2.2).
 *
 * STATUS: REVIEW. Pure and side-effect free: it BUILDS the immutable `TxRequest`
 * for an `approve(spender, amount)` call and DECODES it back from its own bytes.
 * It never signs, broadcasts, or touches a wallet — the single wallet-write path
 * stays in `apps/web/src/lib/tx/`, gated off. Transactions remain disabled.
 *
 * Design §4.2 / threat E1: the default should be an EXACT amount; "unlimited" is
 * never a safe default and always carries a loud warning. REVOKE is
 * `approve(spender, 0)` — the single highest-value user-protection action.
 * P3 (design §4.7): the preview is decoded from the request's own calldata, so
 * what the user sees is exactly what would be signed.
 */
import { decodeFunctionData, encodeFunctionData, erc20Abi, getAddress } from 'viem';
import type { SecurityCheckStatus, TxRequest } from '@omikami/types';
import { TxDecodeError } from './tx-build';
import { isUnlimitedAllowance } from './allowance';

/** The 4-byte selector of ERC-20 `approve(address,uint256)`. */
export const ERC20_APPROVE_SELECTOR = '0x095ea7b3';

export interface BuildApproveParams {
  /** ERC-20 token contract (any case; re-checksummed). */
  token: string;
  /** Spender being granted the allowance (any case; re-checksummed). */
  spender: string;
  /** Allowance in base units. `0n` is a revoke. Never a float. */
  amount: bigint;
  chainId: number;
}

/**
 * Builds the `TxRequest` for `approve(spender, amount)`. Pass the EXACT amount
 * needed — this function does not inflate to unlimited. A negative amount is
 * rejected ({@link TxDecodeError}).
 */
export function buildApproveTx(params: BuildApproveParams): TxRequest {
  if (params.amount < 0n) {
    throw new TxDecodeError('approve amount cannot be negative');
  }
  const token = getAddress(params.token);
  const spender = getAddress(params.spender);
  const data = encodeFunctionData({
    abi: erc20Abi,
    functionName: 'approve',
    args: [spender, params.amount],
  });
  // An approval moves no native value; it only changes an allowance on the token.
  return { to: token, value: 0n, data, chainId: params.chainId };
}

/**
 * Builds a REVOKE — `approve(spender, 0)` — the single highest-value protection
 * in Phase 2 (design §4.2). Wires directly onto the existing read-only allowance
 * dashboard: each active allowance can construct exactly this.
 */
export function buildRevokeTx(params: { token: string; spender: string; chainId: number }): TxRequest {
  return buildApproveTx({ token: params.token, spender: params.spender, amount: 0n, chainId: params.chainId });
}

export interface DecodedApprove {
  token: `0x${string}`;
  spender: `0x${string}`;
  amount: bigint;
  /** True when the amount is 0 — i.e. a revoke. */
  isRevoke: boolean;
  /** True when the amount is effectively unlimited (>= 2^255). */
  isUnlimited: boolean;
  chainId: number;
}

/**
 * Decodes an approve `TxRequest` back into its meaning, reading the request's own
 * bytes. Anything that is not a clean `approve` with zero native value throws —
 * there is no "unknown, just sign it" path (threat P2).
 */
export function decodeApproveTx(req: TxRequest): DecodedApprove {
  if (req.value !== 0n) {
    throw new TxDecodeError('an approve must not carry native value');
  }
  if (req.data === '0x') {
    throw new TxDecodeError('empty calldata is not an approve');
  }
  let decoded;
  try {
    decoded = decodeFunctionData({ abi: erc20Abi, data: req.data });
  } catch {
    throw new TxDecodeError('calldata does not decode against the ERC-20 ABI');
  }
  if (decoded.functionName !== 'approve') {
    throw new TxDecodeError(`unexpected function in calldata: ${String(decoded.functionName)}`);
  }
  const [spender, amount] = decoded.args;
  return {
    token: getAddress(req.to),
    spender: getAddress(spender),
    amount,
    isRevoke: amount === 0n,
    isUnlimited: isUnlimitedAllowance(amount),
    chainId: req.chainId,
  };
}

/**
 * P3 structural check (design §4.7): re-decode the outgoing approve and assert it
 * equals exactly what the UI showed. Any divergence throws and the request must
 * NOT be handed to a wallet.
 */
export function assertApproveShownEqualsSigned(req: TxRequest, shown: DecodedApprove): void {
  const actual = decodeApproveTx(req);
  const mismatch =
    actual.token !== getAddress(shown.token) ||
    actual.spender !== getAddress(shown.spender) ||
    actual.amount !== shown.amount ||
    actual.chainId !== shown.chainId;
  if (mismatch) {
    throw new TxDecodeError(
      'the approval shown to the user does not match the request that would be signed',
    );
  }
}

export interface ApproveRisk {
  status: SecurityCheckStatus;
  label: string;
  isRevoke: boolean;
  isUnlimited: boolean;
}

/**
 * Classifies the risk of an approve action (design §4.2 / threat E1). Never says
 * "safe": an exact approval to a reviewed spender is the LOWEST risk shown, not a
 * guarantee. Revoke (amount 0) is protective; unlimited is the loudest warning.
 */
export function classifyApproveRisk(input: { amount: bigint; spenderVerified: boolean }): ApproveRisk {
  if (input.amount === 0n) {
    return { status: 'ok', label: 'Revoke — sets the allowance to 0', isRevoke: true, isUnlimited: false };
  }
  if (isUnlimitedAllowance(input.amount)) {
    return { status: 'blocked', label: 'Unlimited approval', isRevoke: false, isUnlimited: true };
  }
  if (!input.spenderVerified) {
    return { status: 'warning', label: 'Unverified spender', isRevoke: false, isUnlimited: false };
  }
  return { status: 'info', label: 'Exact-amount approval', isRevoke: false, isUnlimited: false };
}
