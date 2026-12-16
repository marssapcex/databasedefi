# 2024-09 — AIRBTC (BSC): an unverified helper exposes a **permissionless `done(string,uint256,address)`** that simply does `AIRBTC.transfer(recipient, balanceOf(this))` — call it naming yourself, sweep ~1.01e9 AIRBTC sitting in it, dump into the AIRBTC/BSC-USD pair: 6,818.14 BSC-USD

**Incident summary:** The vulnerable contract `0x12050E4355a392162698C6cF30eB8c9e0777300d` (BSC, **unverified**, AIRBTC-ecosystem helper, `owner() = 0xff3F3A…`) held **1,009,907,600,196,326,551,673,167,843 wei** (≈1.01e9) of **AIRBTC** (`0x4E93bFCD6378e564C454bF99E130AE10a1C7b2dd`, a verified fee-on-transfer/auto-LP/reflection "Panda" template token, v0.8.18, 18 decimals). It exposes **`done(string,uint256,address)`** (selector `0x008ea502`) which, when invoked, simply does `AIRBTC.transfer(recipient, AIRBTC.balanceOf(address(this)))` — it **sweeps its entire AIRBTC balance** to an arbitrary recipient, with **no access control**. Anyone can call it and name themselves.

Attack (BSC, block **42,157,592** (forked at −1), **2024-09-11**, tx `0x00e4bbc86369d67e21b1910c4f9178c8257ce96192039a7839bd4d3593e1cd27`; attacker EOA `0xCC116696F9852C238A5c8D3d96418ddBa02357fc`, outer contract `0x62F57A14C2e8F3aC9DB05B81c8170d60F91F1B7A`, worker `0x86e9F4CA67E72312F5ed668d2FbEbC5Dc65e9E52`):
1. reads `0x12050…`'s AIRBTC balance (1.0099e27);
2. calls `done("AIR", 1.0099e27, worker)` — sweeping all of it into the worker for free;
3. dumps the AIRBTC into the **AIRBTC/BSC-USD PancakePair** (`0xC7db6f26c3B42F1d27865a41917C182614E63A66`) via `swapExactTokensForTokensSupportingFeeOnTransferTokens`, receiving **6,818.14 BSC-USD** to the EOA (most of the dump burned by the token's sell-tax/burn machinery);
4. net **+6,818.136797 BSC-USD (~$6.8K)**, starting from 0.

**Loss: ~$6.8K.** Bug class: **missing access control — permissionless token-sweep (`done(string,uint256,address)`)**.

| Field | Value |
|---|---|
| Date | 2024-09-11 (block **42,157,592**) |
| Chain / block | BSC |
| Vulnerable contract | unverified helper `0x12050E4355a392162698C6cF30eB8c9e0777300d` |
| Asset swept | AIRBTC `0x4E93bFCD6378e564C454bF99E130AE10a1C7b2dd` |
| Victim pool | AIRBTC/BSC-USD pair `0xC7db6f26c3B42F1d27865a41917C182614E63A66` |
| Attacker | EOA `0xCC116696…57fc` / contracts `0x62F57A14…1B7A`, `0x86e9F4CA…9E52` |
| Attack tx | `0x00e4bbc86369d67e21b1910c4f9178c8257ce96192039a7839bd4d3593e1cd27` |
| Loss | **6,818.14 BSC-USD** |
| Bug class | Permissionless sweep `done()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AIRBTC_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AIRBTC_exp" (rewrite)

`done("AIR", balance, worker)` sweeps 1.01e9 AIRBTC → dump into pair → 6,818 BSC-USD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-AIRBTC_exp` forks BSC at block **42,157,591**:

- PoC: swept **1,009,907,600,196,326,551,673,167,843** wei AIRBTC; net **+6,818.136797 BSC-USD** (tx `0x00e4bbc8…cd27`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
