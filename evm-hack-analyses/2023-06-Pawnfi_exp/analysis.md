# 2023-06 — Pawnfi `ApeStaking`: `setCollectRate()` has no access control (set 100%) and `depositAndBorrowApeAndStake` stakes APE **out of the P-BAYC vault's own balance** — each deposit→withdraw cycle moves up to `capPerPosition` (10,094 APE) from the vault to the caller for free: ~$820K (APE reserve + ~102.3 ETH)

**Incident summary:** Pawnfi wraps NFTs into fungible P-Tokens (P-BAYC) and runs a Compound-style lending market. **`ApeStaking`** (impl `0x85018CF6F53c8bbD03c3137E71F4FCa226cDa92C`, called via proxy `ApeStaking1` `0x0B89032E2722b103386aDCcaE18B2F5D4986aFa0`, source `^0.8.10`) lets a P-BAYC holder stake the underlying BAYC in Yuga's `ApeCoinStaking`. Two flaws combine: (1) **`setCollectRate()` is access-control-free** (lines 752-756) — anyone can set their own `collectRate` to `1e18` (100%), meaning **100% of withdrawn ApeCoin is handed directly to the caller** in `_repayAndClaim`; (2) the staked principal is paid out of the **P-BAYC vault** `0x5f0A4A59…D76e` — `ApeCoinStaking.depositBAYC` pulls APE from P-BAYC's own balance, the caller never funds it — yet on `withdrawApeCoin` the caller receives the full amount.

Attack (Ethereum mainnet, block **17,496,619**, 16–17 June 2023, tx `0x8d3036371ccf27579d3cb3d4b4b71e99334cae8d7e8088247517ec640c7a59a5`; attacker EOA `0x8f7370d5d461559f24b83ba675b4c7e2fdb514cc`, contract `0xb618d91fe014bfcb9c8d440468b6c78e9ada9da1`; reference: SolidityScan):
1. bootstraps a BAYC NFT: flash-borrows **200,000 APE**, mints synthetic `isAPE` collateral, borrows **1,005 P-BAYC** from the lending market, and calls `randomTrade(1)` to redeem a real BAYC (#9829);
2. **loops `depositAndBorrowApeAndStake(amount) → withdrawApeCoin(amount)`** with `amount = capPerPosition` — the max ApeCoin one BAYC position may hold, **10,094 APE** — moving APE from the P-BAYC vault to the attacker for free until P-BAYC's APE balance is empty;
3. reuses the same synthetic collateral to borrow **~102.3 ETH** from `CEther` `0x37B614714e96227D81fFffBdbDc4489e46eAce8C`.

**Loss: ~$820K — P-BAYC's ApeCoin reserve plus ~102.3 ETH.** Bug class: **broken staking-reward accounting — unrestricted `collectRate` setter + principal funded from the shared vault but credited 1:1 to the caller**.

| Field | Value |
|---|---|
| Date | June 16–17, 2023 (fork block **17,496,619**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ApeStaking` impl `0x85018CF6F53c8bbD03c3137E71F4FCa226cDa92C` via proxy `ApeStaking1` `0x0B89032E2722b103386aDCcaE18B2F5D4986aFa0` |
| Victim pools | APE in P-BAYC `0x5f0A4A59…D76e`; ETH in CEther `0x37B61471…Ace8C` |
| Attacker | EOA `0x8f7370d5…14cc` / contract `0xb618d91f…9da1` |
| Attack tx | `0x8d3036371ccf27579d3cb3d4b4b71e99334cae8d7e8088247517ec640c7a59a5` |
| Loss | **~$820K (APE + ~102.3 ETH)** |
| Bug class | Unrestricted `collectRate` + vault-funded staking loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Pawnfi_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (SolidityScan analysis)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Pawnfi_exp" (rewrite)

`setCollectRate(1e18)` for self; `depositAndBorrowApeAndStake` pulls APE from P-BAYC's balance; `withdrawApeCoin` pays the caller. Loop 10,094 APE per cycle → drains APE reserve; synthetic `isAPE` collateral → ~102.3 ETH from CEther.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-Pawnfi_exp` forks Ethereum at block **17,496,619**:

- PoC: flash 200,000 APE → synthetic collateral → borrow 1,005 P-BAYC → `randomTrade(1)` → BAYC #9829 → loop 10,094 APE → **~$820K** (tx `0x8d303637…59a5`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/missing-validation`.
