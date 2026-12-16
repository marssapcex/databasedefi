# 2025-04 — YB Token (BSC): on every taxed sell `swapTokenForFund` burns YB **out of its own pair's balance and calls `pair.sync()`** — an uncompensated reserve burn ratcheting YB/BUSD price up: 66 buy+sell micro-cycles inside one flash loan: 15,261.68 BUSD

**Incident summary:** **`YB`** (`0x04227350eDA8Cb8b1cFb84c727906Cb3CcBff547`, BSC, Solidity `^0.8.19`; 3,000-supply tax token) has `_tokenTransfer` (:717-798) charging buy/sell fees (`_totalBuyFees = _totalSellFees = 500` bps with `_buyDestroyFee = _sellDestroyFee = 100` bps, :324-332). The fee machinery's `swapTokenForFund` includes: `if (contractSellAmount > 0) { _standTransfer(_mainPair, address(0xdead), (contractSellAmount * _sellBurnRate) / 10000); ISwapPair(_mainPair).sync(); }` (YB.sol:891-898). `_standTransfer` debits the pair's YB balance and credits `0xdead` (:706-713), then `sync()` forces the pair to accept the reduced YB balance as its reserve — **no BUSD leaves the pair**: an uncompensated deletion of one side of the pool, inflating YB's marginal price in the seller's favor on a path any sell triggers (broken AMM `x·y=k` invariant).

Attack (BSC, block **48,415,276** (forked at −1), **April 2025**, tx `0xe1e7fa81c3761e2698aa83e084f7dd4a1ff907bcfc4a612d54d92175d4e8a28b`; attacker EOA `0x00000000b7da455fed1553c4639c4b29983d8538`, contract `0xbdcd584ec7b767a58ad6a4c732542b026dceaa35`; YB/BUSD pair `0x38231F8Eb79208192054BE60Cb5965e34668350A`; PancakeV3 flash `0x36696169C63e42cd08ce11f5deeBbCeBae652050`, 19,200 BUSD, 0.05% fee):
1. flash-loans 19,200 BUSD (total repay 19,209.60);
2. iterates **66 buy + 66 sell micro-cycles** inside the single flash loan: each cycle sends BUSD to the pair and buys YB out using a hand-computed amount that "exactly restores K" (`getAmount0ToReachK`), then sells YB back — the sell trips `swapTokenForFund`, burning YB from the pair and `sync()`ing, ratcheting the YB/BUSD price up, and the fund's accumulated YB is sold for BUSD (`Bot.swapbuy`);
3. net **+15,261.68 BUSD (~$15.3K)**.

**Loss: ~15,261.68 BUSD.** Bug class: **broken AMM `x·y=k` invariant via an uncompensated, fee-driven reserve burn + `sync()` on every sell**.

| Field | Value |
|---|---|
| Date | April 2025 (block **48,415,276**) |
| Chain / block | BSC |
| Vulnerable contract | `YB` `0x04227350eDA8Cb8b1cFb84c727906Cb3CcBff547` (`^0.8.19`) |
| Victim pool | YB/BUSD pair `0x38231F8Eb79208192054BE60Cb5965e34668350A` |
| Flash source | PancakeV3 `0x36696169…2050` (19,200 BUSD) |
| Attacker | EOA `0x00000000…8538` / contract `0xbdcd584e…aa35` |
| Attack tx | `0xe1e7fa81c3761e2698aa83e084f7dd4a1ff907bcfc4a612d54d92175d4e8a28b` |
| Loss | **+15,261.68 BUSD** |
| Bug class | Sell-triggered pair burn + sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-YBToken_exp/YBToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "YBToken_exp" (rewrite)

Flash 19,200 BUSD → 66 buy/sell cycles, each sell burns pair YB + `sync()` → +15,261.68 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-YBToken_exp` forks BSC at block **48,415,275**:

- PoC: repay 19,209.60; **+15,261.68 BUSD** (tx `0xe1e7fa81…a28b`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
