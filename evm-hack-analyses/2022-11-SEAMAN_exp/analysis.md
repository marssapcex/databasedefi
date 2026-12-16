# 2022-11 — SEAMAN: a 1-wei transfer to the pair forces the token's tax-swap along `SEAMAN → USDT → GVC`, pumping a thin USDT/GVC pool — 20 forced buys lift 485,907.72 GVC to 507,781.78 USDT (+7,781.78)

**Incident summary:** **`SEAMAN`** (`0x6bc9b4976ba6f8C9574326375204eE469993D038`, Solidity v0.8.15, optimizer 200 runs) is a "tax + dividend" token. Whenever **anything** is transferred *to* its **SEAMAN/USDT** PancakeSwap pair `0x6637914482670f91F43025802b6755F27050b0a6`, its `_transfer` hook fires **`swapAndLiquifyV3()`** and **`swapAndLiquifyV1()`** — which take the SEAMAN the contract accumulated from prior trading taxes and **sell it along the hard-coded path `SEAMAN → USDT → GVC`** (`swapTokensFor`), so the contract is **forced to buy GVC** (`0xDB95FBc5532eEb43DeEd56c8dc050c930e31017e`, v0.5.17) in a thin **USDT/GVC pool** `0x84D26aD5f7d12Ae783fee433fD0D2b2B1A7e9260` and keep the GVC as a "holder dividend". The fatal property: this expensive, market-moving swap is triggerable by a **1-wei transfer to the pair, by anyone, as many times as they want**, and it always pushes the USDT/GVC pool in the same direction (buying GVC, raising GVC's price).

Attack (BSC, block **23,467,515**, 28 November 2022, tx `0x6f1af27d08b10caa7e96ec3d580bf39e29fd5ece00abda7d8955715403bf34a8`; DODO DPP flash loan `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` of 800,000 USDT):
1. **buys 485,907.72 GVC with 500,000 USDT** in the USDT/GVC pool (price ≈ 1.029 USDT/GVC);
2. sends **1 wei SEAMAN to the pair 20 times** — each transfer forces the SEAMAN contract to dump its ~9.48M SEAMAN tax balance into `SEAMAN→USDT→GVC`, repeatedly **buying GVC** and ratcheting the USDT/GVC price up (USDT reserve 619,307 → 627,893; GVC reserve 116,235 → 114,650);
3. **sells the 485,907.72 GVC back** for **507,781.78 USDT** at the inflated price;
4. repays the 800,000 USDT flash loan, **+7,781.78 USDT**.

The protocol's own forced buying is the pump; the attacker is the only one positioned to sell into it. **Loss: ~$7,782 — 7,781.78 USDT net profit (BSC-USDT).** Bug class: **forced/attacker-triggered tax-swap routed through a manipulable AMM pool → price manipulation**.

| Field | Value |
|---|---|
| Date | 28 November 2022 (block **23,467,515**) |
| Chain / block | BSC |
| Vulnerable contract | `SEAMAN` `0x6bc9b4976ba6f8C9574326375204eE469993D038` (v0.8.15, optimizer 200) — forced tax-swap to GVC |
| Co-conspirator token | `GVC` (Great Voyage Coin) `0xDB95FBc5532eEb43DeEd56c8dc050c930e31017e` (v0.5.17) |
| Manipulated pool | USDT/GVC PancakePair `0x84D26aD5f7d12Ae783fee433fD0D2b2B1A7e9260` |
| Trigger pool | SEAMAN/USDT PancakePair `0x6637914482670f91F43025802b6755F27050b0a6` |
| Flash-loan source | DODO DPP `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` (800,000 USDT) |
| Attacker | PoC harness `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x6f1af27d08b10caa7e96ec3d580bf39e29fd5ece00abda7d8955715403bf34a8` |
| Loss | **~$7,782 — 7,781.78 USDT** net |
| Bug class | Forced tax-swap routed through a manipulable AMM pool → price manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SEAMAN_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SEAMAN_exp" (rewrite)

`SEAMAN` is a "tax + dividend" token. Whenever anything is transferred *to* its SEAMAN/USDT pair, its `_transfer` hook fires `swapAndLiquifyV3()` and `swapAndLiquifyV1()`. Those take the SEAMAN accumulated from trading taxes and **sell it along the hard-coded path `SEAMAN → USDT → GVC`**, i.e. the contract is forced to **buy GVC** in a thin USDT/GVC pool. This swap is triggerable by a **1-wei transfer to the pair**, by anyone, as many times as they want, and always pushes the pool in the same direction.

1. Flash-borrow 800,000 USDT from DODO.
2. Buy a dust amount of SEAMAN.
3. **Front-run**: buy 485,907.72 GVC with 500,000 USDT in the USDT/GVC pool (≈1.029 USDT/GVC).
4. Send **1 wei SEAMAN to the pair 20×** — each forces the SEAMAN contract to dump its ~9.48M tax balance into `SEAMAN→USDT→GVC`, ratcheting the USDT/GVC price (USDT 619,307 → 627,893; GVC 116,235 → 114,650).
5. Sell the 485,907.72 GVC for **507,781.78 USDT**.
6. Repay the flash loan: **+7,781.78 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-SEAMAN_exp` forks BSC at block **23,467,515**:

- PoC: DODO DPP 800,000 USDT flash loan → buy 485,907.72 GVC → 20× 1-wei SEAMAN transfer to pair `0x6637…b0a6` forcing `SEAMAN→USDT→GVC` swaps → sell GVC for **507,781.78 USDT** → repay → **+7,781.78 USDT** (tx `0x6f1af27d…34a8`).
- Registry notes: SEAMAN v0.8.15 optimizer 200, GVC v0.5.17; bug class "forced/attacker-triggered tax-swap routed through a manipulable AMM pool → price manipulation".
