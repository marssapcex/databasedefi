# 2022-10 — Market.xyz (QuickSwap Lend): Curve LP read-only reentrancy — `remove_liquidity()` runs the attacker's fallback while `D` is stale but `totalSupply` is already burned, so `get_virtual_price()` overstates the collateral and 172,389 WMATIC is borrowed against it

**Incident summary:** On **24 October 2022** (Polygon, fork block **34,716,800**; tx `0xb8efe839da0c89daa763f39f30577dc21937ae351c6f99336a0017e63d387558`) the **Market.xyz** lending market `mMAI` inside **QuickSwap Lend** was hit by a **read-only reentrancy**. Market XYZ accepted a **Beefy-wrapped Curve stMATIC/WMATIC LP** (mooCurveStMATIC) as collateral; the market's collateral valuation chained a **Curve LP oracle that reads `get_virtual_price()`**. In the Curve pool `0xFb6FE7802bA9290ef8b00CA16Af4Bc26eb663a28` (Vyper 0.3.1), `remove_liquidity()` burns the LP (`totalSupply` drops **before** the balances are settled) and then makes a `raw_call` to transfer the underlying — during which the **attacker's fallback re-enters**. At that moment **`self.D` is not yet updated while `totalSupply` has already decreased**, so `get_virtual_price() = D / totalSupply` is **temporarily inflated**. Market.xyz priced the attacker's collateral using that stale-`D`/fresh-`totalSupply` virtual price, over-estimated the position, and lent against it (this is the same mechanism BlockSec later identified in Midas Capital: "the calculation of a position's collateral depends on `self.D` and `totalSupply`; `self.D` is updated after the unexpected callback… the contract burns stMATIC-f before the unexpected callback, which causes the borrows to use an updated `totalSupply()`").

Steps (QuillAudits / BlockSec):
1. flash-loan capital, add liquidity to the Curve pool whose LP token Market XYZ accepts as collateral (mooCurveStMATIC market `0x570Bc2b7Ad1399237185A27e66AEA9CfFF5F3dB8`, Comptroller/Unitroller `0x627742AaFe82EB5129DD33D237FF318eF5F76CBC`, mMAI market `0x3dC7E6FF0fB79770FA6FB05d1ea4deACCe823943`);
2. call **`remove_liquidity`** — the Curve transfer triggers the **attacker's fallback** while the LP total supply has already shrunk and `D` is stale;
3. inside the fallback, call `mint()` on the Market.xyz market and borrow **MAI** against the temporarily inflated collateral;
4. unwind, repay the flash loan and keep **~$180–220K** (QuillAudits: "the total fund lost in this attack was $220K MAI"; the registry PoC retains **172,389 WMATIC** of net flash-loan-funded profit before repayments).

Attacker EOA `0x4206d62305d2815494dcdb759c4e32fca1d181a0`, contract `0xEb4c67E5BE040068FA477a539341d6aeF081E4Eb`; the funds were bridged — "the attacker bridged 138 ETH to Ethereum and then sent all of them into Tornado Cash". QuickSwap said Market XYZ was the only affected market and **closed QuickSwap Lend**; QiDAO said its contracts were unaffected. **Loss: ~$180K–$220K (172,389 WMATIC in the PoC; ~$220K reported).** Bug class: **read-only reentrancy → stale-`D` / fresh-`totalSupply` virtual-price inflation → lending oracle collateral overpricing**.

| Field | Value |
|---|---|
| Date | 24 October 2022 (fork block **34,716,800**; Chainlink round ts `1666562946`) |
| Chain / block | Polygon |
| Vulnerable price source | Curve stMATIC/WMATIC pool `0xFb6FE7802bA9290ef8b00CA16Af4Bc26eb663a28` (Vyper 0.3.1) — `get_virtual_price()` stale-`D` |
| Vulnerable consumer | Market mMAI market `CErc20Delegator` `0x3dC7E6FF0fB79770FA6FB05d1ea4deACCe823943` (impl `0xB6622Fe9…`); Comptroller `0x627742AaFe82EB5129DD33D237FF318eF5F76CBC` |
| Collateral market | mooCurveStMATIC market `0x570Bc2b7Ad1399237185A27e66AEA9CfFF5F3dB8` (BeefyVaultV6 underlying) |
| Price oracle chain | Master oracle `0x71585E…` → Beefy LP oracle `0x684Ba8C…` → Curve LP oracle `0x75a06C8…` |
| Attacker | EOA `0x4206d62305d2815494dcdb759c4e32fca1d181a0`; contract `0xEb4c67E5BE040068FA477a539341d6aeF081E4Eb` |
| Attack tx | `0xb8efe839da0c89daa763f39f30577dc21937ae351c6f99336a0017e63d387558` |
| Loss | **~$180K–$220K** (PoC retains 172,389 WMATIC; reported $220K) |
| Bug class | Read-only reentrancy → stale-`D` / fresh-`totalSupply` virtual-price inflation → oracle collateral overpricing |

