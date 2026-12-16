# 2025-11 — DRLVaultV3 (ETH): permissionless `swapToWETH()` takes its slippage floor from a `QuoterV2` quote of the **same pool it then trades against** — flash-crash the pool, the "min out" becomes dust, the vault sells 100,000 USDC for 0.0001205 WETH: ~$100K

**Incident summary:** `DRLVaultV3` (`0x6A06707ab339BEE00C6663db17DdB422301ff5e8`, clone behind proxy, Ethereum, v0.8.24 optimizer 200) is an automated Uniswap-V3 liquidity vault. Its rebalance function **`swapToWETH()`** (src_DRLVaultV3.sol:616) is **public with no access control**, and computes its slippage floor by calling `QuoterV2.quoteExactInputSingle` on the **same USDC/WETH pool** the swap executes against (:634, :719-725), multiplied by `(10000 − slippageBps)/10000 = 0.995` (:637). A V3 quoter returns the *current spot*: if the attacker has just crashed the pool, the quote is tiny, the "minimum out" is tiny, and the vault happily sells everything for dust — **the slippage check's reference point and its execution venue are the same manipulated pool** (slippage self-reference / spot-price manipulation). The vault's token0 is **USDC** (`0xA0b8…eB48`; the PoC header's "100K USDT" is a mislabel, same ~$100K).

Attack (Ethereum mainnet, block **23,769,387**, **November 2025**, tx `0xe3eab35b288c086afa9b86a97ab93c7bb61d21b1951a156d2a8f6f5d5715c475`; attacker EOA `0xC0ffeEBABE5D496B2DDE509f9fa189C25cF29671`, contract `0xe08d97e151473a848c3d9ca3f323cb720472d015`; pool USDC/WETH 0.01% `0xE0554a476A092703abdB3Ef35c80e0D76d32939F`; capital: 13,980,773 USDC free Morpho flash loan):
1. **crashes** the USDC/WETH pool by dumping 13,980,773 USDC into it (via 1inch DexRouter), driving the WETH price up ~100,000× in pool terms;
2. calls **`swapToWETH(100000 USDC)`** — the vault dumps its entire balance and receives **0.0001205 WETH** (≈ $0.43); the 100K USDC stays in the pool;
3. **buys back / restores** the price by spending ~780 WETH to repurchase the USDC (now including the vault's 100K), final swap, repays the flash loan;
4. the vault is left holding 0.0001205 WETH: **~$100,000 lost**.

**Loss: ~$100,000 (100,000 USDC).** Bug class: **oracle/slippage self-reference — trade size-protection derived from the same manipulable spot pool**.

| Field | Value |
|---|---|
| Date | November 2025 (block **23,769,387**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `DRLVaultV3` `0x6A06707ab339BEE00C6663db17DdB422301ff5e8` (v0.8.24) |
| Victim pool | Uniswap V3 USDC/WETH 0.01% `0xE0554a476A092703abdB3Ef35c80e0D76d32939F` |
| Attacker | EOA `0xC0ffeEBA…9671` / contract `0xe08d97e1…d015` |
| Attack tx | `0xe3eab35b288c086afa9b86a97ab93c7bb61d21b1951a156d2a8f6f5d5715c475` |
| Loss | **~$100,000 (100,000 USDC → 0.0001205 WETH)** |
| Bug class | Slippage self-reference |

## Sources (analysis articles)

1. **Registry write-up** — `2025-11-DRLVaultV3_exp/DRLVaultV3_exp.md` — <https://github.com/marssapcex/contracts>
2. Verichains — The DRLVaultV3 exploit — <https://blog.verichains.io/p/the-drlvaultv3-exploit-a-slippage>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "DRLVaultV3_exp" (rewrite)

Morpho flash 13.98M USDC → crash ETH/USDC pool → public `swapToWETH()` quotes same pool → sells 100K USDC for 0.0001205 WETH → restore & repay → ~$100K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-11-DRLVaultV3_exp` forks Ethereum at block **23,769,387**:

- PoC: vault's **100,000 USDC** swapped for **0.0001205 WETH** (tx `0xe3eab35b…c475`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/spot-price`.
