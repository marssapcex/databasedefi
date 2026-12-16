# 2026-05 — LegendaryMoneyMonNft: LegendaryMoneyMonNft Exploit — cliamRewred() Signature Bypass via ecrecover → address(0) == admin

**Incident summary:** LegendaryMoneyMonNft.cliamRewred() lets any caller pull an arbitrary ERC20 amount out of the contract, gated only by an off-chain admin signature checked through verify() (LegendaryMoneyMonNft.sol:885-895). The signature check terminates in: Two facts combine into a total bypass: 1. ecrecover returns address(0) for a malformed signature (e.g. r = s = 0). The contract never rejects that zero return — recoverSigner hands it straight back to verify, which compares it to admin. 2. admin had been set to the zero address on-chain. The owner had earlier called changeadmin(address(0)) (:629-631), so admin == address(0) at the fork block (verified in the trace: NFT.admin() → 0x000…000). So the equality ecrecover(...) == admin reduces to address(0) == address(0) → always true. The attacker submitted cliamRewred(MON, fullBalance, 0, block.timestamp, "", forgedSig) with a 65-byte signature of (r = 0, s = 0, v = 27), verify() returned true, and the contract transferred its entire 24,306.53 MON balance to the attacker. The attacker then dumped that MON into the MON/USDT PancakeSwap V3 pool for 85,

**Loss: ~$85,519 — 24,306.53 MON drained from the NFT contract, swapped to 85,519.47 USDT.** Bug class: **vuln/auth/signature-validation · vuln/logic/missing-check · vuln/access-control/missing-owner-check**.

| Field | Value |
|---|---|
| Date | BSC / 100,937,039 / May 28, 2026 |
| Chain / block | BSC / 100,937,039 / May 28, 2026 |
| Vulnerable contract | LegendaryMoneyMonNft ("Legendary MoneyMon NFTs") — 0x92D60629FF5d53a0098B51E9b1D59546D1D8e5B6 |
| Victim / pool | Moneymon (MON) — 0xA1C1A7341a1713F174D59926E49E4A1228924100 |
| Attacker | 0xE1582248C593Df4B367e131922438Fec9D76E787 |
| Attacker contract | 0x157ba211f05dd2c83006be949e12b2f0f0a0c1d9 (EIP-7702 delegate of the EOA) |
| Attack tx | 0x15c835c070672948b3487d35254bce96831bec9f5212f78b04e683fed74bf4a2 |
| Loss | ~$85,519 — 24,306.53 MON drained from the NFT contract, swapped to 85,519.47 USDT |
| Bug class | vuln/auth/signature-validation · vuln/logic/missing-check · vuln/access-control/missing-owner-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-LegendaryMoneyMonNft_exp/LegendaryMoneyMonNft_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-LegendaryMoneyMonNft_exp" (rewrite)

LegendaryMoneyMonNft.cliamRewred() lets any caller pull an arbitrary ERC20 amount out of the contract, gated only by an off-chain admin signature checked through verify() (LegendaryMoneyMonNft.sol:885-895). The signature check terminates in: Two facts combine into a total bypass: 1. ecrecover returns address(0) for a malformed signature (e.g. r = s = 0). The contract never rejects that zero return — recoverSigner hands it straight back to verify, which compares it to admin. 2. admin had been set to the zero address on-chain. The owner had earlier called changeadmin(address(0)) (:629-631), so admin == address(0) at the fork block (verified in the trace: NFT.admin() → 0x000…000). So the equality ecrecover(...) == admin reduces to address(0) == address(0) → always true. The attacker submitted cliamRewred(MON, fullBalance, 0, block.timestamp, "", forgedSig) with a 65-byte signature of (r = 0, s = 0, v = 27), verify() returned true, and the contract transferred its entire 24,306.53 MON balance to the attacker. The attacker then dumped that MON into the MON/USDT PancakeSwap V3 pool for 85,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-LegendaryMoneyMonNft_exp`: loss ~$85,519 — 24,306.53 MON drained from the NFT contract, swapped to 85,519.47 USDT; date BSC / 100,937,039 / May 28, 2026.
- Registry classes: `vuln/auth/signature-validation · vuln/logic/missing-check · vuln/access-control/missing-owner-check`.
