# 2022-02 — TecraSpace (TCR): `burnFrom` has the allowance keys swapped, so approving the pool lets you burn the pool's tokens and drain its USDT

**Incident summary:** **TecraSpace**'s ERC-20 token **TCR** (`TcrToken`, `0xE38B72d6595FD3885d1D2F770aa23E94757F91a1`, a fork of a template/OZ-style ERC-20 with a `burnFrom` extension) implements `burnFrom(address from, uint256 amount)`, but the allowance check indexes the mapping with **swapped keys**: `_allowances[msg.sender][from]` instead of the correct `_allowances[from][msg.sender]`. The consequence is symmetric to the infamous REKT "burnFrom" bug: by **approving the victim** (here, the **TCR/USDT Uniswap V2 pair** `0x420725A69E79EEffB000F98Ccd78a52369b6C5d4`) — an act anyone can do — the attacker makes `_allowances[msg.sender][pool]` (i.e. `allowance(attacker → pool)`) large, which the buggy `burnFrom` reads as the pool's allowance to the attacker. The attacker then called **`burnFrom(pool, poolBalance - 1)`**, destroying almost all TCR held by the pool, leaving the pair with a token dust balance and a full USDT balance. In an AMM pair (x·y = k), burning almost all of one side makes that token **extremely scarce**, so the attacker could sell a tiny amount of TCR they had bought beforehand for nearly all the USDT in the pool. On **5 February 2022** an attacker contract `0x6653d9bcbc28fc5a2f5fb5650af8f2b2e1695a15` (EOA `0xb19b7f59c08ea447f82b587c058ecbf5fde9c299`) did exactly this at block **14,139,081** — draining **639,222 USDT (~$639K)**. The registry PoC reproduces the attack; the bug is identical in shape to the "REKT token burnFrom" sample and the 2023 DeusDao exploit.

| Field | Value |
|---|---|
| Date | 5 February 2022 (fork block **14,139,081** — earlier than some listings) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TcrToken` (TCR) — `0xE38B72d6595FD3885d1D2F770aa23E94757F91a1` |
| Victim pool | TCR/USDT Uniswap V2 pair — `0x420725A69E79EEffB000F98Ccd78a52369b6C5d4` |
| Attacker | EOA `0xb19b7f59c08ea447f82b587c058ecbf5fde9c299`; contract `0x6653d9bcbc28fc5a2f5fb5650af8f2b2e1695a15` |
| Attack tx | `0x81e9918e248d14d78ff7b697355fd9f456c6d7881486ed14fdfb69db16631154` |
| Loss | **639,222 USDT (~$639K)** drained from the TCR/USDT pair |
| Bug class | Logic flaw — `burnFrom` indexes the allowance mapping with swapped keys (`_allowances[msg.sender][from]` instead of `_allowances[from][msg.sender]`), so an attacker who *approved the pool* can burn the pool's tokens |

## Sources (analysis articles)

1. **PeckShield** — *@TecraSpace exploited* alert, 5 February 2022 — <https://x.com/peckshield/status/1489937339993575424>
2. **REKT / yuliyu123 — "Sample Vulnerability Report" (burnt REKT / burnFrom bug, same class)** — <https://gist.github.com/yuliyu123/70fd7b5b8655252ad3a610a0df2f2f60>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. PeckShield — alert (rewrite)

PeckShield flagged on **5 February 2022** that the token **TecraSpace (TCR)** had been exploited: the attacker was able to drain a Uniswap V2 **TCR/USDT** pool (`0x420725A69E79EEffB000F98Ccd78a52369b6C5d4`) by abusing the token's **`burnFrom`** logic, walking away with roughly **639,222 USDT (~$639K)**. The root cause: the `burnFrom` implementation checks the allowance in the wrong direction (`_allowances[msg.sender][from]` where the ERC-20 convention is `_allowances[from][msg.sender]`), so a caller who merely **approves the pool** gets an artificial "allowance" to burn the pool's own TCR balance. Once nearly all TCR in the pair is burned, the pair's invariant can be satisfied with a tiny amount of TCR, letting the attacker swap the scarce remaining TCR for the pool's USDT.

---

## 2. REKT / yuliyu123 — "Sample Vulnerability Report" (rewrite)

This is a public write-up of the **same bug class** ("burnt REKT"). Almost all USDC liquidity in the REKT/USDC Uniswap pool can be stolen due to an **authorization issue with `burnFrom()`** on the REKT token. Currently REKT and USDC are fairly priced in the pool: if there were suddenly very little REKT in the pool but the same amount of USDC, then very little REKT would buy a lot of USDC. The `burnFrom()` function in the token contract has a bug in the `_allowances` check — the sender and from arguments are in the incorrect order:

```solidity
function burnFrom(address from, uint256 amount) external {
    require(_allowances[msg.sender][from] >= amount);
    require(_balances[from] >= amount);
    _approve(msg.sender, from, _allowances[msg.sender][from] - amount);
    _burn(from, amount);
}
```

You will notice that the `from` mapping key is in a different place when compared with the correct check used by `transferFrom()`:

```solidity
require(_allowances[from][spender] >= amount);
```

Because the parameters are switched, anyone can burn another address's tokens by allowing that address to spend their tokens. This lets the attacker burn almost all REKT tokens from the Uniswap pool and then swap for almost all the USDC in the pool. The PoC (Brownie):
1. `rekt.approve(rekt_usdc_pool, 1e70)` — anyone can approve the victim pool; the buggy mapping then reads it as the pool's allowance to the attacker.
2. `uniswap_router.swapExactETHForTokens(...[weth, rekt]...)` — the attacker purchases a small amount of REKT.
3. `pool_balance = rekt.balanceOf(rekt_usdc_pool); rekt.burnFrom(rekt_usdc_pool, pool_balance - 1)` — burn almost all of the pool's REKT.
4. Swap the attacker's now-scarce REKT for the pool's USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-02-TecraSpace_exp` replays the attack at block **14,139,081**:

- The attacker contract approves the TCR/USDT pair, calls `burnFrom(pair, pairTCRBalance - 1)` to destroy almost all TCR held by the pool, then swaps a tiny amount of TCR for the pool's USDT — net **639,222 USDT (~$639K)**.
- Addresses: TCR token `0xE38B72d6595FD3885d1D2F770aa23E94757F91a1`; pair `0x420725A69E79EEffB000F98Ccd78a52369b6C5d4`; attacker EOA `0xb19b7f59c08ea447f82b587c058ecbf5fde9c299`; contract `0x6653d9bcbc28fc5a2f5fb5650af8f2b2e1695a15`; tx `0x81e9918e…1154`.
- The identical bug class appears in the REKT/USDC sample report and in the later DeusDao exploit (May 2023); the correct fix is `require(_allowances[from][msg.sender] >= amount)` (and updating `_approve(from, msg.sender, allowance - amount)`).
