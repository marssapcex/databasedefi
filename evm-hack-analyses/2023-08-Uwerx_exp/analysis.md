# 2023-08 — Uwerx (WERX): `uniswapPoolAddress` was never set and stayed at `0x…01` — any transfer **to `0x01`** is taxed and 1% `_burn`ed from the sender; `pair.skim(0x01)` makes the pair burn its own WERX (after a donation inflates the excess) and `sync()` collapses reserve0 to 100 wei: 174.79 WETH

**Incident summary:** **`Uwerx`** (`0x4306B12F8e824cE1fa9604BbD88f2AD4f0FE3c54`, Solidity v0.8.17, opt off) is OpenZeppelin ERC20 + `ERC20Burnable`/`Ownable` (750,000,000 WERX) with one bolted-on block in `_transfer` (lines 489-500): when the recipient equals `uniswapPoolAddress`, the transfer is taxed 97%/2%/1%, and the 1% is `_burn(from, …)`. But **`uniswapPoolAddress` was never set** — it stayed at its constructor default `0x0000000000000000000000000000000000000001` (lines 269-270) — so the tax+burn branch triggers for **any transfer to `0x01`**. The Uniswap-V2 pair's permissionless `skim(to)` (UniswapV2Pair.sol:485-490) does a raw transfer of the pair's excess balance to any `to`: choose `to = 0x01`, and `WERX.transfer(0x01, excess)` hits the taxed branch and `_burn`s 1% **out of the pair's own balance**. After the attacker inflates the excess via a donation, that 1% burn ≈ ~100% of what remains, and `sync()` snaps `reserve0` (WERX) down to **100 wei** while the WETH side is untouched.

Attack (Ethereum mainnet, fork block **17,826,202**, **2 August 2023**, tx `0x3b19e152943f31fe0830b67315ddc89be9a066dc89174256e17bc8c2d35b5af8`; attacker EOA `0x6057a831d43c395198a10cf2d7d6d6a063b1fce4`, contract `0xda2ccfc4557ba55eada3cbebd0aeffcf97fc14ca`; WERX/WETH pair `0xa41529982BcCCDfA1105C6f08024DF787CA758C4`):
1. buys WERX, donates to inflate the pair's balance (excess);
2. `skim(0x01)` → pair-side taxed transfer → **1% burn = 44,298.18 WERX** (of the pair's balance);
3. `sync()` → reserve0 collapses to **100 wei**; WETH intact;
4. sells back the WERX bought earlier → ending balance **20,174.79 WETH**, net **+174.79 WETH** (the pool's whole honest liquidity, ~$320K).

**Loss: ~$320K (174.79 WETH).** Bug class: **fee-on-transfer/deflationary-token logic error → AMM invariant break via `_burn(pool)` + `skim`/`sync`**.

| Field | Value |
|---|---|
| Date | August 2, 2023 (fork block **17,826,202**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Uwerx` `0x4306B12F8e824cE1fa9604BbD88f2AD4f0FE3c54` (v0.8.17, opt off) |
| Victim pool | WERX/WETH Uni V2 pair `0xa41529982BcCCDfA1105C6f08024DF787CA758C4` |
| Attacker | EOA `0x6057a831…fce4` / contract `0xda2ccfc4…14ca` |
| Attack tx | `0x3b19e152943f31fe0830b67315ddc89be9a066dc89174256e17bc8c2d35b5af8` |
| Loss | **+174.79 WETH (~$320K)** |
| Bug class | Unset `uniswapPoolAddress` + skim burn |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Uwerx_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Uwerx_exp" (rewrite)

`skim(0x01)` → pair burns 1% of its own WERX → `sync()` reserve0 = 100 wei → sell → **+174.79 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-Uwerx_exp` forks Ethereum at block **17,826,202**:

- PoC: 1% burn 44,298.18 WERX; ending balance 20,174.79 WETH (tx `0x3b19e152…5af8`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/state-update`.
