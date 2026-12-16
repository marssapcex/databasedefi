# 2022-03 — Auctus ACOWriter: the beta writer contract trusts an attacker-supplied `acoToken` and arbitrary `exchangeAddress`/`exchangeData`

**Incident summary:** **Auctus** is an on-chain options protocol (ACO: Auctus Call Options). One of its old **beta contracts**, **`ACOWriter`** (`0xE7597F774fD0a15A617894dc39d45A28B97AFa4f`), writes/settles options and forwards the exercise proceeds. Its `write(...)` path takes the **`acoToken`** address and the **`exchangeAddress`** from the caller: it calls the supplied token's `collateral()`, `strikeAsset()`, `mint(...)`, `balanceOf`, `approve` and `transfer`, and then performs a **low-level call** to the attacker-chosen `exchangeAddress` with the attacker-chosen `exchangeData`. There is **no validation** that `acoToken` is a genuine ACO token and **no whitelist** on the exchange target. An attacker can therefore supply a malicious `acoToken` (whose `collateral()` etc. point to real assets held by the protocol) and a malicious exchange, making the writer execute an arbitrary external call while holding real tokens. Auctus announced the issue on **28–29 March 2022** and told all users who had ever approved the contract to **revoke their approvals** (via revoke.cash, searching `0xE7597F…AFa4f`) and not to move approved tokens into any wallet before revoking. The registry PoC (fork block **14,460,635**) reproduces the drain of **~$682K USDC** out of the ACO protocol's collateral/escrow holder (`0xCB32…993B`) using the **0x ERC20Proxy** `0x95E6F48254609A6ee006F7D493c8e5fB97094ceF` path.

| Field | Value |
|---|---|
| Date | Reported 28–29 March 2022; fork block **14,460,635** |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ACOWriter` — `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f` |
| Legit path contract | 0x ERC20Proxy — `0x95E6F48254609A6ee006F7D493c8e5fB97094ceF` |
| Attacker | the test contract (anyone); drain target: ACO collateral/escrow holder `0xCB32…993B` |
| Loss | **~$682K USDC** pulled from the ACO protocol's collateral/escrow holder |
| Bug class | Untrusted input + missing validation — `ACOWriter.write` accepts an arbitrary `acoToken` (trusts `collateral()`/`strikeAsset()`/`mint*`/`balanceOf`/`approve`/`transfer`) and attacker-controlled `exchangeAddress` + raw `exchangeData` for a low-level call |

## Sources (analysis articles)

1. **Auctus (Vinicius Melo)** — *Action Required: Critical Vulnerability*, 29 March 2022 — <https://blog.auctus.org/action-required-critical-vulnerability-3d448d4d0dcb>

> The section below is a full English rewrite of the notice (facts, figures and addresses preserved; wording are our own). The original at the link above is the authoritative text.

---

## 1. Auctus — "Action Required: Critical Vulnerability" (rewrite)

Auctus informed users that it was informed about a **security vulnerability in one of its old beta contracts: `ACOWriter` — `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f`**. Users who have ever approved this contract should **revoke it**. Please **do not** transfer any approved tokens to your wallet before revoking the approvals.

**How to revoke:**
1. Go to <https://revoke.cash/>.
2. Connect your wallet.
3. Check "Include unregistered tokens" and "Include zero balances".
4. Search for `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f` to see if there are any approvals.
5. If there are, revoke the approval.

For any questions, contact the team at contact@auctus.org.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Auctus_exp` replays the flaw on a mainnet fork at block **14,460,635**:

- `ACOWriter` `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f` is invoked with an **attacker-supplied `acoToken`** and attacker-chosen **`exchangeAddress`/`exchangeData`**; because the writer trusts the supplied token's getters (`collateral()`, `strikeAsset()`) and performs a low-level call to the supplied exchange, it executes arbitrary calldata while the protocol's real collateral is in reach.
- The PoC drains **~$682K USDC** from the ACO protocol's collateral/escrow holder (`0xCB32…993B`); the legit reference contract is the 0x **ERC20Proxy** `0x95E6F48254609A6ee006F7D493c8e5fB97094ceF`.
- Registry notes: attacker = the test contract (anyone could call); the Auctus notice (28–29 March 2022) is the public incident disclosure and asks all historical approvers to revoke.
