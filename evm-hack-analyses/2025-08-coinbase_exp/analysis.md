# 2025-08 — Coinbase fee account vs 0x Settler (ETH): a Coinbase fee receiver had given **unlimited ERC-20 approvals to the 0x Settler**, whose `BASIC` action lets anyone make it perform an arbitrary call as itself — one `execute()` with `ANDY.transferFrom(victim, attacker, balance)` drained 105,493.58 ANDY (~$300K across tokens)

**Incident summary:** The 0x **Settler** (`0xDf31A70a21A1931e02033dBBa7DEaCe6c45cfd0f`, "MainnetSettler" / MainnetTakerSubmitted, Ethereum, v0.8.25, optimizer 2000 runs) is 0x Protocol's swap executor: `execute(AllowedSlippage, bytes[] actions, bytes32)` decodes a list of actions (`UNISWAPV3`, `UNISWAPV2`, `RFQ`, `BASIC`, …) and dispatches each. It is designed on the assumption that the Settler **never holds standing ERC-20 approvals** (funds flow via single-tx Permit2 permits), which is what makes its **`BASIC` action (selector `0x38c9c147`) — a raw external call to any address — harmless**. A **Coinbase fee-receiver account** (`0x382fFCe2287252F930E1C8DC9328dac5BF282bA1`) broke that assumption by **approving the Settler for unlimited amounts of several ERC-20s** — turning the Settler into a **confused deputy** with a live unlimited allowance that anyone can direct (unsafe external call / missing check / confused deputy).

Attack (Ethereum mainnet, block **23,134,257** (forked at 23,134,256), **Aug-13-2025**, tx `0x33b2cb5bc3c0ccb97f0cc21e231ecb6457df242710dfce8d1b68935f0e05773b`; attacker EOA `0xC31a49D1c4C652aF57cEFDeF248f3c55b801c649`, contract `0xF0D539955974b248d763D60C3663eF272dfC6971`):
1. calls the Settler's `execute()` with a single **`BASIC`** action whose payload is `ANDY.transferFrom(coinbaseFeeAccount, attacker, balance)` (`ANDY` = `0x68BbEd6A47194EFf1CF514B50Ea91895597fc91E`);
2. the Settler forwards the call; ANDY sees its approved spender calling `transferFrom` and moves **105,493.58 ANDY** to the attacker;
3. no signature, no flash loan, no price manipulation — one call. The full incident (~$300K) repeated the same pattern across every over-approved token.

**Loss: ~$300,000 total (PoC leg: 105,493.58 ANDY).** Bug class: **confused deputy / dangling token approval to a contract that lets anyone trigger arbitrary calls**.

| Field | Value |
|---|---|
| Date | Aug-13-2025 (block **23,134,257**) |
| Chain / block | Ethereum mainnet |
| Enabler contract | 0x MainnetSettler `0xDf31A70a21A1931e02033dBBa7DEaCe6c45cfd0f` (v0.8.25) |
| Actual root cause | Coinbase fee receiver `0x382fFCe2287252F930E1C8DC9328dac5BF282bA1` granted unlimited ERC-20 approvals to the Settler |
| Drained token (PoC) | ANDY `0x68BbEd6A47194EFf1CF514B50Ea91895597fc91E` |
| Attacker | EOA `0xC31a49D1…c649` / contract `0xF0D53995…6971` |
| Attack tx | `0x33b2cb5bc3c0ccb97f0cc21e231ecb6457df242710dfce8d1b68935f0e05773b` |
| Loss | **~$300,000 total; 105,493.58 ANDY in the PoC leg** |
| Bug class | Confused deputy / dangling approval |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-coinbase_exp/coinbase_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "coinbase_exp" (rewrite)

Coinbase fee account over-approved the 0x Settler → anyone calls `execute` with `BASIC` = `ANDY.transferFrom(feeAccount, attacker, balance)` → 105,493.58 ANDY; ~$300K across tokens.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-coinbase_exp` forks Ethereum at block **23,134,256**:

- PoC: **105,493.58 ANDY** drained (tx `0x33b2cb5b…773b`); incident ~$300K.
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/logic/missing-check`.
