# 2025-08 — ABCCApp (BSC): `addFixedDay()` has no access modifier — call it to warp the vesting clock, release DDDD rewards instantly, and drain the reward reserve: +10,062.26 BUSD

**Incident summary:** `ABCCApp` (`0x1bC016C00F8d603c41A582d5Da745905B9D034e5`, BSC, Solidity v0.8.24, optimizer 200) is a vesting/reward contract holding DDDD (built from earlier user deposits), monetized through the DDDD/BNB and BNB/USDT PancakeSwap V3 pools. **The bug: the public `addFixedDay()` — which advances the vesting-day counter — has no access modifier** (missing modifier / incorrect state transition). Anyone can call it repeatedly to fast-forward the vesting timeline, making locked DDDD rewards immediately claimable; the attacker then claims the DDDD reserve and sells it.

Attack (BSC, block **58,615,054** (fork block), **2025-08-23**, tx `0xee4eae6f70a6894c09fda645fb24ab841e9847a788b1b2e8cb9cc50c1866fb12`; attacker EOA `0x53feee33527819bb793b72bd67dbf0f8466f7d2c`, contract `0x90e076ef0fed49a0b63938987f2cad6b4cd97a24`; Moolah ERC1967Proxy flash `0x8F73b65B4caAf64FBA2aF91cC5D4a2A1318E5D8C` via `onMoolahFlashLoan`):
1. calls `addFixedDay()` repeatedly to warp the vesting schedule;
2. claims the now-unlocked DDDD rewards from the contract's reserve;
3. swaps DDDD → BNB → USDT on PancakeSwap V3;
4. net **+10,062.26 BUSD (~10,062 BUSD per cycle)**.

**Loss: ~10,062 BUSD.** Bug class: **broken access control on time-sensitive state → reward vesting bypass / reserve drain**.

| Field | Value |
|---|---|
| Date | 2025-08-23 (block **58,615,054**) |
| Chain / block | BSC |
| Vulnerable contract | `ABCCApp` `0x1bC016C00F8d603c41A582d5Da745905B9D034e5` (v0.8.24) |
| Flash source | Moolah proxy `0x8F73b65B4caAf64FBA2aF91cC5D4a2A1318E5D8C` |
| Attacker | EOA `0x53feee33…7d2c` / contract `0x90e076ef…7a24` |
| Attack tx | `0xee4eae6f70a6894c09fda645fb24ab841e9847a788b1b2e8cb9cc50c1866fb12` |
| Loss | **+10,062.26 BUSD** |
| Bug class | Public `addFixedDay()` time warp |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-ABCCApp_exp/ABCCApp_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ABCCApp_exp" (rewrite)

Call `addFixedDay()` to advance vesting → claim DDDD reserve → sell to BNB/USDT → +10,062 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-ABCCApp_exp` forks BSC at block **58,615,054**:

- PoC: **+10,062.26 BUSD** net (tx `0xee4eae6f…fb12`).
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/logic/incorrect-state-transition`.
