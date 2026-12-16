# 2024-05 — Liquidity Tokens (TLN/VOW/VUSD, BSC): staking a ~$2K VOW/VUSD LP mints **≈3,199,658 TLN** because the reward is priced off the LP's *claimed* USD value from live pool reserves, and `TlnSwap.lock()` pays **vUSD at a fixed `1000/984` rate** regardless of where the TLN came from — flash 19M USDT, stake, lock, swap, repay: +108,029 USDT + 1,463,195 VOW

**Incident summary:** The "Liquidity Tokens" stack on BSC has **VOW** and **VUSD** value tokens (VOW/USDT pair `0xC6585bc1…1F9FB`, VOW/VUSD LP pair `0x72dCf845AE36401e82e681B0E063d0703bAC0Bba`), a reward token **TLN** (`TLNToken` `0xf7d142a354322C7560250CaA0e2a06c89649e4C2`, only flagged *issuers* can `mint`, contracts_TLNToken.sol:59-62), a staking pool (`0x85F82230883693f1Bbff65be1f7663EE5F0AA5f8`) that mints TLN rewards, a referral registry `SmartNode` (`0x028c911C10c9E346158206991E02D09Bd0A8A35b`) and the verified **`TlnSwap`** (`0x19B3F5…`) which lets anyone **`lock(amount)` TLN and instantly receive `amount * 1000 / 984` vUSD** (contracts_TlnSwap.sol:74-98) — burning 70% of the deposited TLN but paying vUSD from its pool **regardless of how the TLN was minted**. The staking pool's reward is computed from the *underlying USD value* of the staked LP, derived live from the VOW/USDT and VOW/VUSD pool reserves — so a tiny LP can be credited a huge value.

Attack (BSC, block **39,198,657**, **May 2024**, tx `0x1350cc72865420ba5d3c27234fd4665ad25c021b0a75ba03bc8340a1b1f98a45`; attacker EOA `0x6951eb8a4a1dab360f2230fb654551335d560ec0`, contract `0xbdfbb387fbf20379c016998ac609871c3357d749`):
1. flash-loans **19,000,000 USDT** and uses part to mint a small VOW/VUSD LP position — **943.25 LP**, worth only a couple thousand dollars;
2. **stakes** it — the pool mints **≈3,199,658 TLN** (≈3,396× the LP token count) because the reward is priced off its *claimed* USD value;
3. forwards the TLN and **`lock()`s 3,199,510 TLN into `TlnSwap`**, redeeming **≈3,251,534 vUSD** at the fixed `1000/984` rate;
4. swaps vUSD → VOW → USDT via Pancake and repays 19,009,500 USDT;
5. keeps **108,028.99 USDT + 1,463,194.51 VOW (~$200K)**.

**Loss: ~$200K.** Bug class: **reward-minting accounting flaw (stake reward priced off attacker-controlled LP value) + fixed-rate `TLN→vUSD` redemption with no peg/supply backing**.

| Field | Value |
|---|---|
| Date | May 2024 (block **39,198,657**) |
| Chain / block | BSC |
| Vulnerable contract | TLN staking pool `0x85F82230883693f1Bbff65be1f7663EE5F0AA5f8`; `TlnSwap` |
| Reward token | `TLNToken` `0xf7d142a354322C7560250CaA0e2a06c89649e4C2` |
| Victim pools | VOW/USDT `0xC6585bc1…1F9FB`; VOW/VUSD LP `0x72dCf845…0B0ba` |
| Attacker | EOA `0x6951eb8a…0ec0` / contract `0xbdfbb387…d749` |
| Attack tx | `0x1350cc72865420ba5d3c27234fd4665ad25c021b0a75ba03bc8340a1b1f98a45` |
| Loss | **+108,029 USDT + 1,463,195 VOW** |
| Bug class | LP-stake reward inflation + fixed-rate redemption |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Liquiditytokens_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Liquiditytokens_exp" (rewrite)

Flash 19M USDT → stake tiny VOW/VUSD LP → mints 3.2M TLN → `lock()` to vUSD at 1000/984 → swap → repay.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-Liquiditytokens_exp` forks BSC at block **39,198,657**:

- PoC: 943.25 LP staked; 3,199,658 TLN minted; 19,009,500 USDT repaid; net **+108,028.99 USDT + 1,463,194.51 VOW** (tx `0x1350cc72…8a45`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/access-control/missing-auth`.
