# 2022-09 — Bad Guys by RPF: `WhiteListMint(proof, chosenAmount)` caps a wallet at `_numberMinted < 1` but lets it pass `chosenAmount = 400`, minting the rest of the supply in one tx

**Incident summary:** **Bad Guys by RPF** — `ERC721A`-based PFP collection `0xB84CBAF116eb90fD445Dd5AeAdfab3e807D2CBaC` (Solidity `v0.8.7+commit.e28d00a7`, optimizer off) — exposed **`WhiteListMint(bytes32[] _merkleProof, uint256 chosenAmount)`** for its allowlist. The function is meant to let each whitelisted address claim **one** NFT and enforces "one mint per wallet" with `require(_numberMinted(msg.sender) < 1, "Already Claimed")` — but it then passes the **caller-supplied `chosenAmount` straight into `_safeMint`** with **no per-call or per-wallet quantity cap**. The only ceiling is the global `require(totalSupply() + chosenAmount <= maxsupply - reserve)`: at the fork block `maxsupply = 1221`, `reserve = 0` (owner had already `setReserve(0)`), `totalSupply = 758`, so headroom was **463 NFTs**.

On **September 2022** (tx `0xb613c68b00c532fe9b28a50a91c021d61a98d907d0217ab9b44cd8d6ae441d9f`, block **15,460,094**; PoC forks 15,460,093) a **genuinely whitelisted** attacker `0xBD8A137E79C90063cd5C0DB3Dbabd5CA2eC7e83e` simply called **`WhiteListMint(validProof, 400)` once**: their `numberMinted` was 0 (passes "Already Claimed"), the Merkle proof verified (they really were on the list), and they minted **400 NFTs in a single transaction** — token IDs **758 through 1157** — instead of the intended 1. The proof was never the weakness; "whitelisted" gates only *whether* you may mint, never *how many*. **Loss: ~400 NFTs (the entire remaining public supply) siphoned by one whitelisted wallet**, denying the rest of the whitelist and crashing the floor on the secondary market. Bug class: **business-logic flaw — missing per-mint / per-wallet quantity cap (`chosenAmount` fully attacker-controlled, bounded only by the global supply limit)**. Fix: hard-cap `chosenAmount == 1` for allowlist mints (or use an ERC721A `quantity` + per-wallet allowance).

| Field | Value |
|---|---|
| Date | September 2022 (block **15,460,094**; PoC forks 15,460,093) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Bad_Guys_by_RPF` `0xB84CBAF116eb90fD445Dd5AeAdfab3e807D2CBaC` (Solidity `v0.8.7+commit.e28d00a7`, optimizer off) — `WhiteListMint` unbounded `chosenAmount` |
| Victim | The collection and its whitelisted minters (each expected 1 NFT) |
| Attacker | EOA `0xBD8A137E79C90063cd5C0DB3Dbabd5CA2eC7e83e` (legitimately whitelisted) |
| Attack tx | `0xb613c68b00c532fe9b28a50a91c021d61a98d907d0217ab9b44cd8d6ae441d9f` |
| Loss | **~400 NFTs minted in one tx** (token IDs 758–1157 of the remaining public supply) |
| Bug class | Business-logic flaw — missing per-mint / per-wallet quantity cap |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BadGuysbyRPF_exp* reproduction, 2022-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BadGuysbyRPF_exp" (rewrite)

**The bug.** `WhiteListMint(bytes32[] _merkleProof, uint256 chosenAmount)` is meant to let each whitelisted address claim **one** NFT. It enforces "one mint per wallet" with `require(_numberMinted(msg.sender) < 1, "Already Claimed")`, but then **passes the caller-supplied `chosenAmount` straight into `_safeMint`** with no per-call or per-wallet quantity cap. The only quantity ceiling is the **global** one: `require(totalSupply() + chosenAmount <= maxsupply - reserve)`. At the fork block the live state was `maxsupply = 1221`, `reserve = 0`, `totalSupply = 758` → headroom **463 NFTs**. A genuinely whitelisted attacker called `WhiteListMint(validProof, 400)` once, passed "Already Claimed" (their `numberMinted` was 0) and the Merkle check, and minted **400 NFTs in a single transaction** — token IDs **758–1157**. The Merkle proof was never the weakness; the weakness is that "whitelisted" gates only *whether* you may mint, never *how many* — and `chosenAmount` is the attacker's to choose.

**Background — the contract.** `Bad_Guys_by_RPF` is a standard **`ERC721A`**-based PFP collection (Azuki's gas-optimised batch-mint ERC-721) with the usual owner controls plus a Merkle-tree allowlist mint:
- **`maxsupply`** = 1221, **`reserve`** = 100 by default (team carve-out via `mintReservedTokens`);
- **`isPaused`** gates public minting; owner flips with `flipPauseMinting()`;
- **`rootHash`** is the Merkle root of the whitelist; `WhiteListMint` verifies `keccak256(msg.sender)`;
- **`_numberMinted(addr)`** (ERC721A) tracks how many tokens an address has ever minted and is used as a one-shot "already claimed" guard.

Live parameters at the fork block: `maxsupply` 1221; `reserve` 0 (owner had called `setReserve()`; constructor default 100); `totalSupply` 758; `isPaused` true at 15,460,093 and live one block later (15,460,094) — the PoC force-flips it with `prank(owner)` to reproduce. `reserve = 0` is what left the global headroom of 463, letting a single caller request a 400-NFT batch.

**The vulnerable code.** `WhiteListMint` checks `_numberMinted(msg.sender) < 1`, then `isPaused == false`, then only `chosenAmount > 0` (a lower bound, no upper bound), the Merkle proof, and the global supply: `totalSupply() + chosenAmount <= maxsupply - reserve`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-BadGuysbyRPF_exp` forks Ethereum at block **15,460,093** (attack block **15,460,094**):

- `prank(owner)` flips `isPaused`, then whitelisted `0xBD8A137E…e83e` calls **`WhiteListMint(validProof, 400)`**: `_numberMinted` was 0 → "Already Claimed" passes; **400 NFTs (IDs 758–1157)** minted in one tx (tx `0xb613c68b…1d9f`).
- Live: the entire remaining public supply went to one wallet.
- Registry notes: Solidity `v0.8.7+commit.e28d00a7`, optimizer off; bug class "business-logic flaw — missing per-mint / per-wallet quantity cap".
