# 2022-10 — Transit Swap: the router forwards user-supplied calldata to `ClaimTokens.claimTokens()`, which runs `transferFrom(victim, attacker, amount)` using every user's pre-approved allowance — ~$21M across five chains

**Incident summary:** **Transit Swap** (Transit Finance), a cross-chain DEX aggregator on Ethereum, BNB Chain, Polygon, Tron and Avalanche, was exploited on **1–2 October 2022** (BSC block **21,816,545**, tx `0x181a7882aac0eab1036eedda25bc95a16e10f61b5df2e99d240a16c334b9b189`) for **~$21M** (SlowMist: "exceeded $23 million"). The contracts were unverified and closed-source; decompilation showed the attack path (SlowMist, Rekt):
- a user swap enters the **routing proxy contract** `0x8785bb8deAE13783b24D7aFE250d42eA7D7e9d72`;
- the proxy selects a **routing bridge contract** (e.g. `0x0B47275E0Fe7D5054373778960c99FD24F59ff52`), which calls the permissions-management contract's **`ClaimTokens.claimTokens()`** at **`0xeD1afC8C4604958C2F38a3408FA63B32E737c428`**;
- `claimTokens()` transfers the user's tokens via `transferFrom` on a **caller-supplied token address with caller-supplied parameters** — the only restriction is that the caller is a routing proxy or bridge contract;
- **neither the proxy, nor the bridge, nor `ClaimTokens` validates the incoming data**.

The attacker therefore called the bridge's **`callBytes`** with data constructed by the routing proxy in which the "exchange contract" is `ClaimTokens` and the "redemption data" is a **`claimTokens(token, victim, attacker, amount)`** call — "the main reason for this attack is that Transit Swap does not strictly validate the data passed in by the user during token exchange, which results in an **arbitrary external call**". The `ClaimTokens` function then calls **`transferFrom(victim, attacker, amount)`** (selector `0x23b872dd`) on any ERC-20 whose victim had granted Transit an **unlimited approval** — "the attacker exploited this vulnerability in the arbitrary external call to steal tokens that were authorized by users".

**Loss:** ~$21M across all BSC/ETH users who had approved `ClaimTokens` (Rekt: "over 70% of the funds returned" after on-chain negotiation; a second exploiter front-ran some victim transactions to rescue funds); this PoC demonstrates one victim worth **6,312.86 BSC-USDT**. Attacker EOA `0x5f0b31AA37Bce387a8b21554a8360C6B8698FbEF` (contract `0x8CA8fD9C7641849A14CbF72FaF05c305B0c68a34`; live attacker `0x75F2…FD46` / `0xfa71…90b` per SlowMist). Bug class: **missing owner/`msg.sender` validation on a swap path that calls `transferFrom` — arbitrary-token arbitrary-amount pull from any user holding an allowance**. It became the template for the calldata-routing approval-drain family (SushiSwap RouteProcessor2, Socket, Li.Fi).

| Field | Value |
|---|---|
| Date | 1–2 October 2022 (BSC block **21,816,545**) |
| Chain / block | BSC, Ethereum, Polygon, Tron, Avalanche (PoC: BSC) |
| Vulnerable contract | Transit Swap router `0x8785bb8deAE13783b24D7aFE250d42eA7D7e9d72` (unverified) |
| Vulnerable helper | `ClaimTokens` `0xeD1afC8C4604958C2F38a3408FA63B32E737c428` — executes attacker-driven `transferFrom` |
| Bridge / aux contract | `0x0B47275E0Fe7D5054373778960c99FD24F59ff52` (intermediate hop in the cross-chain path) |
| Victim (PoC example) | `0x1aAe0303f795b6FCb185ea9526Aa0549963319Fc` — user with pre-existing BSC-USDT allowance to `ClaimTokens` |
| Attacker | EOA `0x5f0b31AA37Bce387a8b21554a8360C6B8698FbEF`; contract `0x8CA8fD9C7641849A14CbF72FaF05c305B0c68a34` |
| Attack tx | `0x181a7882aac0eab1036eedda25bc95a16e10f61b5df2e99d240a16c334b9b189` |
| Loss | **~$21M** total (SlowMist: >$23M); PoC shows 6,312.86 BSC-USDT from one victim |
| Bug class | Missing owner/`msg.sender` validation on a swap path that calls `transferFrom` — arbitrary-token pull from approved users |

