# 2026-01 — SynapLogic: SynapLogic Exploit — Uncapped Cumulative Refunds in the Token Sale buy / swap Path

**Incident summary:** The SynapLogic presale lets a buyer purchase the project token while nominating a list of *referral / refund recipients*, each receiving some percentage of the buyer's own payment back. The contract validates that each individual percentage is <= 10, but it never validates: 1. the length of the recipients array, nor 2. the sum of all refund percentages against a 100% cap. So an attacker calls the buy/swap function with the same address repeated N times, each at the maximum 10%. The contract loops the array and pays 10% × payment to that address on every iteration. With N = 10 the refund equals the payment (cost-free); with N > 10 the refund exceeds the payment, and the surplus is paid out of the sale contract's accumulated balance of *other* users' funds. The PoC reproduces both real-world variants on a Base fork at block 41,038,633: - ETH variant (buy, selector 0x670a3267): pay minBnb = 0.01 ETH, repeat the refund recipient 27,656 times (sized to (saleBalance + payment) / refundPerIter). The 10%-per-iter refund drains the contract's 27.6465685 ETH balance entirely → attacker ends wi

**Loss: ~27.65 ETH (ETH attack) + ~3,450 USDC (USDC attack) — entire sale-contract balances; a third project-team incident drained ~48.88 WETH.** Bug class: **vuln/input-validation/boundary · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Base / fork 41,038,633 / January 2026 |
| Chain / block | Base / fork 41,038,633 / January 2026 |
| Vulnerable contract | SynapLogic Sale — proxy 0x39F36e2E58f36F7E5c17784847fd07Da1fEE1a32 → impl 0xC859aC8429fB4A5E24F24A7BeD3fE3a8Db4fb371 (UNVERIFIED) |
| Victim / pool | The Sale proxy itself (it custodied the raised ETH + USDC) |
| Attacker | 0x3Aa8bb3A19EECD229Cb33fbc03Ff549473e30F38 |
| Attacker contract | 0x3821f686384c231e2F71ea093Fb6189dE803f482 |
| Attack tx | 0xc54c00046364b6e889db18c73beee9b81df6b5ca822b6d262b3d30cdf376c4b1 |
| Loss | ~27.65 ETH (ETH attack) + ~3,450 USDC (USDC attack) — entire sale-contract balances; a third project-team incident drained ~48.88 WETH |
| Bug class | vuln/input-validation/boundary · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-SynapLogic_exp/SynapLogic_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-SynapLogic_exp" (rewrite)

The SynapLogic presale lets a buyer purchase the project token while nominating a list of *referral / refund recipients*, each receiving some percentage of the buyer's own payment back. The contract validates that each individual percentage is <= 10, but it never validates: 1. the length of the recipients array, nor 2. the sum of all refund percentages against a 100% cap. So an attacker calls the buy/swap function with the same address repeated N times, each at the maximum 10%. The contract loops the array and pays 10% × payment to that address on every iteration. With N = 10 the refund equals the payment (cost-free); with N > 10 the refund exceeds the payment, and the surplus is paid out of the sale contract's accumulated balance of *other* users' funds. The PoC reproduces both real-world variants on a Base fork at block 41,038,633: - ETH variant (buy, selector 0x670a3267): pay minBnb = 0.01 ETH, repeat the refund recipient 27,656 times (sized to (saleBalance + payment) / refundPerIter). The 10%-per-iter refund drains the contract's 27.6465685 ETH balance entirely → attacker ends wi

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-SynapLogic_exp`: loss ~27.65 ETH (ETH attack) + ~3,450 USDC (USDC attack) — entire sale-contract balances; a third project-team incident drained ~48.88 WETH; date Base / fork 41,038,633 / January 2026.
- Registry classes: `vuln/input-validation/boundary · vuln/logic/missing-validation`.
