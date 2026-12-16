# 2025-05 — Dumbo (BSC): the Distributor's **`distribute()` is public and has no per-block/epoch cooldown**, so any caller can trigger DUM reward minting to stakers many times inside one tx — flash 6,900 BUSD, buy DUM, stake, call `distribute()` repeatedly, exit: 628.45 BUSD

**Incident summary:** Dumbo ran an OlympusDAO-style rebasing staking system: users stake **DUM**, receive **sDUM**, and the unverified `Dumbo Distributor` (`0x495670E5A43ce393597952b2fE944036E6785BaF`, BSC) periodically calls **`distribute()`** to mint DUM rewards into the staking pool. **`distribute()` is public, un-gated, and has no per-block/per-epoch reentrancy or cooldown guard**, so any caller can trigger reward minting to stakers arbitrarily many times within a single transaction — inflated compounding rewards (incorrect state transition / griefing / flash-loan). The attacker combined this with a PancakeSwap-style flash swap (ApeSwap WBNB/BUSD pair `pancakeCall`) to borrow **6,900 BUSD** with zero upfront capital.

Attack (BSC, fork block **50,277,887**, **2025-05**, tx `0xbfd59a18d4500649c6a15e578fdd0a05fdef5b932f3e3d51b8e2a5640cd4fb6c`; attacker EOA `0x280489Ba18fC7FbfAa38316EfF5b842dCc91a738`, contract `0x8D8E60D23bac161ebaB168D50b239C63CdCc8342`):
1. flash-swaps 6,900 BUSD from the ApeSwap WBNB/BUSD pair;
2. inside the callback buys DUM, stakes for sDUM;
3. calls **`distribute()`** repeatedly so the staking reward compounds several times in one tx;
4. exits the stake, sells the inflated DUM back to BUSD, repays the flash swap;
5. net **628.447753459629926384 BUSD** (~$628.45).

**Loss: 628.45 BUSD.** Bug class: **public, un-gated reward `distribute()` with no per-block/per-epoch cooldown let any caller trigger reward minting arbitrarily many times within a single transaction**.

| Field | Value |
|---|---|
| Date | 2025-05 (fork block **50,277,887**) |
| Chain / block | BSC |
| Vulnerable contract | Dumbo Distributor `0x495670E5A43ce393597952b2fE944036E6785BaF` (unverified) |
| Attacker | EOA `0x280489Ba…a738` / contract `0x8D8E60D2…8342` |
| Attack tx | `0xbfd59a18d4500649c6a15e578fdd0a05fdef5b932f3e3d51b8e2a5640cd4fb6c` |
| Loss | **628.45 BUSD** |
| Bug class | Repeatable `distribute()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-Dumbo_exp/Dumbo_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Dumbo_exp" (rewrite)

Flash 6,900 BUSD → buy/stake DUM → loop `distribute()` → exit and sell → 628.45 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-Dumbo_exp` forks BSC at block **50,277,887**:

- PoC: 6,900 BUSD flash; **628.447753459629926384 BUSD** (tx `0xbfd59a18…fb6c`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/dos/griefing · vuln/defi/flash-loan-attack`.
