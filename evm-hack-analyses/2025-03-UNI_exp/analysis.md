# 2025-03 — SamPrisonman (SBF) (ETH): `_transfer` sets `_balances[sender] = result − amount` where `result` comes from an external call to a **hidden logic contract** — no relation to the sender's prior balance, no underflow protection: `pair.skim(pair)` self-transfers SBF and **writes the pair's balance to 0**, send 1 wei, `sync()`, sell: 6.5793 WETH

**Incident summary:** **`SamPrisonman`** (SBF token, `0xdDF309b8161aca09eA6bBF30Dd7cbD6c474FF700`, Ethereum, Solidity v0.8.27, optimizer 200; supply 1,000,000,000e18, lines 214-217; `openTrade()` 144-158 creates the pair) is a vanilla-looking OZ ERC20 whose constructor writes three obfuscated values into raw storage slots `0x50`, `0x51`, `0x52` via inline assembly (slot `0x52` = XOR of the other two; 88-92) — `0x52` points at a **hidden, unverified "logic" contract** `0x7911425808e57b110D2451aB67B6980f9cA9D370` (also pinged as "primer" `0xaCa4263fFddA9E60C7260AAbA08c2b8F80D63cB1` with selector `0x4f49cd31`). Its `_transfer` does not decrement the sender's balance normally: it makes an external `call` to that logic contract and writes **`_balances[sender] = result − amount`** (SamPrisonman.sol:168-179, 188) — the sender's resulting balance is whatever the off-chain-controlled logic contract decides, with **no relation to the actual prior balance and no underflow protection** — a honeypot/malicious-token backdoor that breaks the AMM `x·y=k` invariant. (Note: the same helper address `0xaCa4263f…` appears in the 2025-03 `SBRToken_exp` exploit the same week.)

Attack (Ethereum mainnet, block **21,992,033**, **March 2025**, tx `0x6c8aed8d0eab29416cd335038cd5ee68c5e27bfb001c9eac7fc14c7075ed4420`; attacker EOA `0x97d8170e04771826A31C4c9B81E9f9191a1C8613`, contract `0x2901c8b8E6d9F2c9F848987DeD74B776Ab1f973E`; SBF/WETH pair `0x76EA342BC038d665e8a116392c82552D2605edA1`, token0 = WETH):
1. buys a dust amount of SBF so it holds 91,855,277,956 SBF;
2. calls **`pair.skim(pair)`** — the pair self-transfers SBF, which runs the backdoor logic and **writes the pair's SBF balance to 0**;
3. calls `SBF.transfer(pair, 1)` — the backdoor now writes the pair's SBF balance to 1;
4. calls `pair.sync()` — `reserve1 (SBF) = 1`, `reserve0 (WETH)` stays at **6.5793 WETH**;
5. sells 91,855,277,955 SBF into the degenerate pool: **≈ +6.5793 ETH (~$14K)**.

**Loss: ~$14K (6.5793 WETH).** Bug class: **honeypot / malicious-token bug: external-call-controlled balance write that bypasses underflow and lets the token delete a holder's balance, breaking the AMM `x·y = k` invariant**.

| Field | Value |
|---|---|
| Date | March 2025 (block **21,992,033**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SamPrisonman` `0xdDF309b8161aca09eA6bBF30Dd7cbD6c474FF700` (v0.8.27) |
| Hidden logic | `0x7911425808e57b110D2451aB67B6980f9cA9D370` (unverified) |
| Victim pool | SBF/WETH pair `0x76EA342BC038d665e8a116392c82552D2605edA1` |
| Attacker | EOA `0x97d8170e…8613` / contract `0x2901c8b8…973E` |
| Attack tx | `0x6c8aed8d0eab29416cd335038cd5ee68c5e27bfb001c9eac7fc14c7075ed4420` |
| Loss | **≈ +6.5793 ETH (~$14K)** |
| Bug class | Backdoor balance write + skim/sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-UNI_exp/UNI_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "UNI_exp" (rewrite)

`skim(pair)` zeroes pair SBF via backdoor → send 1 wei → `sync()` → sell 91.8e9 SBF → 6.5793 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-UNI_exp` forks Ethereum at block **21,992,033**:

- PoC: **≈ +6.5793 ETH (~$14K)** (tx `0x6c8aed8d…4420`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/oracle/price-manipulation`.
