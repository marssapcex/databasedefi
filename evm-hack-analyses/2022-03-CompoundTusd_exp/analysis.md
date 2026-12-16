# 2022-03 — Compound cTUSD: the legacy TUSD contract is a second entry point for the same balance, so `sweepToken` can empty the market's real underlying

**Incident summary:** Compound's **cTUSD** market (`CErc20Delegator` `0x12392F67bdf24faE0AF363c24aC620a2f67DAd86`) held ~$88M of **TrueUSD** in early 2022. TrueUSD existed as **two contracts that share the same balances**: the modern implementation `0x0000000000085d4780B73119b644AE5ecd22b376` and a **legacy contract** `0x8dd5fbCe2F6a956C3022bA3663759011Dd51e73E` that simply **forwards any call** to the modern one. Compound's cToken template includes a permissionless **`sweepToken(EIP20NonStandardInterface token)`** meant to let an admin recover stray tokens: it only requires `address(token) != underlying` and then transfers the token's whole balance of the market to the `admin`. Because **`cTUSD`'s underlying is the modern TUSD** but the balance is equally visible through the legacy wrapper, an attacker could call **`sweepToken(legacyTUSD)`**, pass the `!= underlying` check, and make the market **transfer its entire real TUSD balance to the admin/timelock** — emptying the market's cash. With `totalCash` at 0, the cToken exchange rate collapses (the mark-to-market price of cTUSD falls to near zero while borrows stay outstanding), so an attacker can **borrow TUSD, sweep it away, then repay less** — the exact economic attack ChainSecurity described: at discovery, the profit would have been ~**12% of the ~$3.1M** (~$40M+ TVL held in cTUSD) and growing. ChainSecurity discovered the integration issue during an audit; **OpenZeppelin** coordinated with **TrustToken (TUSD)** on a **patch deployed 23 February 2022** that blocks calls from the legacy contract to the current implementation — **with no funds lost** (the incident is recorded here because the registry's PoC demonstrates the vulnerability at a March-2022 fork block **14,266,479**; the swept amount in the PoC is `39,961,358,379,339,258,374,306,712` ≈ $40M of legacy TUSD moved out of cTUSD). Note the unit mismatch in the registry header: the PoC measures raw sweep volume, not a realized $40M loss.

