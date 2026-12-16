# 2023-10 — BH: the "Recovery" liquidity manager prices withdraws from the BUSDT/BH pair's **instantaneous spot reserves** — deposit 3,000,000 BUSDT, dump 22,000,000 BUSDT → 209,261,023 BH to a sink (pool 1.40M/251.27M → 26.41M/42.01M, BH ~40×), withdraw 10×: 1,277,481 BUSDT

**Incident summary:** The "Recovery" liquidity manager (`0x8cA7835aa30b025b38A59309DD1479d2F452623a`, unverified) lets users deposit BUSDT (selector `0x33688938`) and withdraw (selector `0x4e290832`). On deposit it adds BUSDT+BH (`0xCC61CC9F2632314c9d452acA79104DDf680952b5`, Solidity v0.8.4, opt 200) to the BUSDT/BH PancakePair (`0x2371E4Ad771020CE3D8252f1db3e5559FbA8eeb5`) and records principal at the current ratio — but on withdraw it computes how much LP to redeem, and thus how much BUSDT to return, **from the pool's instantaneous spot reserves at withdraw time**, not from the recorded principal or any TWAP. The BH token itself is a trivial whitelist-gated ERC20 — not where the bug lives.

Attack (BSC, block **32,512,073**, **11 October 2023**, tx `0xc11e4020c0830bcf84bfa197696d7bfad9ff503166337cb92ea3fade04007662`; attacker EOA `0xfdbfceea1de360364084a6f37c9cdb7aaea63464`, contract `0x216ccfd4fb3f2267677598f96ef1ff151576480c`; flash stack: five DODO pools totalling 1,521,678 BUSDT (0 fee), PancakeV3 BUSDT_USDC 15M flash (7,500 fee), WBNB/BUSDT v2 swap 10M BUSDT):
1. bootstraps a position: 12× `Upgrade(lpToken)` plus **deposit `0x33688938(3,000,000 BUSDT)`**;
2. **crashes** BH price in the pair by dumping **22,000,000 BUSDT → 209,261,023 BH** and sending the BH to sink `0x5b9dd1De…7999` — reserves `1.40M BUSDT / 251.27M BH` → `26.41M BUSDT / 42.01M BH`, BH spot **~40×**;
3. **withdraws 10×** via `0x4e290832` — each redemption, reading the distorted reserves, returns far more BUSDT than the position is worth (repeatedly redeeming `BH.balanceOf(pair) × 55%` worth of LP and skimming BUSDT back);
4. repays all flash loans → **+1,277,481 BUSDT (~$1.27M)**.

**Loss: ~$1.27M (1,277,481 BUSDT).** Bug class: **spot-price liquidity accounting (no TWAP/oracle) → flash-loan price manipulation across a deposit/withdraw boundary**.

| Field | Value |
|---|---|
| Date | October 11, 2023 (block **32,512,073**) |
| Chain / block | BSC |
| Vulnerable contract | Recovery liquidity manager `0x8cA7835aa30b025b38A59309DD1479d2F452623a` (unverified) |
| Token / pool | BH `0xCC61CC9F…52b5` (v0.8.4); BUSDT/BH pair `0x2371E4Ad…eeb5` |
| Attacker | EOA `0xfdbfceea…3464` / contract `0x216ccfd4…480c` |
| Attack tx | `0xc11e4020c0830bcf84bfa197696d7bfad9ff503166337cb92ea3fade04007662` |
| Loss | **+1,277,481 BUSDT (~$1.27M)** |
| Bug class | Spot-reserve priced withdraw |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BH_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BH_exp" (rewrite)

Deposit 3M BUSDT → dump 22M BUSDT for 209M BH to a sink (BH 40×) → withdraw 10× at skewed reserves → **+1,277,481 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-BH_exp` forks BSC at block **32,512,073**:

- PoC: attacker BUSDT after **1,277,481** (tx `0xc11e4020…7662`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/governance/flash-loan-attack`.
