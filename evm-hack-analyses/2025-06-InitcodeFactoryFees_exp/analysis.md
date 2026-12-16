# 2025-06 — InitcodeFactory `collectFees` (ETH): it derives authorization from **`token0.creator()`** (attacker-minted) and treats an untrusted **`token1` as WETH** — deploy two fake ERC-20s, create a V3 position, and `collectFees()` pays out the Factory's real ETH/WETH fees: 0.9793 ETH (~$2,383)

**Incident summary:** `Factory` (`0x930f9fa91e1e46d8e44abc3517e2965c6f9c4763`, Ethereum, v0.8.24, optimizer 200) is a token launchpad: `deployCoin()` CREATE2-deploys a `Token` (1e9 supply), calls `provideLiquidity(coin, …)` to seed a Uniswap V3 **token↔WETH** pool at the 1% tier, keeps the V3 liquidity NFT, and routes buys via `SwapRouter02`. To share pool fees with creators it exposes **`collectFees(uint256 tokenId)`**, which looks up `positions(tokenId)` to identify which leg is WETH and collects the pending fees. **None of its assumptions is enforced**: the caller passes an arbitrary `tokenId`; `positions(tokenId)` returns whatever `token0`/`token1` the attacker minted that NFT against; the authorization is derived from the attacker-controlled **`token0.creator()`**; and an untrusted **`token1`** is treated as WETH (missing input validation / incorrect order of operations / unchecked return value / broken logic).

Attack (Ethereum mainnet, fork block **22,801,926**, **2025-06**, tx `0x837752ca27743c9b37d901ff6cf9cdbe98b6097c660394a390de075455d8ccea`; attacker EOA `0xad2cb8f48e74065a0b884af9c5a4ecbba101be23`, contract `0x0c76c4911d92b99d0dab0a8a90b73e9ae3bc940f`):
1. deploys two fake ERC-20 tokens, one with a `creator()` returning the attacker;
2. mints a Uniswap V3 position with `token0` = fake (creator = attacker), `token1` = fake "WETH" whose `collect`/`transfer` steps the attacker controls;
3. calls `collectFees(tokenId)` — the Factory authorizes on `token0.creator()` and believes `token1` is WETH, and its fee-collection leg pays out the **Factory's own ETH/WETH** (≈0.9793 ETH stolen).

**Loss: ~0.9793 ETH (~$2,383.25).** Bug class: **`collectFees()` derives authorization from attacker-controlled `token0.creator()` and treats an untrusted `token1` as WETH**.

| Field | Value |
|---|---|
| Date | 2025-06 (fork block **22,801,926**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Factory` `0x930f9fa91e1e46d8e44abc3517e2965c6f9c4763` (v0.8.24) |
| Attacker | EOA `0xad2cb8f4…be23` / contract `0x0c76c491…940f` |
| Attack tx | `0x837752ca27743c9b37d901ff6cf9cdbe98b6097c660394a390de075455d8ccea` |
| Loss | **~0.9793 ETH (~$2,383.25)** |
| Bug class | Fake token0.creator / fake token1=WETH |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-InitcodeFactoryFees_exp/InitcodeFactoryFees_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "InitcodeFactoryFees_exp" (rewrite)

Two fake tokens → V3 position (fake token0 as creator, fake token1 as "WETH") → `collectFees(tokenId)` → 0.9793 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-InitcodeFactoryFees_exp` forks Ethereum at block **22,801,926**:

- PoC: **~0.9793 ETH (~$2,383.25)** (tx `0x837752ca…ccea`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/input-validation/missing · vuln/logic/incorrect-order-of-operations · vuln/dependency/unchecked-return-value`.
