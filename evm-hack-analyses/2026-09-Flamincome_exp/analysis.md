# 2026-09 — Flamincome: Flamincome — spot-priced, permissionlessly-inflatable strategy NAV drains the proportional-share YUSDT vault

**Incident summary:** 1. VaultYUSDT is a plain proportional-share vault: deposit(a) mints shares = a * totalSupply() / balance(), and withdraw(s) returns balance() * s / totalSupply(), where balance() is the Strategy's balanceOfY() NAV (test/Flamincome_exp.sol:36–test/Flamincome_exp.sol:41). Shares minted at one NAV redeem at whatever NAV holds at withdraw time. 2. That NAV counts the Strategy's Convex staked balance valued at spot: BaseRewardPool.balanceOf(Strategy) * metapool.get_virtual_price() / 1e30 + aUSDT + USDT, with no deviation or time-weighting check (test/Flamincome_exp.sol:19–test/Flamincome_exp.sol:24). 3. Two flaws compound. (1) Convex BaseRewardPool.stakeFor(target, amount) is permissionless, so anyone can credit balanceOf(Strategy) without the Strategy ever depositing. (2) The USDP/3CRV metapool is deeply depegged (USDP ≈ $0.20) yet get_virtual_price() still reports ≈ 1.0149, so LP minted cheaply from the 3CRV-starved side is credited near par — the gap is the stolen value. 4. Inside a fee-free Morpho flash loan: deposit 17,935,898.4848 USDT at the honest NAV, mint USDP/3CRV LP cheaply, s

**Loss: 344,751.209366 USDT net attacker profit, from 597,352.101480 USDT gross loss of the Strategy's real backing (Aave aUSDT + idle USDT) (output.txt:1543–output.txt:1544, output.txt:2400, output.txt:2411). The gap (~252.6K) .** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chainId 1) / fork 25,990,442 (parent of the exploit block) / 2026-09 |
| Chain / block | Ethereum mainnet (chainId 1) / fork 25,990,442 (parent of the exploit block) / 2026-09 |
| Vulnerable contract | VaultYUSDT 0x0461eEFF…cc0F (proportional-share vault) + USDT Strategy proxy 0xb8d6471c…68a5, deposited() / balanceOfY() NAV via delegatecall into impl 0xFf20DE3f…. |
| Attacker | 0x83381e7F…6871 |
| Attacker contract | 0x875da4Bd…d2E6 (self-destructed in the same tx). The PoC deploys a fresh, unprivileged stand-in (FlamincomeExploit at 0x1C7EAceF…b486, output.txt:1606). |
| Attack tx | 0x5ff81504…0d37 @ block 25,990,443 |
| Loss | 344,751.209366 USDT net attacker profit, from 597,352.101480 USDT gross loss of the Strategy's real backing (Aave aUSDT + idle USDT) (output.txt:1543–output.txt:1544, output.txt:2400, output.txt:2411). The gap (~252.6K) is Curve slippage on the imbalanced metapool mint plus the vault's withdrawal fee. |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-Flamincome_exp/Flamincome_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-Flamincome_exp" (rewrite)

1. VaultYUSDT is a plain proportional-share vault: deposit(a) mints shares = a * totalSupply() / balance(), and withdraw(s) returns balance() * s / totalSupply(), where balance() is the Strategy's balanceOfY() NAV (test/Flamincome_exp.sol:36–test/Flamincome_exp.sol:41). Shares minted at one NAV redeem at whatever NAV holds at withdraw time. 2. That NAV counts the Strategy's Convex staked balance valued at spot: BaseRewardPool.balanceOf(Strategy) * metapool.get_virtual_price() / 1e30 + aUSDT + USDT, with no deviation or time-weighting check (test/Flamincome_exp.sol:19–test/Flamincome_exp.sol:24). 3. Two flaws compound. (1) Convex BaseRewardPool.stakeFor(target, amount) is permissionless, so anyone can credit balanceOf(Strategy) without the Strategy ever depositing. (2) The USDP/3CRV metapool is deeply depegged (USDP ≈ $0.20) yet get_virtual_price() still reports ≈ 1.0149, so LP minted cheaply from the 3CRV-starved side is credited near par — the gap is the stolen value. 4. Inside a fee-free Morpho flash loan: deposit 17,935,898.4848 USDT at the honest NAV, mint USDP/3CRV LP cheaply, s

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-Flamincome_exp`: loss 344,751.209366 USDT net attacker profit, from 597,352.101480 USDT gross loss of the Strategy's real backing (Aave aUSDT + idle USDT) (output.txt:1543–output.txt:1544, output.txt:2400, output.txt:2411). The gap (~252.6K) is Curve slippage on the imbalanced metapool mint plus the vault's withdrawal fee.; date Ethereum mainnet (chainId 1) / fork 25,990,442 (parent of the exploit block) / 2026-09.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/access-control/missing-auth`.
