# 2022-12 — MEV bot 0x28d9: called as a DODO flash-loan callback receiver with attacker-controlled `assetTo` + `data`, the bot swaps the loaned 16.78M USDT to USDC and sends the USDC to the attacker while repaying with its own USDT — 2,670.98 USDC gone per tx

**Incident summary:** The victim is an **MEV/arbitrage bot `0x28d949Fdfb5d9ea6B604fA6FEe3D6548ea779F17`** (private, non-verified) that holds ~2.67M USDT and is designed to act as a **DODO flash-loan callback receiver**. When a DODO pool calls `IDODOCallee.DSPFlashLoanCall` on the bot, the bot runs its internal arbitrage routine — swaps the flash-borrowed quote (USDT) into base (USDC) via `DSP.sellBaseToken`, sends the proceeds to a recipient decoded from the caller-supplied `data`, and finally repays the flash loan in the original quote token. The fatal flaw: **both the flash-loan `assetTo` and the callback `data` are fully attacker-controlled**.

Attack (Ethereum mainnet, block **16,157,843**, 11 December 2022, tx `0x313d23bdd9277717e3088f32c976479c09d4b8a94d5d94deb835d157fd0850ce`; attacker EOA `0xb61e7f192a9ad5d11e2452f53d0ddf91b58239dc`, attacker contract `0x0757d02596ef9840048def00eeb8e0f3862cc7ca`; DODO V2 StablePool DSP USDC/USDT `0x3058EF90929cb8180174D74C507176ccA6835D73`, proxy, impl `0xC9f93163c99695c6526b799EbcA2207Fdf7D61aD`): the PoC calls

```solidity
DODO.flashLoan(0, 16_777_120, MevBot_addr, data);
// where data = abi.encode(address(this), 16_777_120 * 110 / 100, 0, 0);
```

- `assetTo = MevBot_addr` ⇒ the 16,777,120 USDT loaned by the DSP is delivered to the **victim bot**;
- the DSP then invokes `MevBot.DSPFlashLoanCall(...)` with the attacker's `data`;
- inside the callback the bot treats `data` as a legitimate swap request whose **first field is the recipient** (`address(this)` = the attacker contract), performs `sellBaseToken` converting the loaned USDT into **16,777,104 USDC**, sends **that USDC to the attacker**, and repays the flash loan with the bot's *own* USDT.

The bot's own USDT pays down the loan; the recipient of the USDC is the attacker. Repeating the loop stacked **~2,670.98 USDC** of losses on the bot (drained 16.78M USDT-equivalent per round over 160 rounds). **Loss: ~2,670.98 USDC (2,670,984,488 µUSDC) — the victim's entire USDC-side proceeds.** Bug class: **flash-loan callback hijack — attacker-controlled `assetTo` + attacker-controlled `data` lets the attacker become the *beneficiary* of the victim bot's own swap logic, turning the bot into an oracle that buys USDC for the attacker using the bot's USDT**.

| Field | Value |
|---|---|
| Date | Dec 11, 2022 (block **16,157,843**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV bot `0x28d949Fdfb5d9ea6B604fA6FEe3D6548ea779F17` (private) — DODO callback receiver |
| Attack venue / pool | DODO V2 StablePool DSP (USDC/USDT) `0x3058EF90929cb8180174D74C507176ccA6835D73` (proxy), impl `0xC9f93163c99695c6526b799EbcA2207Fdf7D61aD` |
| Attacker EOA | `0xb61e7f192a9ad5d11e2452f53d0ddf91b58239dc` |
| Attacker contract | `0x0757d02596ef9840048def00eeb8e0f3862cc7ca` |
| Attack tx | `0x313d23bdd9277717e3088f32c976479c09d4b8a94d5d94deb835d157fd0850ce` |
| Loss | **~2,670.98 USDC** (16.78M USDT eq./round) |
| Bug class | Flash-loan callback hijack — attacker-controlled `assetTo`/`data` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MEVbot_0x28d9_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MEVbot_0x28d9_exp" (rewrite)

The victim MEV bot `0x28d9` holds ~2.67M USDT and acts as a DODO flash-loan callback receiver. On `DSPFlashLoanCall`, it swaps the borrowed USDT → USDC via `DSP.sellBaseToken`, sends proceeds to the recipient decoded from caller-supplied `data`, and repays in USDT. Both `assetTo` and `data` are attacker-controlled: `flashLoan(0, 16,777,120, MevBot, abi.encode(address(this), 16,777,120*110/100, 0, 0))` delivers 16,777,120 USDT to the bot, whose callback converts it to 16,777,104 USDC, sends it to the attacker, and repays using the bot's own USDT. Repeating drains ~2,670.98 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-MEVbot_0x28d9_exp` forks Ethereum at block **16,157,843**:

- PoC: `DODO.flashLoan(0, 16_777_120, bot, data)` → bot sells 16,777,120 USDT → 16,777,104 USDC to attacker → bot repays with its own USDT → **~2,670.98 USDC** loss (tx `0x313d23bd…50ce`).
- Registry notes: DODO DSP v0.6.9 optimizer 200 runs; bug class "flash-loan callback hijack — attacker-controlled `assetTo` + attacker-controlled `data`".
