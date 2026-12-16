# 2022-03 — Revest Finance: `mintAddressLock` re-entered via `onERC1155Received` overwrites a pending FNFT id, turning a 0-deposit lock into a 360,000 × 1e18 claim

**Incident summary:** **Revest Finance** is a "financial NFT" platform whose **FNFT** (ERC-1155) tokens represent locked positions in ERC-20 vaults; each FNFT id stores a config with a `depositAmount` and a supply (`quantities`). On **27 March 2022** (1:41 AM UTC; reported at 2:24 UTC by the BLOCKS DAO dev team) an attacker exploited a **reentrancy in the ERC-1155 minting path**. Using a custom attack contract, they called **`mintAddressLock`** twice with `depositAmount = 0`: first with `quantities=[2]`, creating `fnftId = 1027` for 0 RENA; again with `quantities=360,000`, creating `fnftId = 1028` for 0 RENA (so those 360,000 FNFTs had no value). Then, at the end of step 2's mint, the attacker **re-entered via the `onERC1155Received` callback** into the Revest contract and called **`depositAdditionalToFNFT`** with `amount = 1e18`, `quantities = 1`, `fnftId = 1027`. Normally this would create a **new** `fnftId = 1029`, but because **`_fnftsCreated` is not updated until the end of the minting routine**, the pending id 1028 was **overwritten** with the new config (`depositAmount = 1 token`, supply 360,000) — ascribing value to the 360,000 id-1028 FNFTs the attacker already owned. The attacker then called **`withdrawFNFT`** and claimed **360,000 × 1e18 RENA** having deposited only **1 × 1e18 RENA**. Across the assets, losses were approximately **$2M**: **352,835 RENA (~$125k)**, **715M BLOCKS (~$1.7M)**, **7.7M ECO (~$100k)**, plus smaller amounts of ConstitutionDAO and LUKSO. The Revest team halted RVST transfers 70 seconds after the attacker's next attempt, blocking a further ~$1.15M drain of the RVST-ETH Uniswap pool. 352,835 RENA remained unsold in the attacker address `0xef967ece5322c0d7d26dab41778acb55ce5bd58b` (Rena raised its transaction tax to 10% to deter selling); the rest was swapped to ETH and sent to Tornado Cash. Revest's own post-mortem notes the bug was missed by its Solidity Finance audit; the registry PoC (fork block **14,465,356**) shows the re-entrant mint/withdraw extracting `352,835,865,880,437,990,126,099` RENA ≈ $2M.