## Sources (analysis articles)

1. **SlowMist** — *Cross-chain DEX Aggregator Transit Swap Hacked Analysis* — <https://slowmist.medium.com/cross-chain-dex-aggregator-transit-swap-hacked-analysis-74ba39c22020>
2. **Rekt** — *Transit Swap — REKT* — <https://rekt.news/transit-swap-rekt>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. SlowMist — "Cross-chain DEX Aggregator Transit Swap Hacked Analysis" (rewrite)

On **October 2, 2022**, an attack occurred on **Transit Swap**, a cross-chain DEX aggregator, resulting in the unauthorized transfer of user assets. SlowMist determined the amount stolen **exceeded $23 million** and pinpointed attackers `0x75F2…FD46` and `0xfa71…90b`.

1. When a user swaps at Transit Swap, they first pass through the **routing proxy contract** (`0x8785bb…`). Different routing **bridge** contracts are selected depending on the swap type. The bridge contract (`0x0B4727…`) calls the **`claimTokens`** function of the **permissions management contract** (`0xeD1afC…`), which transfers the tokens to be redeemed to the bridge contract. Therefore, before tokens can be exchanged, the user must authorize the permissions management contract.
2. `claimTokens` transfers funds by invoking `transferFrom` of the specified token contract. Its parameters are passed in by the upper-layer bridge contract and are **unrestricted**, except that the caller must be a routing proxy or bridge contract.
3. As a result, the attacker exploits the fact that **neither the routing proxy, the routing bridge, nor the permissions management contract checks the incoming data**. The bridge contract's **`callBytes`** function is invoked with data constructed by the routing proxy; `callBytes` parses the attacker's "exchange contract" (which is `ClaimTokens`) and "redemption data" (a call to `claimTokens`).

The main reason is that Transit Swap **does not strictly validate the data passed in by the user during token exchange, resulting in an arbitrary external call** — the attacker used it to steal tokens users had authorized.

---

## 2. Rekt — "Transit Swap — REKT" (rewrite)

Transit Swap lost **$21M** to a vulnerability in its swap contracts; cooperation between multiple security teams led to **70% of funds being returned**. The attack targeted **users directly** via a vulnerability in the use of `transferFrom()`: **any tokens approved for trading on Transit Swap could be transferred directly from users' wallets to the exploiter's address.** The first attack tx occurred just after 18:30 UTC and the attack lasted ~30 minutes before the loot was swapped to ETH and BNB. Exploiter address (ETH & BSC): `0x75f2aba6a44580d7be2c4e42885d4a1917bffd46`. Vulnerable contract (revoke approvals on both chains): `0xed1afc8c4604958c2f38a3408fa63b32e737c428`. The project's contracts are **unverified**; decompiling them revealed the root cause: **a controllable `transferFrom` external call** — `claimTokens` calls `transferFrom` (selector `0x23b872dd`) on an address with controllable address and parameters.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-TransitSwap_exp` forks BSC at block **21,816,545**:

- The PoC calls the bridge's `callBytes` with data the routing proxy builds from the attacker's input, targeting **`ClaimTokens.claimTokens()`** `0xeD1afC…c428` with an arbitrary token and `from = 0x1aAe0303…319Fc` (a user holding an unlimited BSC-USDT allowance): **6,312.86 BSC-USDT** pulled via `transferFrom(victim, attacker, amount)` (tx `0x181a7882…b189`).
- Live: ~$21M total (SlowMist >$23M), five chains; >70% returned.
- Registry notes: victim unverified; attacker `0x5f0b31AA…FbEF` / contract `0x8CA8fD9C…8a34`; bug class "missing owner/`msg.sender` validation on a swap path that calls `transferFrom`".
