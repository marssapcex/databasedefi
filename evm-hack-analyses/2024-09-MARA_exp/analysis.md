# 2024-09 — MARA / MaraToken (BSC): the keeper-gated mint `releaseTokenFromEventOfProject(amount, _to, _mode)` (`require(_onlyKeeper[msg.sender])`) is reachable through a **permissionless, payable** "buy" proxy `0xc6A8…` (selector `0x5fc985ea`) that takes attacker-controlled `(recipients[], modes[], amounts[])` and **mints arbitrary MARA to arbitrary addresses** — mint 5,280 MARA straight into the pair, `pair.swap(0, 19.8 WBNB)`: 8.8 WBNB

**Incident summary:** **`MaraToken`** (`0x47E72A0D0ce0080E74B06C367dbEfc68B9c2d0d3`, BSC, Solidity **v0.5.16**, optimizer 200; 18 decimals, nominal 300M supply) has a custom three-bucket balance model (`balanceOf(a) = _Aabcabcabc[a] + _Babcabcabc[a] + _Cabcabcabc[a]`, MaraToken.sol:447-450; `_mode` selects bucket 1/2/3) and a keeper-gated mint: **`releaseTokenFromEventOfProject(amount, _to, _mode)`** guarded only by `require(_onlyKeeper[msg.sender])` (704-712). The project's **"buy" proxy `0xc6A8C02dd5A3DD1616eC072BFC7c9d3DF9682A63`** (unverified, impl `0xA3f6Af29001874Ed06C1bF41427e33256B1D97D4`) **was registered as a keeper** — and it exposes a **permissionless, payable** function (selector `0x5fc985ea`) which, given attacker-controlled `(recipients[], modes[], amounts[])` arrays, forwards into `releaseTokenFromEventOfProject` and **mints arbitrary MARA to arbitrary addresses** with no on-chain payment matching the tokens' value.

Attack (BSC, block **42,538,916**, **September 2024**, tx `0x0fe3716431f8c2e43217c3ca6d25eed87e14d0fbfa9c9ee8ce4cef2e5ec4583c`; attacker EOA `0x3026c464d3bd6ef0ced0d49e80f171b58176ce32`, contract `0x1c4684b838cf4344c152ba18650d1524af4f0f12`; flash source DODO DVM `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476`):
1. flash-loans **11 WBNB** (working capital for the payable plumbing; repaid in full);
2. **mints MARA straight into the MARA/WBNB pair** (`0x6E82575Ffa729471b9B412d689EC692225b1fFcB`): two calls mint 2,640 MARA each (5,280 MARA total) to the pair, one call mints 26,400 MARA to the attacker — all free;
3. calls `pair.swap(0, 19.8 WBNB, attacker, "")` — the donated MARA covers the input leg so the k-check passes and the pair pays out **19.8 WBNB**;
4. repays 11 WBNB; **net +8.8 WBNB (~$4.8K @ ~$550/BNB)**.

**Loss: ~8.8 WBNB (~$4.8K).** Bug class: **broken access control → unauthorized mint → AMM reserve inflation/drain**.

| Field | Value |
|---|---|
| Date | September 2024 (block **42,538,916**) |
| Chain / block | BSC |
| Vulnerable token | `MaraToken` `0x47E72A0D0ce0080E74B06C367dbEfc68B9c2d0d3` (v0.5.16) |
| Vulnerable proxy | `0xc6A8C02dd5A3DD1616eC072BFC7c9d3DF9682A63` → impl `0xA3f6Af29…97D4` |
| Victim pool | MARA/WBNB pair `0x6E82575Ffa729471b9B412d689EC692225b1fFcB` |
| Flash source | DODO DVM `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` |
| Attacker | EOA `0x3026c464…ce32` / contract `0x1c4684b8…0f12` |
| Attack tx | `0x0fe3716431f8c2e43217c3ca6d25eed87e14d0fbfa9c9ee8ce4cef2e5ec4583c` |
| Loss | **+8.8 WBNB (~$4.8K)** |
| Bug class | Public keeper proxy mints arbitrary |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MARA_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MARA_exp" (rewrite)

Public `0x5fc985ea` on keeper proxy → mint MARA into pair → `pair.swap(0, 19.8 WBNB)` → repay 11.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-MARA_exp` forks BSC at block **42,538,916**:

- PoC: 5,280 MARA minted to pair + 26,400 to attacker; **+8.8 WBNB** net (tx `0x0fe37164…583c`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/centralization`.