| Field | Value |
|---|---|
| Date | 27 March 2022, 1:41–2:24 AM UTC (fork block **14,465,356**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Revest` `0x2320A28f52334d62622cc2EaFa15DE55F9987eD9`; `FNFTHandler` `0xe952bd…`; `mintAddressLock` / `depositAdditionalToFNFT` / `withdrawFNFT` |
| Flash source | not needed (0-deposit mint); RENA/WETH Uniswap V2 pair `0xbC2C5392b0B841832bEC8b9C30747BADdA7b70ca` |
| Attacker | `0xef967ece5322c0d7d26dab41778acb55ce5bd58b`; example tx (RENA) `0xe0b0c2672b760bef4e2851e91c69c8c0ad135c6987bbf1f43f5846d89e691428` |
| Loss | **~$2M total** — 352,835 RENA (~$125k), 715M BLOCKS (~$1.7M), 7.7M ECO (~$100k), plus small ConstitutionDAO and LUKSO; ~$1.15M RVST-ETH drain prevented |
| Bug class | Reentrancy — Revest's FNFT mint/withdraw path triggers a token callback (`onFNFT`/ERC1155 receiver) on the lock-creator contract before balances settle, letting the attacker re-enter and claim duplicated FNFT value |

## Sources (analysis articles)

1. **Rekt** — *Revest Finance — REKT*, 28 March 2022 — <https://rekt.news/revest-finance-rekt>
2. **Revest Finance** — *Revest Protocol Exploit Recovery Plan*, 28 March 2022 — <https://revestfinance.medium.com/revest-protocol-exploit-recovery-plan-b06ca33fbdf5>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Rekt — "Revest Finance — REKT" (rewrite)

**~$2M taken from Revest Finance.** Revest, a financial NFT platform which "offers instant liquidity for locked assets", fell victim to a **reentrancy attack**. A fast reaction from the team prevented further losses, but they still take a place on the leaderboard (#67).

The Revest team was informed of the exploit at **2:24 UTC by the BLOCKS DAO development team**. In addition to BLOCKS DAO, substantial losses were suffered by **EcoFi** and **RENA Finance**. By **halting transfers of RVST tokens**, the team thwarted the attacker's attempt (70 seconds later) to drain the RVST-ETH pool on Uniswap, avoiding a further **$1.15M** in losses. The attacker's dump of the stolen tokens hit BLOCKS (initially down >95%, later ~80%) and ECO (down ~98%); the RENA tokens remained untouched in the attacker address `0xef967ece5322c0d7d26dab41778acb55ce5bd58b`.

**Root cause:** a **reentrancy vulnerability in the ERC-1155 minting contract** (example tx: RENA `0xe0b0c267…1428`). The function **`mintAddressLock`**, used to create new Smart Vaults, contains two critical parameters: `quantities` and `depositAmount`. Revest invokes the `mint` function of `FNFTHandler` to mint `quantities` of ERC-1155(s) with the next `fnftId` to the recipient(s), burnable later to claim the position's proportion of locked tokens; **`fnftId` increments by 1 each time the function executes**. Extra funds can be deposited to the FNFT using `depositAdditionalToFNFT`, and deposits must be in the same proportion as defined by `quantities` (specifically `quantity == FNFTHandler.getSupply(fnftId)`). If not fulfilled, the user's share is extracted from the position and transferred to a new FNFT with a balance defined by the existing position's `depositAmount` plus the newly deposited amount. **Given that the existing position's `depositAmount` is used, but `fnftId` (informed via `_fnftsCreated`) is not updated until the end of the minting routine, re-entrancy at this point allows for additional funds to be added to an existing position.**

**Step by step:**
1. Attacker uses `mintAddressLock` to open a new position with `fnftId=1027`, `depositAmount=0`, `quantities=[2]`, `asset=Rena`, `recipients=[malicious contract]`. Since `depositAmount × quantities[0] = 0 × 2 = 0`, the attacker transfers zero RENA.
2. Attacker uses `mintAddressLock` again for `fnftId=1028`, `depositAmount=0`, `quantities=360,000`, `asset=Rena`, `recipients=[malicious contract]` — again transfers zero RENA and receives 360,000 tokens (no value yet).
3. At the end of Step 2, during `FNFTHandler.mint`, the attacker **re-enters the Revest contract via the `onERC1155Received` interface**, calling **`depositAdditionalToFNFT`** with `amount = 1e18`, `quantities = 1`, `fnftId = 1027` — which would normally open a new `fnftId = 1029`, but because of the **delay in updating `fnftId`**, position **1028** is overwritten with this data, **ascribing value to the 1028 tokens owned by the attacker**.
4. The attacker uses **`withdrawFNFT`** to withdraw **360,000 × 1e18 RENA** after depositing only **1 × 1e18 RENA** in Step 3.

**Token losses** (per the official post-mortem): **350k RENA (~$125k, still in attacker's address)**, **715M BLOCKS (~$1.7M)**, **7.7M ECO (~$100k)**; smaller amounts of ConstitutionDAO and LUKSO were also stolen. After swapping the majority for ETH, the attacker deposited the funds into **Tornado Cash**. "One audit is never enough", says Revest, as the vulnerability was **not picked up by the project's Solidity Finance audit**; the team said it does not possess funds for meaningful recompense but pledged to make things right in the future.

---

## 2. Revest Finance — "Revest Protocol Exploit Recovery Plan" (rewrite)

On **March 27th, 2022, at 1:41 AM UTC**, the Revest Protocol suffered an exploit in which roughly **$2M** worth of tokens (namely BLOCKS, ECO and RENA) were stolen from the Ethereum-based token vault. Between 1:41 AM and 2:22 AM UTC, roughly $2M of tokens were stolen. The first thefts were of **352,836 RenaSwap tokens** (worth $120,000 at the time), which remain in the hacker's wallet — the only such tokens not cashed out. Within the same transaction (multiple creation calls enabled by the hacker's custom-built attack contract), the hacker called **`mintAddressLock`** a second time, choosing to mint **7.7M copies** of the desired FNFT — again with a `depositAmount` of zero tokens — with their attack contract as recipient (ID=1037).

When the **`mint()`** function was called during the second call, the **`onERC1155Received` callback** was sent to the attack contract, which used that callback to call **`depositAdditionalToFNFT`** within `Revest.sol`. This call targeted ID=1036, an amount of 1 ERC-20 token, and a quantity of 1 on a supply of 2. **However, as there was no check whether an FNFT config already existed in the function**, this was able to modify the config to contain a **depositAmount of 1 ERC-20 of the targeted asset, rather than zero**. Once all functions concluded, the attacker was left with an FNFT of **ID=1037, supply 7.7M, depositAmount=1 token**. More audits will be commissioned — the founder thanked the community and the investigators.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Revest_exp` reproduces the re-entrant mint/withdraw at block **14,465,356**:

- The PoC mints a zero-deposit `mintAddressLock`, re-enters via the ERC-1155 `onERC1155Received` callback into `depositAdditionalToFNFT` to give the pending FNFT id a `depositAmount` of 1 token, and then `withdrawFNFT`s the whole supply — extracting **352,835,865,880,437,990,126,099 RENA** (~$2M in the PoC).
- Live losses: **352,835 RENA (~$125k)**, **715M BLOCKS (~$1.7M)**, **7.7M ECO (~$100k)**, plus tiny ConstitutionDAO/LUKSO; ~$1.15M RVST-ETH pool drain blocked 70 s later; attacker `0xef967ece5322c0d7d26dab41778acb55ce5bd58b`.
- Registry notes: RENA transaction tax raised to 10% (later back to 1%) to stop the attacker selling the RENA; ETH proceeds went to Tornado Cash; `Revest` `0x2320A28f52334d62622cc2EaFa15DE55F9987eD9`.
