# 2023-05 — Goldseed `landNFT`: `mint()` is `onlyMiner`-gated, but the whitelisted `Miner` forwarder `0x2e59…3aC7` exposes a **public** `mint(address[] to, uint256[] value)` that just forwards — call `Miner.mint([attacker], [200])` and 200 land NFTs (tokenIds 824–1023) are minted for free, swapped for 28,601 $XQJ ≈ 149,616 BUSD

**Incident summary:** **`landNFT`** (`0x1a62fe088F46561bE92BB5F6e83266289b94C154`, Solidity v0.8.0, optimizer 200 runs) correctly gates its own `mint()` behind `onlyMiner`. The problem is *what* it whitelisted as a miner: a helper contract **`Miner`** (`0x2e599883715D2f92468Fa5ae3F9aab4E930E3aC7`), added via `setMiner(Miner, true)`, exposes a **public, permissionless** `mint(address[] to, uint256[] value)` that simply forwards to `landNFT.mint(to[i], value[i])` — **no check on who calls it**. So the access control on `landNFT.mint` is real but worthless.

Attack (BSC, fork block **28,208,132**, ~15 May 2023, tx `0xe4db1550e3aa78a05e93bfd8fbe21b6eba5cce50dc06688949ab479ebed18048`):
1. the attacker calls **`Miner.mint([attacker], [200])`**;
2. `Miner` calls `landNFT.mint(attacker, 200)` — passes `onlyMiner` (caller is the whitelisted `Miner`);
3. `landNFT._safeMint` mints **200 NFTs (tokenIds 824–1023)** to the attacker — no GSD/LFT/soil burn, no payment, no eligibility check (land balance 0 → 200);
4. the freshly minted NFTs are liquidated into **28,601 $XQJ** and swapped to **≈149,616 $BUSD** (~$149.6K).

**Loss: ~$149.6K (200 free land NFTs → 28,601 $XQJ → ~149,616 $BUSD).** Bug class: **missing access control (broken authorization) on a privileged mint path — a public, un-gated forwarder into an `onlyMiner` function**.

| Field | Value |
|---|---|
| Date | ~2023-05-15 (fork block **28,208,132**) |
| Chain / block | BSC |
| Vulnerable contracts | `landNFT` `0x1a62fe088F46561b92BB5F6e83266289b94C154`; forwarder `Miner` `0x2e599883715D2f92468Fa5ae3F9aab4E930E3aC7` (v0.8.0, opt 200) |
| Victim | Goldseed DAO / Miracle Farm land-NFT holders & $XQJ liquidity |
| Attack tx | `0xe4db1550e3aa78a05e93bfd8fbe21b6eba5cce50dc06688949ab479ebed18048` |
| Loss | **200 NFTs → 28,601 $XQJ ≈ 149,616 $BUSD** |
| Bug class | Public `Miner.mint` forwards to `onlyMiner` `landNFT.mint` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *landNFT_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "landNFT_exp" (rewrite)

`Miner.mint(to[], value[])` is public and forwards into `landNFT.mint` as the whitelisted miner. `Miner.mint([attacker],[200])` mints tokenIds 824–1023 for free; sold for 28,601 XQJ / 149,616 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-landNFT_exp` forks BSC at block **28,208,132**:

- PoC: `Miner.mint([attacker],[200])` → 200 NFTs → sale → **≈149,616 BUSD** (tx `0xe4db1550…8048`).
- Registry notes: landNFT v0.8.0 opt 200; classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/logic/missing-validation`.
