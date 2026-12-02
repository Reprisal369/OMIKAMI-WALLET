/**
 * STATUS: REVIEW — tests for pure ERC-20 approve/revoke construction (Stage 2.2).
 * No wallet, no network, no signing — build + decode + P3 + risk only.
 */
import { describe, expect, it } from 'vitest';
import { decodeFunctionData, encodeFunctionData, erc20Abi, getAddress } from 'viem';
import {
  buildApproveTx,
  buildRevokeTx,
  decodeApproveTx,
  assertApproveShownEqualsSigned,
  classifyApproveRisk,
  ERC20_APPROVE_SELECTOR,
  type DecodedApprove,
} from './tx-approve';
import { TxDecodeError } from './tx-build';
import { UNLIMITED_THRESHOLD } from './allowance';

const SPENDER = '0x00000000000000000000000000000000deadbeef';
const SPENDER_CS = getAddress(SPENDER);
const USDC = '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238';
const USDC_CS = getAddress(USDC);
const CHAIN = 11155111;
const MAX_UINT256 = 2n ** 256n - 1n;

describe('buildApproveTx / buildRevokeTx', () => {
  it('encodes approve(spender, amount), no native value, targets the token', () => {
    const req = buildApproveTx({ token: USDC, spender: SPENDER, amount: 1_000_000n, chainId: CHAIN });
    expect(req.to).toBe(USDC_CS);
    expect(req.value).toBe(0n);
    expect(req.data.startsWith(ERC20_APPROVE_SELECTOR)).toBe(true);
    const decoded = decodeFunctionData({ abi: erc20Abi, data: req.data });
    expect(decoded.functionName).toBe('approve');
    expect(decoded.args[0]).toBe(SPENDER_CS);
    expect(decoded.args[1]).toBe(1_000_000n);
  });

  it('re-checksums token and spender', () => {
    const req = buildApproveTx({ token: USDC, spender: SPENDER, amount: 1n, chainId: CHAIN });
    expect(req.to).toBe(USDC_CS);
    expect(decodeApproveTx(req).spender).toBe(SPENDER_CS);
  });

  it('revoke is approve(spender, 0)', () => {
    const req = buildRevokeTx({ token: USDC, spender: SPENDER, chainId: CHAIN });
    const decoded = decodeApproveTx(req);
    expect(decoded.amount).toBe(0n);
    expect(decoded.isRevoke).toBe(true);
  });

  it('rejects a negative amount', () => {
    expect(() => buildApproveTx({ token: USDC, spender: SPENDER, amount: -1n, chainId: CHAIN })).toThrow(
      TxDecodeError,
    );
  });
});

describe('decodeApproveTx — round-trip and refusals (P2)', () => {
  it('round-trips a finite approval', () => {
    const req = buildApproveTx({ token: USDC, spender: SPENDER, amount: 2_500_000n, chainId: CHAIN });
    expect(decodeApproveTx(req)).toEqual({
      token: USDC_CS,
      spender: SPENDER_CS,
      amount: 2_500_000n,
      isRevoke: false,
      isUnlimited: false,
      chainId: CHAIN,
    });
  });

  it('flags an unlimited (max) approval', () => {
    const req = buildApproveTx({ token: USDC, spender: SPENDER, amount: MAX_UINT256, chainId: CHAIN });
    const decoded = decodeApproveTx(req);
    expect(decoded.isUnlimited).toBe(true);
    expect(decoded.amount >= UNLIMITED_THRESHOLD).toBe(true);
  });

  it('rejects an approve carrying native value', () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SPENDER_CS, 1n] });
    expect(() => decodeApproveTx({ to: USDC_CS, value: 1n, data, chainId: CHAIN })).toThrow(TxDecodeError);
  });

  it('rejects a different function (transfer) and garbage', () => {
    const transfer = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [SPENDER_CS, 1n] });
    expect(() => decodeApproveTx({ to: USDC_CS, value: 0n, data: transfer, chainId: CHAIN })).toThrow(TxDecodeError);
    expect(() => decodeApproveTx({ to: USDC_CS, value: 0n, data: '0xdeadbeef', chainId: CHAIN })).toThrow(TxDecodeError);
    expect(() => decodeApproveTx({ to: USDC_CS, value: 0n, data: '0x', chainId: CHAIN })).toThrow(TxDecodeError);
  });
});

describe('assertApproveShownEqualsSigned — P3', () => {
  const req = buildApproveTx({ token: USDC, spender: SPENDER, amount: 1_000_000n, chainId: CHAIN });
  const shown: DecodedApprove = decodeApproveTx(req);

  it('passes for a faithful preview', () => {
    expect(() => assertApproveShownEqualsSigned(req, shown)).not.toThrow();
  });
  it('BLOCKS a tampered amount', () => {
    expect(() => assertApproveShownEqualsSigned(req, { ...shown, amount: MAX_UINT256 })).toThrow(TxDecodeError);
  });
  it('BLOCKS a tampered spender', () => {
    expect(() =>
      assertApproveShownEqualsSigned(req, { ...shown, spender: getAddress(USDC) }),
    ).toThrow(TxDecodeError);
  });
});

describe('classifyApproveRisk — never "safe"; revoke protective, unlimited loudest', () => {
  it('revoke (0) → ok', () => {
    expect(classifyApproveRisk({ amount: 0n, spenderVerified: true })).toMatchObject({ status: 'ok', isRevoke: true });
  });
  it('unlimited → blocked', () => {
    expect(classifyApproveRisk({ amount: MAX_UINT256, spenderVerified: true })).toMatchObject({
      status: 'blocked',
      isUnlimited: true,
    });
  });
  it('finite + unverified spender → warning', () => {
    expect(classifyApproveRisk({ amount: 1n, spenderVerified: false }).status).toBe('warning');
  });
  it('finite + verified spender → info (lowest shown, not a guarantee)', () => {
    expect(classifyApproveRisk({ amount: 1n, spenderVerified: true }).status).toBe('info');
  });
});
