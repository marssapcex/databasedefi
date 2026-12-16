# 2024-02 — Babyloogn: its airdrop claim (`0xfbe81135`) pays **285 Babyloogn per call** to anyone who has approved the airdrop as ERC-1155 operator and passes any NFT id — the claimed NFT is a zero-value/self transfer, so nothing is really consumed and there is no per-user limit: loop it, dump into Babyloogn/WBNB: +2.24 WBNB

**Incident summary:** The Babyloogn project's airdrop contract (`0x971d08bbA900230298ADD23e61E04B04226b5073`) exposes a claim function (selector **`0xfbe81135`**) that hands out **285 Babyloogn (BBL)** (`0x7fe5fAF242015Cf769Ae7feA565B96351Dd957A2`, Solidity ^0.8.4) per call to any caller who (a) has approved the Airdrop as an ERC-1155 operator and (b) passes any NFT `id` — then performs a transfer that is effectively a **zero-value/self transfer**, with no real consumption of a stake, no per-user limit and no tracking of claims. The "stake" is worthless, so the payout is free and repeatable.

Attack (BSC, block **36,159,516**, **Feb 15, 2024** (timestamp 1708007653), tx `0xd081d6bb96326be5305a6c00dd51d1799971794941576554341738abc1ceb202`; attacker EOA `0x835b45D38cBdCCF99e609436Ff38E31AC05Bc502`, contract `0x3559EE265Fc9C5C9a333b07E0199480b4A84f369`; Babyloogn/WBNB pair `0xB726ebB38ED94239f5dd4f74A9Da30ab803e4568`):
1. approves the airdrop as operator and calls `0xfbe81135` repeatedly with an arbitrary id, receiving 285 BBL each time;
2. swaps the accumulated BBL into the Babyloogn/WBNB pool;
3. net **+2.2408 WBNB (~$700)**.

**Loss: ~2.24 WBNB (~$700).** Bug class: **business-logic/access-control — claim pays out tokens for a worthless (zero-amount) NFT transfer, with no per-user limit or real consumption**.

| Field | Value |
|---|---|
| Date | Feb 15, 2024 (block **36,159,516**) |
| Chain / block | BSC |
| Vulnerable contract | Babyloogn Airdrop `0x971d08bbA900230298ADD23e61E04B04226b5073` — `0xfbe81135` |
| Looted token | BBL `0x7fe5fAF242015Cf769Ae7feA565B96351Dd957A2` |
| Victim pool | Babyloogn/WBNB pair `0xB726ebB38ED94239f5dd4f74A9Da30ab803e4568` |
| Attacker | EOA `0x835b45D3…c502` / contract `0x3559EE26…f369` |
| Attack tx | `0xd081d6bb96326be5305a6c00dd51d1799971794941576554341738abc1ceb202` |
| Loss | **+2.2408 WBNB** |
| Bug class | Repeatable airdrop claim |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Babyloogn_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Babyloogn_exp" (rewrite)

Loop `0xfbe81135` for 285 BBL each → dump into pair → **+2.2408 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-Babyloogn_exp` forks BSC at block **36,159,516**:

- PoC: WBNB received **+2.2408** (tx `0xd081d6bb…b202`).
- Registry notes: classes `vuln/logic/missing-check · vuln/access-control/missing-auth`.
