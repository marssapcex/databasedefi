# 2024-09 — PESTO (ETH): a sell into the V2 pair triggers the contract's auto-swap whenever **its own PESTO balance** exceeds a hard-coded `_taxSwapThreshold` (4.2e18) — a balance anyone can top up with a direct transfer — so the attacker arms a fixed 4.2 PESTO dump into the already-depressed pool, then buys the flash principal back cheap: 0.5039 ETH

**Incident summary:** `PestoTheBabyKingPenguin` (`0xE81C4A73bfDdb1dDADF7d64734061bE58d4c0b4C`, Ethereum, Solidity v0.8.23, optimizer 200) is a stock "stealth-launch meme tax token" (9 decimals, 420.69B supply): wallet-to-wallet transfers are taxed 70% (`_transferTax`) and the tax accumulates **inside the token contract's own balance** (`_balances[address(this)] += taxAmount`, PestoTheBabyKingPenguin.sol:259-262). On any **sell into the Uniswap-V2 pair** (`0xBc6a213cbB34424670548eF4B3388f5FDBd07992`), `_transfer` checks whether the contract's own PESTO balance has grown past `_taxSwapThreshold` (4.2 × 10¹⁸); if so it **swaps that accumulated balance to ETH right then, inside the user's transaction**, selling into the *same* PESTO/WETH V2 pool (243-256). The attacker controls both the **timing** (balance top-up by plain transfer) and the **price** (the pool state they just created) of that contract-side dump.

Attack (Ethereum mainnet, block **20,811,949** (fork **20,811,948**), **2024-09-23**, tx `0x3d5b4a0d560e8dd750239b578e2b85921b523835b644714dc239a2db70cf067c`; attacker EOA `0x7248939f65bdd23Aab9eaaB1bc4A4F909567486e`, contract `0xBdb0bc0941BA81672593Cd8B3F9281789F2754D1`; flash source V3 WETH/PESTO 1% pool `0x03D93835F5cE4dD7F0EAAb019b33050939c722b1`):
1. **flash-borrows 18.9065 PESTO**;
2. **sells 13.385 PESTO** into the V2 pool (price down; leaves exactly 2× threshold);
3. **tops up the contract** with 1.3211 PESTO sent directly to the token address — self-balance 2.8789 → **4.2e18 + 2**, just past threshold;
4. **sells the remaining 4.2 PESTO** — the contract fires its **auto-swap**, dumping its own 4.2 PESTO into the depressed pool (ETH goes to the tax wallet);
5. **buys back 19.0956 PESTO** (principal + fee) cheap for 6.6284 WETH; repsys flash, **withdraws 0.5278 WETH**, 0.5039 ETH forwarded to attacker EOA (~$1.3–1.4K).

**Loss: ~0.5039 ETH (~$1.3–1.4K).** Bug class: **price manipulation via attacker-triggered on-transfer auto-swap of accumulated tax into a thin AMM pool**.

| Field | Value |
|---|---|
| Date | 2024-09-23 (block **20,811,949**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PestoTheBabyKingPenguin` `0xE81C4A73bfDdb1dDADF7d64734061bE58d4c0b4C` (v0.8.23) |
| Victim pool | PESTO/WETH V2 pair `0xBc6a213cbB34424670548eF4B3388f5FDBd07992` |
| Flash source | V3 WETH/PESTO 1% pool `0x03D93835F5cE4dD7F0EAAb019b33050939c722b1` |
| Attacker | EOA `0x7248939f…486e` / contract `0xBdb0bc09…54D1` |
| Attack tx | `0x3d5b4a0d560e8dd750239b578e2b85921b523835b644714dc239a2db70cf067c` |
| Loss | **0.5039 ETH (~$1.3K)** |
| Bug class | Tax auto-swap self-sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PestoToken_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PestoToken_exp" (rewrite)

Flash PESTO → dump part → top contract self-balance past threshold → sell triggers 4.2 PESTO auto-dump → buy back cheap.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-PestoToken_exp` forks Ethereum at block **20,811,948**:

- PoC: 18.9065 PESTO flash; subtotal 7.1563 WETH; remaining 0.5278 WETH; **0.5039 ETH** to EOA (tx `0x3d5b4a0d…067c`).
- Registry notes: classes `vuln/defi/sandwich-attack · vuln/oracle/spot-price`.
