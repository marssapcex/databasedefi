# 2023-07 — CIVNFT / CivTrade: the "create position" entry point (selector `0x7ca06d68`) takes the Uniswap V3 **pool address as an unchecked argument** — pass your own contract as the pool, and in `uniswapV3MintCallback` it pulls `CIV.transferFrom(victim, …)` from whichever approver you point at: 89,789.15 CIV (~$180K)

**Incident summary:** **`CIVNFT`** (proxy `0xF169BD68ED72B2fdC3C9234833197171AA000580`, impl `0x78bd317a87d2Eab65b666e9402182A949Ab4EeB9`, `v0.8.2` proxy) is the position-manager/NFT contract behind **CivTrade** (limit orders as single-tick Uniswap V3 positions). To open a position it reads the pool's `slot0()`/`tickSpacing()`, calls `pool.mint(...)`, and Uniswap's `mint` re-enters via `uniswapV3MintCallback` to pull the owed tokens — funded by `CIV.transferFrom(user, …)` against the allowance users grant to `CIVNFT`. Two flaws compose: (1) **the pool address is an unchecked function argument** — the public entry point (selector `0x7ca06d68`) accepts the pool to mint into and never verifies it is a canonical Uniswap V3 pool, so the attacker passes **their own contract**; (2) the mint callback trusts whatever "from" address the (fake) pool supplies — the attacker points it at the **victim**, any account that approved `CIVNFT`, and pulls that account's entire balance.

Attack (Ethereum mainnet, fork block **17,649,875**, 8 July 2023, tx `0x93a033917fcdbd5fe8ae24e9fe22f002949cba2f621a1c43a54f6519479caceb`; attacker EOA `0xbf9df575670c739d9bf1424d4913e7244ed3ff66`, contract `0x1ae3929e1975043e5443868be91cac12d8cc25ec`; victim approver `0x512e9701D314b365921BcB3b8265658A152C9fFD` with infinite CIV `0x37fE0f067FA808fFBDd12891C0858532CFE7361d` approval): one `0x7ca06d68` call moved **89,789.154803441368766010 CIV** out of the victim into the attacker (≈$180K), with no funds at risk.

**Loss: ~$180K (89,789.15 CIV).** Bug class: **missing access control + attacker-supplied "pool" address + unauthenticated mint callback → arbitrary `transferFrom` of third-party allowances**.

| Field | Value |
|---|---|
| Date | July 8, 2023 (fork block **17,649,875**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `CIVNFT` proxy `0xF169BD68ED72B2fdC3C9234833197171AA000580` (impl `0x78bd317a…EeB9`) |
| Victim | approver `0x512e9701D314b365921BcB3b8265658A152C9fFD` |
| Token | CIV `0x37fE0f067FA808fFBDd12891C0858532CFE7361d` |
| Attacker | EOA `0xbf9df575…ff66` / contract `0x1ae3929e…25ec` |
| Attack tx | `0x93a033917fcdbd5fe8ae24e9fe22f002949cba2f621a1c43a54f6519479caceb` |
| Loss | **89,789.15 CIV (~$180K)** |
| Bug class | Fake-pool mint callback drains approvals |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CIVNFT_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CIVNFT_exp" (rewrite)

Unchecked pool param + fake `uniswapV3MintCallback` → pull from victim's unlimited CIV approval. One call: **89,789.15 CIV**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-CIVNFT_exp` forks Ethereum at block **17,649,875**:

- PoC: fake pool → callback → victim `0x512e9701…9fFD` → **+89,789.154803441368766010 CIV** (tx `0x93a03391…aceb`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
