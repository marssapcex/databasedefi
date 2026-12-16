# 2025-08 — unverified proxy `0x6f7a` (ETH): public selector `0xbfd479c4` runs the impl's `rebalanceAndAddLiquidity` against the **proxy's own token balances** with no caller check — attacker force-swaps the treasury's DAI/WETH/FEI through Uniswap pairs: 7,630.46 USD reported

**Incident summary:** The victim proxy `0x6F7a14Bd931554683ed15dC92e25D046eD68EA68` (delegating to impl `0x338FfEacCf929c88fb9574DC202dC1714b1903E7`; both **unverified**) holds a treasury of DAI, WETH and FEI and, through its implementation, can "rebalance" holdings into liquidity positions by routing them through Uniswap V2. The fatal flaw: the rebalance entry point — **selector `0xbfd479c4`** — is **public and unauthenticated** (missing auth / missing modifier), so any caller can invoke `rebalanceAndAddLiquidity` against the **proxy's own token balances** as a forced swap through the DAI/WETH (or FEI/WETH) pair.

Attack (Ethereum mainnet, block **23,196,045**, **Aug 2025**, tx `0x653b185a57fb5909180fe4eede67e51c5e9b70af16937382f86d5aefe635e5a7`; attacker EOA `0xe4B97Db5FAF476DB464Bc271097Fac97d6CE3783`, contract `0x308a2c17e8f7C41982C8e944560876A0241324E1`):
1. for each of the three tokens the victim held, calls `0xbfd479c4` pointing at the victim's *entire* balance — it pulls a dust deposit (100 wei) from the attacker to satisfy a `transferFrom` precondition, then triggers the implementation to:
   - `transferFrom` the **victim's full balance** of the token from the proxy into the DAI/WETH (or FEI/WETH) Uniswap pair,
   - swap that huge amount for WETH/ETH, and
   - leave the pair deeply mispriced;
2. the attacker profits from the mispricing: **7,630.46 USD reported (~0.25 WETH realized on this fork)**.

**Loss: 7,630.46 USD (~0.25 WETH in the PoC).** Bug class: **permissionless rebalance selector with no caller check acting on the contract's own balances**.

| Field | Value |
|---|---|
| Date | Aug 2025 (block **23,196,045**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Proxy `0x6F7a14Bd931554683ed15dC92e25D046eD68EA68` → impl `0x338FfEac…03E7` (unverified) |
| Public selector | `0xbfd479c4` (`rebalanceAndAddLiquidity`) |
| Attacker | EOA `0xe4B97Db5…3783` / contract `0x308a2c17…24E1` |
| Attack tx | `0x653b185a57fb5909180fe4eede67e51c5e9b70af16937382f86d5aefe635e5a7` |
| Loss | **7,630.46 USD reported (~0.25 WETH PoC)** |
| Bug class | Missing auth on rebalance selector |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-unverified_6f7a_exp/unverified_6f7a_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_6f7a_exp" (rewrite)

Public `0xbfd479c4` → rebalance uses the proxy's own DAI/WETH/FEI balances as the swap input → attacker profits from mispriced pairs; 7,630.46 USD reported.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-unverified_6f7a_exp` forks Ethereum at block **23,196,045**:

- PoC: **~0.25 WETH** realized; reported loss **7,630.46 USD** (tx `0x653b185a…e5a7`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/defi/price-manipulation · vuln/logic/incorrect-order-of-operations`.
