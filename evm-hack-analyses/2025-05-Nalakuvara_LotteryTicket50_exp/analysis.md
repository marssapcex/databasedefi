# 2025-05 — Nalakuvara / LotteryTicketSwap50 (Base): `DestructionOfLotteryTickets()` pays a **fixed 994 USDC per call** by force-removing LP whose amount is computed from the pool's **current, manipulable reserves** — flash-skew the NATA/USDC pair, redeem 130× for 129,220 USDC while the pool pays for it: +105,470 USDC

**Incident summary:** `LotteryTicketSwap50` (`0x172119155a48DE766B126de95c2cb331D3A5c7C2`, Base, v0.8.20, optimizer 999,999) is a small "lottery" front-end glued to the NATA/USDC custom V2-style AMM (`0xaDcaaB077f636d74fd50FDa7f44ad41e20A21FEE`, router `0x09923035c264940b5db3682e8aF5D2499Ee6Eb40`): `transferToken(amount)` (:903-962) takes USDC in multiples of `MIN_DEPOSIT = 50 USDC` and mints `(amount / 50e6) * 1e6` ticket-units of `LotteryTicket50` (`0xF9260Bb78d16286270e123642ca3DE1F2289783b`, 6 dec), swapping half to NATA; `DestructionOfLotteryTickets(_amountTickets)` (:966-1035) burns tickets and pays back a **fixed nominal** `amountUSDTALL * 994/1000` where `amountUSDTALL = (_amountTickets / 1e6) * 50e6`, **funded by force-removing liquidity from the NATA/USDC pool** and swapping the recovered NATA back to USDC. The contract never checks that recovered value equals what it pays out: the LP burned is `liquidity = (amountUSDT * totalSupplyLP) / reserveUSDT` using **attacker-manipulable reserves** (broken redemption invariant, price manipulation).

Attack (Base, block **30,001,613** (forked at −1), **May 2025**, tx `0x16a99aef4fab36c84ba4616668a03a5b37caa12e2fc48923dba4e711d2094699`; attacker EOA `0x3026C464d3Bd6Ef0CeD0D49e80f171b58176Ce32` (same EOA as Life Protocol), contract `0x1E70b608fE24C469d807fefE0c9554268ed6C1Bb`; Uni V3 USDC flash `0xd0b53D9277642d899DF5C87A3966A349A798F224`):
1. flash-borrows **2,930,000 USDC**;
2. pushes 2,800,000 USDC into the NATA/USDC pair and pulls out 71.5e27 NATA (cornering the pool);
3. mints **2,600 tickets** via `transferToken(130,000 USDC)`;
4. sells the NATA back for 2,908,000 USDC;
5. calls `DestructionOfLotteryTickets(20e6)` **130 times** — each burns 20 tickets and pays a flat **994 USDC** (total 129,220) while draining the pool;
6. repays the flash (2,931,750 incl. 1,750 fee); net **+105,470 USDC**.

**Loss: 105,470 USDC.** Bug class: **broken redemption invariant — fixed payout backed by pool LP priced at attacker-manipulated reserves**.

| Field | Value |
|---|---|
| Date | May 2025 (block **30,001,613**) |
| Chain / block | Base |
| Vulnerable contract | `LotteryTicketSwap50` `0x172119155a48DE766B126de95c2cb331D3A5c7C2` (v0.8.20) |
| Pool token | Nalakuvara (NATA) `0xb39392F4b6D92a6BD560Ed260C2c488081aAB8E9` |
| Victim pool | NATA/USDC pair `0xaDcaaB077f636d74fd50FDa7f44ad41e20A21FEE` |
| Attacker | EOA `0x3026C464…e32` / contract `0x1E70b608…C1Bb` |
| Attack tx | `0x16a99aef4fab36c84ba4616668a03a5b37caa12e2fc48923dba4e711d2094699` |
| Loss | **+105,470 USDC** |
| Bug class | Fixed payout vs manipulable LP |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-Nalakuvara_LotteryTicket50_exp/Nalakuvara_LotteryTicket50_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Nalakuvara_LotteryTicket50_exp" (rewrite)

Flash 2.93M USDC → skew NATA pool → mint 2,600 tickets → 130× redeem at 994 USDC each → +105,470 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-Nalakuvara_LotteryTicket50_exp` forks Base at block **30,001,613**:

- PoC: 129,220 USDC redeemed; **+105,470 USDC** (tx `0x16a99aef…14699`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
