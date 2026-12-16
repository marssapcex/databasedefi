# 2025-03 — BBX Token (BSC): the "daily deflation" burn in `_transfer` destroys `burnRate` (3%) of the **pair's BBX balance** and `sync()`s — but **`lastBurnTime` is never updated** after a burn (set once in the constructor), so once a day has passed *every transfer* burns another 3%: fire 500 zero-value self-transfers, reserve 9,931 → 0.00234 BBX, sell 18.48 BBX: 11,673.92 BUSD

**Incident summary:** **`BBXToken`** (`0x67Ca347e7B9387af4E81c36cCA4eAF080dcB33E9`, BSC, Solidity v0.8.26, optimizer disabled) is an OZ v5 ERC20 with a `_transfer` override (BBXToken.sol:1074-1111): a **daily auto-burn** (if `lastBurnGapTime` = 1 day has passed since `lastBurnTime`, burn `burnRate / 10000` of the **liquidity pool's** BBX balance to `0xdead` and `sync()` the pair), a 30% buy/sell tax (`buyorsellTax = 3000`), and fee exclusions. **The fatal flaw: the timer that gates the burn (`lastBurnTime`) is never updated after a burn** — it is set exactly once in the constructor (1062) and only read again (1075). Once `lastBurnGapTime` has elapsed, `block.timestamp >= lastBurnTime + lastBurnGapTime` is **permanently true**, so *every single transfer* burns another 3% of the pool's BBX and `sync()`s — an un-compensated, unbounded pool-reserve burn.

Attack (BSC, block **47,626,726**, **~March 2025**, tx `0x0dd486368444598610239b934dd9e8c6474a06d11380d1cfec4d91568b5ac581`; attacker EOA `0x8aea7516b3b6aabf474f8872c5e71c1a7907e69e`, contract `0x0489E8433e4E74fB1ba938dF712c954DDEA93898`; BSC-USD/BBX pair `0x6051428B580f561B627247119EEd4D0483B8D28e`):
1. buys a small amount of BBX (18.48 BBX) with 0.05 BNB;
2. fires **500 zero-value self-transfers** `BBX.transfer(self, 0)`: each trips the stuck burn, destroying 3% of the pool's BBX and `sync()`ing — reserve ~9,931 BBX → ~**0.00234 BBX** while the BUSD reserve stays fixed at 11,676;
3. sells its 18.48 BBX into the degenerate pool for **11,673.92 BUSD** (pool BUSD 11,676 → 2,119; reported total ≈11,902 incl. fees);
4. total cost: 0.05 BNB.

**Loss: ~11,673.92 BUSD.** Bug class: **broken AMM invariant via an un-compensated, unbounded pool-reserve burn (stuck timer)**.

| Field | Value |
|---|---|
| Date | ~March 2025 (block **47,626,726**) |
| Chain / block | BSC |
| Vulnerable contract | `BBXToken` `0x67Ca347e7B9387af4E81c36cCA4eAF080dcB33E9` (v0.8.26) |
| Victim pool | BSC-USD/BBX pair `0x6051428B580f561B627247119EEd4D0483B8D28e` |
| Attacker | EOA `0x8aea7516…e69e` / contract `0x0489E843…3898` |
| Attack tx | `0x0dd486368444598610239b934dd9e8c6474a06d11380d1cfec4d91568b5ac581` |
| Loss | **≈11,673.92 BUSD** |
| Bug class | Stuck `lastBurnTime` — repeated 3% burn of pool |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-BBXToken_exp/BBXToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BBXToken_exp" (rewrite)

500 zero-value self-transfers, each burning 3% of pool BBX + sync → pool 0.00234 BBX → sell 18.48 BBX for 11,673.92 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-BBXToken_exp` forks BSC at block **47,626,726**:

- PoC: `Profit in BUSD: 11673.922366781435539375` (tx `0x0dd48636…c581`).
- Registry notes: classes `vuln/logic/state-update · vuln/oracle/price-manipulation`.
