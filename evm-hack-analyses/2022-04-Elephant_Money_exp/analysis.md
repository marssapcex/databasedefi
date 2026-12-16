# 2022-04 — Elephant Money: `mint()` buys back ELEPHANT while `redeem()` doesn't undo it, so a flash-loaned price push turns TRUNK into a BUSD minting machine

**Incident summary:** **Elephant Money** is a BSC stablecoin protocol with **TRUNK** (alias **ElephantDollar**, `0xdd325C38b12903B727D16961e61333f4871A70E0`) as its pegged asset and **ELEPHANT** (`0xE283D0e3B8c102BAdF5E8166B73E02D96d92F688`) as its collateral/backing token. The vulnerable piece is the **Trunk router** at `0xD520a3B47E42a1063617A9b6273B206a07bDf834` (the registry notes it is **unverified** — no BscScan source). **`TRUNK.mint()`** can be called by depositing **BUSD** at a **fixed face ratio (1 BUSD → 0.99 TRUNK)**; during the mint the router **internally swaps BUSD → WBNB and then uses the WBNB to buy ELEPHANT**, pushing ELEPHANT's price up. **`redeem()`**, however, does **not** undo the buy-back symmetrically. On **12 April 2022** (started 02:00 UTC) an attacker — funded from **Tornado Cash** (`0xf678370c…22a2`) — flash-borrowed **131,162 WBNB + 91,035,000 BUSD** from Pancake pairs:
1. swapped the **131,162 WBNB** for **34,244.2 ELEPHANT** — a large ELEPHANT/WBNB price push;
2. **minted TRUNK** with the BUSD (the router's internal buy-back kept elevating the ELEPHANT price, so the attacker's ELEPHANT was now worth much more);
3. **swapped the ELEPHANT for 163,782 WBNB** (up from the ~131k WBNB cost);
4. **redeemed 90M TRUNK** back to **~37,000 WBNB + ~66.9M BUSD**;
5. repaid the flash loans of 131,162 WBNB and 91,035,000 BUSD, netting **~$4M per cycle** — the loop was repeated for total gains of **27,416 BNB (official: $11.2M)**. Peckshield's figure: **$22.2M**, once the **~30,414 billion ELEPHANT tokens** (~30T) stolen from the unverified **Treasury** contract are counted. ELEPHANT fell **75%** and TRUNK dropped 40% before recovering to ~$0.78. Funds were bridged to Ethereum or sent to **Tornado Cash**. Solidity Finance failed to flag the price-manipulation vulnerability. The registry's Foundry PoC (`2022-04-Elephant_Money_exp`) forks **BSC block 16,886,438** and, via nested Pancake `swap` callbacks (100,000 WBNB from the WBNB/USDT pair and 90,000,000 BUSD from the BUSD/USDT pair), reproduces a **net profit of 5,892,847 BUSD** from the two-pair flash swap, draining the BUSD/WBNB pair `0x58F876857a02D6762E0101bb5C46A8c1ED44Dc16`.

| Field | Value |
|---|---|
| Date | 12 April 2022 (fork block **16,886,438**) |
| Chain / block | BSC (chainId 56) |
| Vulnerable contract | Trunk (ElephantDollar) router — `0xD520a3B47E42a1063617A9b6273B206a07bDf834` (unverified); `mint()`/`redeem()` accounting asymmetry |
| Tokens | TRUNK/ElephantDollar `0xdd325C38b12903B727D16961e61333f4871A70E0`; ELEPHANT `0xE283D0e3B8c102BAdF5E8166B73E02D96d92F688` |
| Victim pools | Elephant/WBNB pair `0x1CEa83EC5E48D9157fCAe27a19807BeF79195Ce1`; BUSD/WBNB pair `0x58F876857a02D6762E0101bb5C46A8c1ED44Dc16`; flash sources WBNB/USDT `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` (100,000 WBNB) and BUSD/USDT `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` (90,000,000 BUSD) |
| Attacker | funded via Tornado Cash `0xf678370cf3ee8d5df5ae319577b46bf3834ec6ffb44f2c1ebe86ed702b0b22a2` |
| Loss | official **27,416 BNB ($11.2M)**; PeckShield **~$22.2M** including ~30T ELEPHANT; PoC: 5,892,847 BUSD net |
| Bug class | Accounting / infinite-mint: unverified Trunk router mints TRUNK 1:0.99 against BUSD while performing an internal ELEPHANT buy-back that `redeem()` does not symmetrically undo; combined with a flash-loaned ELEPHANT/WBNB price push, mint→redeem yields more BUSD out than paid in |

## Sources (analysis articles)

1. **Rekt** — *Elephant Money — REKT*, 13 April 2022 — <https://rekt.news/elephant-money-rekt>
2. **Elephant Money** — *Reserve Exploit: Live Updates*, April 2022 — <https://medium.com/elephant-money/reserve-exploit-52fd36ccc7e8>
3. **DEFIYIELD** — *Price Manipulation Attack: Elephant Money loses $22.2 million*, 23 April 2022 — <https://blog.defiyield.app/price-manipulation-attack-elephant-money-loses-22-2-million-aab84e469350>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording are our own).

---

