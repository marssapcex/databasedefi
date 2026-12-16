# 2023-12 — BCT token: every pair trade pays up to 5 referral levels **40% of the trade in BCT from a shared promotion wallet**, while the protocol's own trading fee is only **15%** — and the referral graph is fully attacker-controlled: build a 5-contract self-referral chain via magic amounts, round-trip the pools until the 2.76M-BCT reward pool is drained: +10.15 WBNB

**Incident summary:** **`BCT`** (`0x70ca72BB4A1386439a2a51476f2335A31005EBe8`, Solidity v0.8.17, opt 200) is a "DeFi tokenomics" ERC20 with a multi-level-marketing referral system: on every buy or sell routed through its liquidity pair the token pays referral bonuses to up to **5 levels of inviters** — 15% + 10% + 5% + 5% + 5% = **40% of the trade amount** in BCT, out of a dedicated promotion wallet `payTokenAddress` (`0x8eBeb2bf3C6CA7d5C6b345515e368E94Eda0aB26`, holding **2,758,627 BCT**, Token.sol:1485-1505). The payout (40%) exceeds the trading fee the protocol collects (15%: 1% to payTokenAddress + 14% to the contract, `takeAllFee` 1567-1600), and the referral graph (`inviter[]`/`beinvited[]`, bound on transfer via magic amounts `1e15` and `5e14`, lines 1473-1483) is fully attacker-controlled — so an actor who is both trader and inviter profits ~25% in fresh BCT on every round-trip, minted out of the shared pool.

Attack (BSC, block **34,204,710**, **Sat 9 Dec 2023**, tx `0xdae0b85e01670e6b6b317657a72fb560fc388664cf8bfdd9e1b0ae88e0679103`, prep tx `0xd4c19d575ea5b3a415cc288ce09942299ca3a3b49ef9718cda17e4033dd4c250`; attacker EOA `0x9c66b0c68c144ffe33e7084fe8ce36ebc44ad21e`, contract `0xe9616ff20ad519bce0e3d61353a37232f0c27a50`; pairs: BCT/BUSD `0x5A25B857…9A82`, BCT/WBNB `0x88b3EB62…375a`, flash source KIMO/WBNB `0x1B96B923…774f`):
1. **builds a self-referral chain** (prep tx): deploys 5 `Tool` contracts and uses `bindInviter` to wire `attacker → Tool0 → Tool1 → Tool2 → Tool3 → Tool4`;
2. **flash-borrows 20 WBNB** from the KIMO/WBNB pair;
3. **trades BCT repeatedly**: each trade pays 40% of the amount in BCT from the reward wallet to the 5 Tools; because each Tool holds ≥ 30 BCT (re-qualifying) and payout > cost, balances **compound** every round (sold: 1.9e20 → 4.1e20 → 8.8e20 → …);
4. cashes out via BCT/BUSD → BUSD → BCT/WBNB, repays 20.05 WBNB → **+10.154835184214484706 WBNB (~10.15 BNB)**.

**Loss: ~10.15 BNB (reward pool drained).** Bug class: **tokenomics design flaw — unprotected, over-generous referral reward paid from a shared pool, drainable by a self-referral cycle**.

| Field | Value |
|---|---|
| Date | Dec 9, 2023 (block **34,204,710**) |
| Chain / block | BSC |
| Vulnerable contract | `BCT` `0x70ca72BB4A1386439a2a51476f2335A31005EBe8` (v0.8.17, opt 200) |
| Drained reward wallet | `payTokenAddress` `0x8eBeb2bf…0aB26` (2,758,627 BCT) |
| Pools | BCT/BUSD `0x5A25B857…9A82`; BCT/WBNB `0x88b3EB62…375a`; KIMO/WBNB `0x1B96B923…774f` |
| Attacker | EOA `0x9c66b0c6…d21e` / contract `0xe9616ff2…7a50` |
| Attack tx | `0xdae0b85e01670e6b6b317657a72fb560fc388664cf8bfdd9e1b0ae88e0679103` |
| Loss | **+10.154835 WBNB** |
| Bug class | Self-referral MLM reward drain |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BCT_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BCT_exp" (rewrite)

5-Tool referral chain → 20 WBNB flash → 40% referral payouts compound → cash out → **+10.1548 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-BCT_exp` forks BSC at block **34,204,710**:

- PoC: reward wallet 2,758,627 BCT; trades grow 1.9e20 → 4.1e20 → 8.8e20; net **+10.154835184214484706 WBNB** (tx `0xdae0b85e…9103`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/reward-calculation`.
