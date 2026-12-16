# 2024-04 — Yield Protocol `Strategy` (Arbitrum): the invested vault's `burn()` computes `poolTokensObtained = pool.balanceOf(this) * burnt / totalSupply` from the **live balance** instead of the cached `poolCached_` used everywhere else — a direct donation of pool tokens inflates that denominator, so burning returns **more** pool tokens than deposited: 95,158.56 USDC

**Incident summary:** Yield Protocol v2 wraps a YieldSpace `IPool` LP position behind an ERC20 **strategy** token. The deployed `Strategy` source runs in two states: `YieldStrategy_1` (`0x7012aF43…af59C3fa`, DIVESTED, backing USDC) computes `burn()` from `baseCached_` ✓; **`YieldStrategy_2`** (`0x3b4FFD93CE5fCf97e61AA8275Ec241C76cC01a47`, INVESTED, backing the pool LP tokens, Arbitrum, Solidity v0.8.15, optimizer 1/100) reads the **live on-chain balance**:
`poolTokensObtained = pool.balanceOf(address(this)) * burnt / totalSupply_` (live balance ⚠) instead of the cached accounting value `poolCached_` used elsewhere in the same function and in the structurally-identical sibling (Strategy.sol:351). A direct transfer of pool tokens to the invested vault (`donate`) is **not** reflected in `poolCached`, but **is** reflected in `balanceOf`.

Attack (Arbitrum, block **206,219,811**, **Apr 5, 2024**, tx `0x6caa65b3fc5c8d4c7104574c3a15cd6208f742f9ada7d81ba027b20473137705`; attacker EOA `0x1abe06f451e2d569b3e9123baf33b51f68878656`, contract `0xd775fd7b76424a553e4adce6c2f99be419ce8d41`):
1. flash-loans USDC, mints pool tokens (the divested Strategy layer) and obtains pool-token shares;
2. uses half to **mint** strategy shares in the invested vault and **donates** the other half directly to it;
3. **burns** the strategy shares — the live-balance denominator now includes the donation, returning more pool tokens than deposited, siphoning value from every other holder;
4. one 400K-USDC flash cycle realizes **95,158.56 USDC (~$95.2K)**; live incident drained **~$181K** across affected vaults.

**Loss: ~$181K live (PoC 95,158.56 USDC).** Bug class: **incorrect accounting source in vault `burn()` — uses live `balanceOf` instead of cached book value, enabling donation-inflation value extraction**.

| Field | Value |
|---|---|
| Date | Apr 5, 2024 (block **206,219,811**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `Strategy` (Invested) `0x3b4FFD93CE5fCf97e61AA8275Ec241C76cC01a47` (v0.8.15) |
| Victim pool / strategy | divested pool-token layer `0x7012aF43F8a3c1141Ee4e955CC568Ad2af59C3fa` |
| Attacker | EOA `0x1abe06f4…8656` / contract `0xd775fd7b…8d41` |
| Attack tx | `0x6caa65b3fc5c8d4c7104574c3a15cd6208f742f9ada7d81ba027b20473137705` |
| Loss | **+95,158.56 USDC (PoC)** |
| Bug class | Live-balance burn donation inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Yield_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Yield_exp" (rewrite)

Mint strategy shares + donate pool tokens → `burn()` uses live balance → extra pool tokens returned.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-Yield_exp` forks Arbitrum at block **206,219,811**:

- PoC: 400K USDC flash; net **+95,158.562521 USDC** (tx `0x6caa65b3…7705`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/arithmetic/rounding`.