## 1. Rekt — "Elephant Money — REKT" (rewrite)

**Solidity Finance failed to notify Elephant about a price manipulation vulnerability**, which was then exploited in a flash-loan attack that this Elephant will want to forget. The official post-mortem stated a loss of **$11.2M**, yet **PeckShield later pointed out that Elephant had chosen not to include the loss of ~30 billion ELEPHANT tokens**, bringing the total amount lost to **$22.2M**.

Firstly, the attacker took flash loans of **131k WBNB and 91M BUSD**; the 131,162 WBNB was swapped to **34.244e21 ELEPHANT**. **TRUNK can be minted by depositing BUSD.** During this process the vulnerable contract **first swaps BUSD to WBNB and then uses the WBNB to buy ELEPHANT, raising the price of ELEPHANT**. By minting, the attacker both receives TRUNK and increases the value of the ELEPHANT from the previous step. The attacker then swapped the ELEPHANT, originally acquired for 131k WBNB, to **164k WBNB**. Additionally, the attacker redeemed the TRUNK for **37k WBNB and 67M BUSD**, making for a total of ~200k WBNB and ~67M BUSD. After returning the flash loans (131k WBNB and 91M BUSD), this resulted in a **profit of ~$4M**. The same process was repeated in a cycle, leading to total gains of **over 27k WBNB ($11.2M)** for the hacker. The funds were sent to various accounts and then bridged to Ethereum or sent to **Tornado Cash**. The price of $ELEPHANT is down by **75%**, and their "stable"coin TRUNK fell by **40%**, before partially recovering to **$0.78**. — Position #28 on the leaderboard for Elephant Money, despite their attempt to downplay the loss.

---

## 2. Elephant Money — "Reserve Exploit: Live Updates" (rewrite)

The official loss from this exploit is **27,416 BNB**, valued at **$11.2M** at the time: tx `0xec317deb2f3efdc1dbf7ed5d3902cdf2c33ae512151646383a8cf8cbcd3d4577`, hacker `0xbceda90b2880fea5d511d54716229145508996da`, contract C1 `0xd520a3b47e42a1063617a9b6273b206a07bdf834`.

Steps observed: (1) flash loan **130K WBNB / 1K WBNB / 91M BUSD** from the Pancake pairs USDT_WBNB / Cake_WBNB / USDT_BUSD respectively; (2) `addLiquidity` **250,000,000,000 ELEPHANT + 4,956 WBNB** → 1,087 Cake-LP (ELEPHANT_WBNB); (3) mint **910,407 TRUNK** to C1, then add liquidity **910,407 TRUNK + 902,123 BUSD** → 880,609 Cake-LP (TRUNK_BUSD); (4) swap **34,244,200,239,512.18 ELEPHANT → 163,782 WBNB** (profiting from the reverse swap) and **45,000 TRUNK → 44,156 BUSD**; (5) `C1.redeem` with **90M TRUNK** → burn 90M TRUNK. The team also identified the hacker's addresses on Ethereum where funds were sent.

---

## 3. DEFIYIELD — "Price Manipulation Attack: Elephant Money loses $22.2 million" (rewrite)

Elephant Money, a stablecoin platform that uses the **TRUNK** token, became a victim of a flash-loan attack that **manipulated a token price oracle**, leading to a loss of **$22.2 million**. In its official post-mortem, Elephant Money stated a loss of **$11.2m**, not taking into account that **30,414 billion $ELEPHANT tokens** were also stolen, which sums the total losses to the higher value. The attacker exploited the TRUNK token's **redeem mechanism**, modified the price oracle to enable token return, and stole ELEPHANT from the unverified Treasury contract. The attacker's address was initially funded via **Tornado Cash**. First, using the flash loan, the attacker borrowed **131,162 WBNB and 91,035,000 BUSD**. Then they exchanged the 131,162 WBNB for **34,244 ELEPHANT**. In the next step the attacker **redeemed TRUNK for 36,987.33 WBNB and 66,884,140.12 BUSD**. After repaying the flash loans, a profit of **$4M** was realized; the attack proceeded with several cycles of the same actions. This attack shows how asset-peg tokens still have many vulnerabilities and are subject to manipulations that affect both protocols and their users.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Elephant_Money_exp` reproduces the two-pair flash swap at **BSC block 16,886,438**:

- **Flash sources:** WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` (**100,000 WBNB**) and BUSD/USDT pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` (**90,000,000 BUSD**), via nested Pancake `swap` callbacks; the PoC's `testExploit()` nets **5,892,847 BUSD** profit, draining the BUSD/WBNB pair `0x58F876857a02D6762E0101bb5C46A8c1ED44Dc16`. (Live: 27,416 BNB ≈ $11.2M official; ~$22.2M incl. ~30T ELEPHANT.)
- Compilers: Solidity v0.6.12 (`+commit.27d51765`) for both verified Elephant contracts, optimizer 200 runs; PoC `pragma 0.8.10`.
- Registry notes: the Trunk router `0xD520a3B4…F834` is unverified on BscScan; "TRUNK `mint()` mints at a fixed face ratio while its `mint()` simultaneously performs an internal Elephant buy-back that `redeem()` does not symmetrically undo."
