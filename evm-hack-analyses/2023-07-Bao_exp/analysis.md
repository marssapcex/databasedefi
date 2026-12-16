# 2023-07 — Bao Finance: `bdbSTBL` is a near-empty Compound-v2 market — mint 1 wei of `bSTBL` for 5 cTokens, redeem 3 (totalSupply = 2, cash ≈ 1 wei), then **donate 34,819,000e18 bSTBL** directly to the cToken: `exchangeRate = cash/totalSupply` explodes and the dust collateral over-borrows `bdbaoETH`: +23.52 WETH (~$46K)

**Incident summary:** **Bao Finance** is a Compound-v2/CErc20 fork. Each market's share price is `exchangeRate = (cash + totalBorrows − totalReserves) / totalSupply` where `cash = underlying.balanceOf(cToken)` (`exchangeRateStoredInternal`, lines 1307-1337) — because `cash` is just the raw ERC-20 balance, **anyone can inflate the rate of a near-empty market by transferring underlying directly to the cToken**. Compound's mint/redeem use **truncating integer division** (`mintFresh` line 1503, `redeemFresh` line 1612) and there is no minimum-liquidity/dead-shares protection. Vulnerable market: **`bdbSTBL`** (`0xb0f8Fe96b4880adBdEDE0dDF446bd1e7EF122C4e`, proxy → impl `0xdb340…ee84`, Solidity v0.5.16, optimizer 1) with underlying `bSTBL` `0x5ee08f40b637417bcC9d2C51B62F4820ec9cF5D8`; the drained market was `bdbaoETH` `0xe853E5c1eDF8C51E81bAe81D742dd861dF596DE7` (same implementation).

Attack (Ethereum mainnet, fork at block **17,620,870**, July 2023, tx `0xdd7dd68cd879d07cfc2cb74606baa2a5bf18df0e3bda9f6b43f904f4f7bbdfc1`; attacker EOA `0x00693a01221a5e93fb872637e3a9391ef5f48300`, contract `0x3f99d5cd830203a3027eb0ed6548db7f81c3408f`; Aave flash loan):
1. **builds the underlying**: flash-borrows 17.55M USDC + 17.51M DAI, deposits into Aave for aUSDC/aDAI, `joinPool`s the Bao `bSTBL` synth for **34,819,000e18 bSTBL**;
2. **seeds the empty market with dust**: `bdbSTBL.mint(1, true)` deposits 1 wei of bSTBL → **5 cTokens** (genesis rate 0.2); `bdbSTBL.redeem(3)` leaves `totalSupply = 2` cTokens and ~1 wei cash;
3. **donates the entire 34,819,000e18 bSTBL** directly to the `bdbSTBL` contract — the exchange rate inflates;

**Loss: ~$46,000 (attacker nets 23.52 WETH).** Bug class: **Compound-fork CToken exchange-rate (rounding/donation) manipulation — empty-market share inflation**.

| Field | Value |
|---|---|
| Date | July 2023 (fork at block **17,620,870**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `bdbSTBL` `0xb0f8Fe96b4880adBdEDE0dDF446bd1e7EF122C4e` (impl `0xdb340…ee84`, v0.5.16) |
| Victim market (drained) | `bdbaoETH` `0xe853E5c1eDF8C51E81bAe81D742dd861dF596DE7` |
| Underlying | `bSTBL` `0x5ee08f40b637417bcC9d2C51B62F4820ec9cF5D8` |
| Attacker | EOA `0x00693a01…8300` / contract `0x3f99d5cd…408f` |
| Attack tx | `0xdd7dd68cd879d07cfc2cb74606baa2a5bf18df0e3bda9f6b43f904f4f7bbdfc1` |
| Loss | **+23.52 WETH (~$46K)** |
| Bug class | Empty-market exchange-rate inflation via donation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bao_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bao_exp" (rewrite)

Empty `bdbSTBL`: mint 1 wei → 5 cTokens, redeem 3 → supply 2 wei; donate 34.819M bSTBL → rate explodes → over-borrow `bdbaoETH` → **+23.52 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Bao_exp` forks Ethereum at block **17,620,870**:

- PoC: Aave 17.55M USDC + 17.51M DAI → 34,819,000 bSTBL → donation → **+23.52 WETH** (tx `0xdd7dd68c…dfc1`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/arithmetic/rounding`.