| Field | Value |
|---|---|
| Date | Vulnerability fixed 23 February 2022; fork block **14,266,479** (March 2022) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | cTUSD `CErc20Delegator` `0x12392F67bdf24faE0AF363c24aC620a2f67DAd86` (impl `CErc20Delegate` `0xa035b9…`), `sweepToken` permissionless |
| Swept token | legacy TrueUSD `0x8dd5fbCe2F6a956C3022bA3663759011Dd51e73E`, behind the modern TUSD proxy/implementation `0x0000000000085d4780B73119b644AE5ecd22b376` |
| Attacker | anyone (permissionless `sweepToken`) |
| Loss | **no funds lost** (patched 23 Feb 2022); PoC moves `39,961,358,379,339,258,374,306,712` (~$40M of raw TUSD balance) out of the cTUSD market; the exploit window at discovery was ~12% of ~$3.1M profit potential and growing |
| Bug class | Permissionless privileged function — `sweepToken` lacked the `onlyComptroller`/`admin` guard that Compound's normal markets carry, letting anyone sweep the market's "stuck" token balance to an attacker address (the modern TrueUSD's `registry`/`canTransfer` path). |

## Sources (analysis articles)

1. **OpenZeppelin** — *Compound-TUSD Integration Issue Retrospective*, 2022 — <https://blog.openzeppelin.com/compound-tusd-integration-issue-retrospective/>
2. **Coinspect** — *Compound TUSD Integration* (Learn EVM Attacks case study) — <https://www.coinspect.com/learn-evm-attacks/cases/compound-tusd-integration>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own). The originals at the links above are the authoritative text.

---

## 1. OpenZeppelin — "Compound-TUSD Integration Issue Retrospective" (rewrite)

**OpenZeppelin developed a plan to protect Compound** while also preventing exposure for other protocols and the broader DeFi ecosystem. As a result — and in coordination with OpenZeppelin — **TrustToken developed and tested a patch** for the vulnerability. The patch was successfully deployed on **February 23, 2022**, fixing the root cause of the vulnerability **with no funds lost**.

The **"two-contract" implementation of TUSD** was already in place when the Compound TUSD market was inaugurated. Because the cToken contract template can only hold one underlying token, the TUSD team configured the template to interact with the **newer TUSD contract implementation**. Unfortunately, this created a **double-entry point through two different token addresses**, which allowed an attacker to **sweep *all* TUSD tokens in** the cTUSD contract into the Timelock — **not just stray tokens**. This behavior could be triggered by anyone by calling:

```solidity
function sweepToken(EIP20NonStandardInterface token) override external {
    require(address(token) != underlying, "CErc20::sweepToken: can not sweep underlying token");
    uint256 balance = token.balanceOf(address(this));
    token.transfer(admin, balance);
}
```

The behavior described above has implications for the redemption of TUSD deposited with Compound. Compound's underlying token/cToken exchange rate is calculated based, in part, on the amount of underlying tokens available to be borrowed. **If all of a market's underlying tokens are swept, the interest rate on positions opened before the exploit decreases** — and has the potential to drop below zero. To take advantage of this phenomenon, an attacker would call `sweepToken` and then **deposit a large amount of TUSD**. It would be possible to return the swept tokens to the cTUSD contract, but **deposits made before that could be done would cause irreparable damage.**

At the time TUSD deployed its patch, Compound's TUSD market held approximately **$88 million** worth of TUSD, of which roughly half was redeemable and roughly half had been lent out. If exploited to the greatest extent possible, this vulnerability would have approximately **halved the value of any redemptions made using cTUSD tokens issued prior to the exploit**.

---

## 2. Coinspect — "Compound TUSD Integration" (rewrite)

**Step by step:** (1) call `sweepToken` specifying the secondary address of tUSD; (2) take advantage of the new price of tUSD now that there is no underlying balance.

The issue was discovered by **ChainSecurity** during their audit of Compound. The most important fact: **tUSD has two contracts** — a primary contract and a legacy contract. The legacy contract **delegates its calls to the primary contract**. Note how this differs from current proxy designs: the legacy contract delegates calls to the current one, **but the current one can still be used directly**. Compound implemented **`sweepToken`**, which is supposed to transfer all the balances of a token from the contract to an admin (useful if users mistakenly send a token to the contract). But `sweepToken` only checks `address(token) != underlying`. An attacker can supply the **legacy tUSD contract address**, which passes the `require` clause (the legacy one is not the underlying) **but returns the balances of the primary tUSD and transfers from it**. This causes the internal **exchange rate** of the contract to change — elevating the vulnerability from griefing to a lucrative exploit: **borrow TUSD, execute the attack, then pay back less TUSD.** At the time it was discovered, such an attack would have yielded a profit of around **12% of the TUSD in the contract — around $3.1 million** — and since then the amount of funds in the contract had only increased. ChainSecurity proposes checking the underlying balance before and after the transfer to make sure it stays the same.

The PoC demonstrates: `expectRevert("CErc20::sweepToken: can not sweep underlying token"); cTUSD.sweepToken(tusd); // reverts; cTUSD.sweepToken(tusdLegacy); // passes`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-CompoundTusd_exp` demonstrates the issue at block **14,266,479**:

- The PoC calls `sweepToken` on cTUSD `0x12392F67bdf24faE0AF363c24aC620a2f67DAd86` with the **legacy TUSD** `0x8dd5fbCe2F6a956C3022bA3663759011Dd51e73E`; the `require` passes because the legacy wrapper is not the configured `underlying` (the modern TUSD `0x0000000000085d4780B73119b644AE5ecd22b376`), and the market transfers its real TUSD balance away — PoC scale **39,961,358,379,339,258,374,306,712** raw units (≈$40M of balance moved).
- Live context: before the fix, the cTUSD market held approximately **$88M** TUSD (half redeemable, half lent), and the exploit window was ~**12% of ~$3.1M** and growing; TrustToken's patch blocking legacy→current delegation calls was deployed **23 February 2022**, with **no funds lost**.
- Registry notes: market `cTUSD` `0x12392F67bdf24faE0AF363c24aC620a2f67DAd86`, impl `0xa035b9…`; legacy TUSD `0x8dd5fbCe2F6a956C3022bA3663759011Dd51e73E`; modern TUSD `0x0000000000085d4780B73119b644AE5ecd22b376`.