## Sources (analysis articles)

1. **QuillAudits** — *Decoding $220K Read-only Reentrancy Exploit* — <https://quillaudits.medium.com/decoding-220k-read-only-reentrancy-exploit-quillaudits-30871d728ad5>
2. **Smart Contract Hacking** — *QuickSwap Hack (2022) — $220K* — <https://smartcontractshacking.com/hacks/quickswap-hack-2022>
3. **Rekt** — *Midas Capital — REKT* (BlockSec's explanation of the same read-only reentrancy, Jan 2023) — <https://rekt.news/midas-capital-rekt>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. QuillAudits — "Decoding $220K Read-only Reentrancy Exploit" (rewrite)

On the **24th of October 2022**, Market.xyz (the lending market on QuickSwap DEX) was exploited. An exploiter took a flash loan and manipulated the spot price of the asset to borrow funds, ultimately making off with **138 ETH and 700 MATIC**. The attack was possible due to the use of a **Curve LP oracle**, which contained a vulnerability that allowed manipulating prices during the removal of liquidity. Market.xyz was one of the lending markets in QuickSwap. The total fund lost was **$220K MAI** (stablecoins pegged to USD), seeded by QiDAO. Both QiDAO's and QuickSwap's contracts were not affected, and no user's funds were compromised. The exploit took place on the MXZ lending market, the only platform compromised.

3. The attackers **removed liquidity from the pool by calling `remove_liquidity`**; when it was called it triggered the **fallback function of the attacker's malicious contract**.
4. When `remove_liquidity` is called, `d_balance` is subtracted in the function, then the fallback is executed in a loop; `raw_call` is used to execute the transfer. Here **the `D` variable is not updated after the attack, but the number of tokens has changed with the same price used as before.** During execution of the fallback, **balances were not fully updated while the total supply of the LP token had already decreased**. Finally, the attack was achieved by compromising the Curve oracle's price feed and then borrowing funds based on the new inflated price. QuickSwap announced it would be closing QuickSwap Lend, adding that only Market XYZ was compromised. The attacker bridged 138 ETH to Ethereum and sent all of it into Tornado Cash.

---

## 2. Smart Contract Hacking — "QuickSwap Hack (2022) — $220K" (rewrite)

**Reported loss $220K — Oct 24, 2022 — Polygon — flash-loan attack.** On October 24, 2022, a flash-loan attack exploited about **$220,000** from the Market XYZ lending market in QuickSwap Lend. QuickSwap said Market XYZ was the only affected market, its core contracts and user funds were unaffected, and it closed its lending markets after the incident.

1. The attacker used flash-loaned capital to add liquidity to the Curve pool whose LP token Market XYZ accepted as collateral.
2. During `remove_liquidity`, the attacker's **callback re-entered Curve's `get_virtual_price()` while pool accounting was unsettled**.
3. Market XYZ used that temporarily inflated LP value to extend a loan against overvalued collateral.
4. The attacker withdrew the borrowed MAI, repaid the flash loan and retained the proceeds; QuickSwap then closed QuickSwap Lend.

---

## 3. Rekt — "Midas Capital — REKT" (rewrite, the same class)

On Sunday, Polygon-based lending protocol **Midas Capital** was exploited via a flash-loan attack on a recently-added collateral type; both organisations announced the cause as the use of the **WMATIC-stMATIC Curve LP token**. The read-only reentrancy vulnerability is a known weakness of this type of LP token and had previously led to a **$220k loss on market.xyz in October**. Per BlockSec's analysis the attack has 5 basic steps: (1) the calculation of a position's collateral depends on `self.D` and `totalSupply`; (2) `self.D` is updated after an unexpected callback, so the four borrows use an outdated `self.D`; (3) the contract **burns stMATIC-f before the unexpected callback**, which causes the borrows to use an updated `stMATIC-f.totalSupply()`. As a result, Midas over-estimated the attack contract's position and lent excessive assets to the contract.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-Market_exp` forks Polygon at block **34,716,800**:

- PoC: flash-loaned liquidity added to the Curve stMATIC/WMATIC pool `0xFb6F…3a28`, then `remove_liquidity()` triggers the attacker's fallback while `D` is stale and `totalSupply` has already shrunk; `get_virtual_price()` is read through the Beefy/Curve oracle chain (`0x684Ba8C…` → `0x75a06C8…`) as collateral value, the attacker mints and borrows from the mMAI market `0x3dC7…3943`, leaving **172,389 WMATIC** of net flash-loan-funded profit before repayments (tx `0xb8efe839…7558`).
- Live: ~$220K MAI; QuickSwap closed QuickSwap Lend; 138 ETH bridged to Ethereum → Tornado Cash.
- Registry notes: pool Vyper 0.3.1 (optimizer 1 run), market Solidity 0.5.17, Beefy vault 0.6.12; bug class "read-only reentrancy → stale-`D` / fresh-`totalSupply` virtual-price inflation → lending oracle collateral overpricing".
