# 2025-03 — DCF Token (BSC): any transfer of DCF **to the pair** computes `deadAmount = (amount − 5% fee) / 2` and calls `burnPair()` — `_burn(pairAddress, _deadAmount)` + `pair.sync()` — an attacker-sized, un-compensated burn of the pool's DCF, and `super._transfer` runs **after** the burn: swap against the shrunken reserve: 442,028 BSC-USD

**Incident summary:** **`DCF`** (`0xA7e92345ddF541Aa5CF60feE2a0e721C50Ca1adb`, BSC, Solidity v0.8.27, optimizer disabled) is a "deflationary" ERC20 with tax + auto-liquidity (sibling `LiquidityHelper`, contracts_DCF.sol:12-73) + deflation bolted on `_transfer` (contracts_DCF.sol:124-165): a hook fires whenever someone transfers DCF **to the liquidity pair**; it computes `deadAmount = (amount − 5% fee) / deadCfg` with `deadCfg = 2` (**half** of the transferred amount), then `burnPair(deadAmount)` (181-186) does `_burn(pairAddress, _deadAmount); IUniswapV2Pair(pairAddress).sync();` — an **un-compensated removal of one side of the reserves**: DCF deleted from the pair, no BSC-USD leaves, `sync()` forces the pair to accept the reduced balance. The fatal twist: the burn size is **attacker-controlled** (half of whatever they transfer) and `super._transfer` (which moves the attacker's DCF into the pair) happens **after** the burn+sync — leaving the tracked reserve far below the real balance; the attacker then calls `pair.swap()` directly. A twin token **DCT** (`0x56f46bD073E9978Eb6984C0c3e5c661407c3A447`) implements the same logic, so both pools were drainable.

Attack (BSC, block **44,290,969**, **~Nov 24, 2024**, tx `0xb375932951c271606360b6bf4287d080c5601f4f59452b0484ea6c856defd6fd`; attacker EOA `0x00c58434F247DFdCA49b9EE82f3013BAC96F60FF`, contract `0x77ab960503659711498a4c0bc99a84e8d0a47589`; victim pools DCF/BSC-USD `0x8487f846d59F8FB4f1285C64086b47e2626C01B6` and DCT/BSC-USD `0x5aaC7375196e9eA76b1598ed4BE19B41fA5Ba651`):
1. borrows huge BSC-USD via PancakeSwap V3 `flash()` (9 pools) and recursive V2 `swap()` callbacks (6 pools) — ~110M BSC-USD working capital (attacker holds 110,915,975.00 before repayment);
2. transfers DCF to the pair → burns half of it from the pair's own reserve and `sync()`s, then `super._transfer` lands after the sync;
3. `pair.swap()` against the collapsed reserve;
4. net **+442,028.61 BSC-USD (~$442K)**.

**Loss: ~$442K.** Bug class: **broken AMM `x·y=k` invariant via an un-compensated, attacker-sized burn of pool reserves + `sync()`**.

| Field | Value |
|---|---|
| Date | ~Nov 24, 2024 (block **44,290,969**) |
| Chain / block | BSC |
| Vulnerable contract | `DCF` `0xA7e92345ddF541Aa5CF60feE2a0e721C50Ca1adb` (v0.8.27) |
| Victim pools | DCF/BSC-USD `0x8487f846…01B6` · DCT/BSC-USD `0x5aaC7375…a651` |
| Twin token | DCT `0x56f46bD073E9978Eb6984C0c3e5c661407c3A447` |
| Attacker | EOA `0x00c58434…60FF` / contract `0x77ab9605…7589` |
| Attack tx | `0xb375932951c271606360b6bf4287d080c5601f4f59452b0484ea6c856defd6fd` |
| Loss | **+442,028.61 BSC-USD (~$442K)** |
| Bug class | Transfer-to-pair burn + sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-DCFToken_exp/DCFToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "DCFToken_exp" (rewrite)

Flash ~110M BSC-USD → transfer DCF to pair → burn half + sync before `super._transfer` → `pair.swap()` drains reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-DCFToken_exp` forks BSC at block **44,290,969**:

- PoC: attacker 110,915,975.00 BSC-USD before repay; **+442,028.61** (tx `0xb3759329…d6fd`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
