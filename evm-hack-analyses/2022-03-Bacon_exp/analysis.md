# 2022-03 — Bacon Protocol: `lend()` mints bHOME before updating `poolLent`, so a re-entrant `tokensReceived` mints bHOME at a stale price

**Incident summary:** **Bacon Protocol** is an NFT-mortgage lending protocol on Ethereum: users **lend USDC** to a **`Pool`** ("Pan", `0xb8919522331C59f5C16bDfAA6A121a6E03A91F62`) and receive **bHOME** tokens, whose price is the value of the pool divided by the **bHOME total supply**. On **5 March 2022** (12:46 PM UTC) an attacker took a **6,360,000 USDC flash loan** from the **Uniswap V2 USDC/WETH pair** (`0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc`) and made **three equal `lend()` calls of 2,120,000 USDC each**. The `lend()` function **mints bHOME to the caller before recalculating and setting the `poolLent` variable** that tracks the money in the pan — a checks-effects-interactions violation. The attacker used an **ERC-777/ERC-1820 `tokensReceived` hook** (the registry's trace shows the callback on the caller before accounting is finalised) to **re-enter `lend()`** while the total supply had already increased but the pool's value (`poolLent`) had not. Because the bHOME price is `poolValue / totalSupply`, minting against the **old, higher price** gave the attacker a **disproportionate number of bHOME**. Before the correct price was applied, the attacker called **`redeem()`** for more USDC than deposited, repaid the flash loan and kept the difference. Net loss: **~957,209 USDC (~$959,123)** — the test extracts **957,786,585,605 = ~$957.8K USDC**. A second exploit contract was front-run by a whitehat, who returned 34,232 USDC; bHOME briefly de-pegged to ~$0.86. The team deployed a **hotfix** on the same day (updating `poolLent` before minting) and announced a re-audit; the exploit contract self-destructed. The registry PoC extracts the USDC at block **14,326,931**.

| Field | Value |
|---|---|
| Date | 5 March 2022, 12:46:23 PM UTC (fork block **14,326,931**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Bacon `Pool` ("Pan") proxy `0xb8919522331C59f5C16bDfAA6A121a6E03A91F62` (impl `0x3660490…`); share token bHOME |
| Flash source | USDC/WETH Uniswap V2 pair `0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc` (6,360,000 USDC) |
| Attacker | EOA `0x7c42f2…`; attack contract `0x580cac65c2620d194371ef29eb887a7d8dcc91bf` (self-destructed) |
| Loss | **~957,209 USDC (~$959,123)**; a whitehat returned 34,232 USDC; bHOME temporarily de-pegged to ~$0.86 |
| Bug class | Reentrancy — Bacon's `lend()` triggers an ERC-777/ERC-1820 `tokensReceived` callback on the caller *before* the lending accounting (`poolLent`) is finalised, so the attacker re-enters `lend()` twice to inflate the accounting, then `redeem()`s more than deposited |

## Sources (analysis articles)

1. **CertiK** — *Bacon Protocol Incident Analysis*, 2012 — <https://www.certik.com/resources/blog/3EqPGuuiSOG90mGFCm5d6d-bacon-protocol-incident-anaylsis>
2. **homecoinfinance (Paragraph)** — *Bacon Protocol exploit analysis* — <https://paragraph.com/@homecoinfinance/EFVKCtGocEblnnu8X3p4>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. CertiK — "Bacon Protocol Incident Analysis" (rewrite)

On **March 5, 2022 at 12:46:23 PM +UTC**, Bacon Protocol suffered a major incident causing a total loss of approximately **957,209 USDC**, about **$959,123**. The attacker (`0x7c42f2`) **borrowed 6.36M USDC from Uniswap** to lend to Bacon Protocol and receive **bHome** tokens. This process abused a potential **reentrancy within the `lend()` function**, allowing the attacker to receive far more bHome than intended. Afterwards the hacker invoked **`redeem()`** to swap all bHome to USDC and repaid the flash loan, keeping the profit. Since the Bacon Protocol implementation contract was unverified, this complete attack vector cannot be proved with confident assuredness.

The protocol announced the incident publicly via Twitter on the day of the attack, stating that someone used **reentrancy to claim more bHOME than intended** and that most funds were already safely lent out against homes. The issue was caught quickly and the contract was patched; the team announced an immediate **re-audit** of the affected contract. The hacker created an attack contract (`0x580cac65…dcc91bf`) which has since self-destructed.

**How it worked:** the attacker borrowed **6,360,000 USDC** to the attack contract `0x580cac` from Uniswap, then interacted with Bacon Protocol. After decompiling the `lend()` function, the lines made evident that **function `tokensReceived()` is the ERC-777 interface which doubles as a hook** that could be used to initialise the reentrancy issue: when the attack contract lent USDC into the pool, the returned bHOME mint triggered the hook, allowing the attacker to re-enter `lend()`.

---

## 2. homecoinfinance — Bacon Protocol exploit analysis (rewrite)

On Mar 5th, 2022 at 12:46 PM UTC, in transaction `0x7d22…cf31`, a newly deployed contract exploited the bHOME Pan's **`Lend` & `Redeem`** functions. The immediate cause was the **`Lend` function issuing bHOME tokens before properly recalculating and setting the `poolLent` variable** that tracks the amount of money in the Pan. On line 3 of the function, `poolLent` is updated **after** the bHOME tokens are minted and sent to the receiver. `poolLent` contains the TVL of the contract and is used to calculate the price of bHOME for deposit and withdraw operations.

The exploit contract used a **6,360,000 USDC flash loan** to make **three equal `Lend` calls of 2,120,000 each**. As soon as one `Lend` call minted bHOME to the attacker, another `Lend` was sent **before the `poolLent` variable was updated**, affecting the bHOME price calculation on the following `Lend` calls. Because the price was calculated as the value of the pool divided by the total supply of bHOME, calling `Lend` after the total supply counter had increased but before the pool's value had, the exploit contract minted a **disproportionate number of bHOME**. Before the correct bHOME price resolved, the contract **redeemed** those bHOME for more USDC than it deposited — 957,166 USDC left the protocol. A white-hat group prevented a second exploit by returning 34,232 USDC. These moves caused bHOME to briefly de-peg to $0.86. The team deployed a **hotfix** to the bHOME contract to update `poolLent` before minting the new bHOME and updating the total supply; at 1:00 PM UTC BlockSec identified the exploit and notified Etherscan and others to blacklist the exploit wallet.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Bacon_exp` replicates the drain on a mainnet fork at block **14,326,931**:

- The PoC takes the **6,360,000 USDC** Uniswap flash loan (USDC/WETH pair `0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc`), lends into the Bacon `Pool` proxy `0xb8919522331C59f5C16bDfAA6A121a6E03A91F62`, and re-enters via the ERC-1820/ERC-777 `tokensReceived` callback while `poolLent` is stale; it then redeems for **957,786,585,605 = ~$957.8K USDC**.
- Live figures: loss **957,209 USDC (~$959,123)**; **34,232 USDC** returned by a whitehat; bHOME dipped to ~$0.86; attack tx `0x7d22…cf31`; attacker contract `0x580cac65c2620d194371ef29eb887a7d8dcc91bf`.
