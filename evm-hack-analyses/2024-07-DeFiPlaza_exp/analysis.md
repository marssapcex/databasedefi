# 2024-07 — DeFiPlaza (ETH): the pairwise `x·y=k` swap is priced straight off `balanceOf(this)` — `outputAmount = netInput · outputBalance / ((inputBalance << 64) + netInput)`: push `inputBalance` to **zero** and the formula returns **the whole output reserve for 1 wei** — inflate LP 17.8× with `addMultiple`, single-sided-exit ~100% of ETH, then walk the 15-token basket out with 1-wei swaps: ~$200K

**Incident summary:** **DeFiPlaza** (`0xE68c1d72340aEeFe5Be76eDa63AE2f4bc7514110`, Ethereum mainnet, Solidity v0.8.6, optimizer 100,000) is a single-contract **16-token** DEX (ETH + 15 ERC20s) where every trade follows a *pairwise* `x·y=k` curve priced directly off `IERC20(token).balanceOf(address(this))`. The swap math is `outputAmount = netInput * outputBalance / ((inputBalance << 64) + netInput)` — if `inputBalance == 0`, the denominator collapses to `netInput` and the swap returns `outputAmount = outputBalance`, i.e. **the whole reserve of the output token for an infinitesimal input**. Primitives: `swap` (102-153), `addLiquidity`/`addMultiple` (174-290), `removeLiquidity` (302-337, single-sided withdrawal `initialBalance · (1 − (1−R)^16)`), `removeMultiple` (343-379).

Attack (Ethereum mainnet, block **20,240,538**, **July 5, 2024**, tx `0xa245deda8553c6e4c575baff9b50ef35abf4c8f990f8f36897696f896f240e3a`; executed by frontrunner EOA `0xfde0d1575ed8e06fbf36256bcdfa1f359281455a` via contract `0x6980a47b…`, originally from EOA `0x14b362d2e38250604f21a334d71c13e2ed478467` via contract `0xa4e8969b…`):
1. **flash-loads** a huge multi-token basket (Balancer + Aave) and swaps it in to pre-balance the deposit ratio;
2. **`addMultiple`** ~18× of *every* reserve, minting **230,755 LP** on top of the pre-existing **12,965 LP** (17.8× inflation);
3. **`removeLiquidity(allLP, ETH)`** — with `R ≈ 0.947`, `(1−R)^16 ≈ 0`, so it pulls **~100% of the pool's ETH (~34.2 ETH)**;
4. **walks the basket out with 1-wei swaps** — `swap(ETH→Spell, 1 wei)` returns the *entire* Spell reserve, then `swap(Spell→YFI, 1 wei)` the entire YFI reserve, and so on through all 15 tokens at `inputBalance = 0`;
5. net: the ETH from step 3 plus the full 15-token basket, minus recovered flash principal — **~$200K**, the entire honest liquidity of the pool.

**Loss: ~$200K.** Bug class: **broken AMM invariant — constant-product swap divides by a manipulable, zero-able input reserve**.

| Field | Value |
|---|---|
| Date | July 5, 2024 (block **20,240,538**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `DeFiPlaza` `0xE68c1d72340aEeFe5Be76eDa63AE2f4bc7514110` (v0.8.6) |
| Victim | DeFiPlaza 16-token pool (contract holds all reserves) |
| Executor | EOA `0xfde0d157…455a` / contract `0x6980a47b…` (orig. `0x14b362d2…8467` / `0xa4e8969b…`) |
| Attack tx | `0xa245deda8553c6e4c575baff9b50ef35abf4c8f990f8f36897696f896f240e3a` |
| Loss | **~$200K (ETH + 14 ERC20s)** |
| Bug class | Zeroable input reserve breaks `x·y=k` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DeFiPlaza_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DeFiPlaza_exp" (rewrite)

Inflate LP 17.8× → single-sided ETH exit → 1-wei swaps at `inputBalance=0` drain all 15 tokens.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-DeFiPlaza_exp` forks Ethereum at block **20,240,538**:

- PoC: 230,755 LP minted vs 12,965 pre-existing; ~34.2 ETH + whole 15-token basket (tx `0xa245deda…0e3a`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/arithmetic/division-before-multiply`.
