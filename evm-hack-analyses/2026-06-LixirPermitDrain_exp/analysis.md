# 2026-06 — LixirPermitDrain: Lixir vault permit signature bypass — any holder's vault shares drained with a forged signature

**Incident summary:** Lixir is a Uniswap-v3 active-liquidity manager. Users deposit into a per-pair vault (an ERC-20 "Lixir vault token", lv_X-Y A/B) and the vault parks the liquidity inside Uniswap V3 positions; the vault token is the receipt. Like many receipt tokens it implements ERC-2612 permit() so a holder can approve a spender with an off-chain signature instead of an on-chain approve tx. The fatal flaw is in that permit. A correct ERC-2612 implementation runs the digest through ecrecover and requires the returned address to equal owner. Lixir's implementation instead only checked that the precompile returned *something* — recovered != address(0) — and skipped the recovered == owner comparison entirely. Because ecrecover always returns a non-zero address for any well-formed (hash, v, r, s) (it has no notion of a "wrong" signature, only a malformed one), the attacker could pass a completely made-up v=28, r, s constant and permit would dutifully write _allowance[owner][attacker] = value. The attacker ran this against every holder of all six Lixir vaults (lv_WETH-USDC A/B, lv_LIX-WETH A/B, lv_USDC-USD

**Loss: 2.60 ETH, 4,477.72 USDC, 3,609.95 USDT, 24,182.56 LIX (≈ $33k at the time).** Bug class: **vuln/auth/signature-validation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,391,315 / 2026-06 |
| Chain / block | Ethereum mainnet / 25,391,315 / 2026-06 |
| Vulnerable contract | Lixir vault tokens — 0xfD4c…78390 (and 5 siblings), logic impl 0x2Ce1…95CD |
| Attacker | 0x3Fa8…a6cf |
| Attacker contract | 0xEFd1…9b76 |
| Attack tx | 0x1702…a41da |
| Loss | 2.60 ETH, 4,477.72 USDC, 3,609.95 USDT, 24,182.56 LIX (≈ $33k at the time) |
| Bug class | vuln/auth/signature-validation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-LixirPermitDrain_exp/LixirPermitDrain_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-LixirPermitDrain_exp" (rewrite)

Lixir is a Uniswap-v3 active-liquidity manager. Users deposit into a per-pair vault (an ERC-20 "Lixir vault token", lv_X-Y A/B) and the vault parks the liquidity inside Uniswap V3 positions; the vault token is the receipt. Like many receipt tokens it implements ERC-2612 permit() so a holder can approve a spender with an off-chain signature instead of an on-chain approve tx. The fatal flaw is in that permit. A correct ERC-2612 implementation runs the digest through ecrecover and requires the returned address to equal owner. Lixir's implementation instead only checked that the precompile returned *something* — recovered != address(0) — and skipped the recovered == owner comparison entirely. Because ecrecover always returns a non-zero address for any well-formed (hash, v, r, s) (it has no notion of a "wrong" signature, only a malformed one), the attacker could pass a completely made-up v=28, r, s constant and permit would dutifully write _allowance[owner][attacker] = value. The attacker ran this against every holder of all six Lixir vaults (lv_WETH-USDC A/B, lv_LIX-WETH A/B, lv_USDC-USD

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-LixirPermitDrain_exp`: loss 2.60 ETH, 4,477.72 USDC, 3,609.95 USDT, 24,182.56 LIX (≈ $33k at the time); date Ethereum mainnet / 25,391,315 / 2026-06.
- Registry classes: `vuln/auth/signature-validation · vuln/logic/missing-check`.
