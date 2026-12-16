# 2025-06 — FixedTokenBSwap (ETH): the swap takes an **attacker-supplied `path`** and validates the input currency with a **token whose `transferFrom` is a fake no-op** — sidestep the price check and pull the contract's fixed 10 RTV per call: 500 RTV (~$2.2K headline)

**Incident summary:** `FixedTokenBSwap` (`0x746b3d7E9953cDaa8C4d4Fd3ee24fE133f459F32`, Ethereum, **2025-06**) pays out a **fixed 10 RTV** per swap and checks the on-chain price of the token the caller supplies. The flow is manipulated by two attacker-controlled inputs: (1) the caller picks the **`path`** passed to the swap, so it can supply a token whose value is inflated or attacker-controlled; (2) the input-currency check is satisfied by an **attacker-deployed token whose `transferFrom` succeeds without actually transferring value** (a fake-token no-op) — bypassing the price check entirely. Result: the contract releases its fixed 10 RTV reward repeatedly. Bugs: incorrect price calculation / price-manipulation oracle / missing validation.

Attack (Ethereum mainnet, block **22,710,987**, **2025-06**, tx `0x5db22f0edc1a9eda5343573da27dd2168c8a36a7f948401db76e22ba1fab71ea`; attacker EOA `0x5FF8645BbC6c8B4390aA228A3e8bf08240F333b4`, contract `0xDc1d6a8c90735eABa3d34395B9FFe160E1daAc02`):
1. deploys a fake token whose `transferFrom` returns true without moving value;
2. calls the swap with a `path`/token that passes the price check but costs nothing;
3. repeats the call to extract the fixed 10 RTV each time — **500 RTV drained** from the swap contract (~2,203.63 USD headline; ~1,617 USD realized after partial resale, plus 10 RTV kept).

**Loss: 500 RTV (~$2,203.63 headline).** Bug class: **attacker-supplied `path` + fake-token `transferFrom` bypass the on-chain price check**.

| Field | Value |
|---|---|
| Date | 2025-06 (block **22,710,987**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `FixedTokenBSwap` `0x746b3d7E9953cDaa8C4d4Fd3ee24fE133f459F32` |
| Attacker | EOA `0x5FF8645B…33b4` / contract `0xDc1d6a8c…Ac02` |
| Attack tx | `0x5db22f0edc1a9eda5343573da27dd2168c8a36a7f948401db76e22ba1fab71ea` |
| Loss | **500 RTV (~$2,203.63)** |
| Bug class | Fake token + path bypass |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-FixedTokenBSwap_exp/FixedTokenBSwap_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "FixedTokenBSwap_exp" (rewrite)

Fake `transferFrom` token → crafted `path` passes price check → fixed 10 RTV per call → 500 RTV.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-FixedTokenBSwap_exp` forks Ethereum at block **22,710,987**:

- PoC: 500 RTV drained (~$2,203.63 headline; ~$1,617 realized) (tx `0x5db22f0e…71ea`).
- Registry notes: classes `vuln/logic/price-calculation · vuln/oracle/price-manipulation · vuln/logic/missing-validation`.
