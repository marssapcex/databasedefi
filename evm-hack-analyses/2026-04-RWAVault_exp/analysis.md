# 2026-04 — RWAVault: RWAVault Exploit — Overridden ERC4626.withdraw Drops the Allowance Spend

**Incident summary:** 1. RWAVault is an ERC4626 "real-world-asset" vault that custodies depositors' USDC, mints them shares, and pays monthly interest. At maturity, depositors call withdraw/redeem to pull their principal back out. 2. The vault overrides the standard ERC4626.withdraw(uint256 assets, address receiver, address owner) (src_vault_RWAVault.sol#L651-L716). The override re-implements the entire withdrawal flow itself — it reads _depositInfos[owner], computes the shares to burn, _burn(owner, shares), and safeTransfer(receiver, assets). 3. The override never calls _spendAllowance(owner, msg.sender, shares) and never compares msg.sender to owner. OpenZeppelin's canonical _withdraw does exactly this guard (if (caller != owner) _spendAllowance(owner, caller, shares), ERC4626.sol#L286-L288). By rewriting the function from scratch, the developer silently deleted the only check that ties the caller's authority to the owner whose funds are moving. 4. Consequently anyone can withdraw any depositor's position to any receiver. The attacker passes owner = <a real depositor> and receiver = <attacker contract>,

**Loss: 398,655.47 USDC total vault outflow (392,763.999994 USDC principal pulled to the attacker + 5,891.472458 USDC of "interest" force-paid to the depositors); the attacker EOA netted 387,763.999994 USDC after paying the bloc.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/missing-modifier**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 24,979,315 / April 2026 |
| Chain / block | Ethereum mainnet / fork block 24,979,315 / April 2026 |
| Vulnerable contract | RWAVault (ERC4626 vault) — active logic impl 0x317aa10528ff675ef4c358ea6a5b7b5494325733 |
| Victim / pool | RWAVault entry/state contract — 0xb9c7c84a1aa0dd40b5b38aae815ad0cdd2e5f88a (holds the depositors' USDC) |
| Attacker | 0x7137804200a073f616D92E87007f1f100100B56A |
| Attacker contract | 0x50c140c2f705fa9d0bd0f4f253bacf4087588d17 (on-chain); the PoC redeploys an equivalent helper locally |
| Attack tx | 0x6b04344d5627df59d3bc645e7454f4605a90272852a91e435e370376643353b3 |
| Loss | 398,655.47 USDC total vault outflow (392,763.999994 USDC principal pulled to the attacker + 5,891.472458 USDC of "interest" force-paid to the depositors); the attacker EOA netted 387,763.999994 USDC after paying the block builder. USDC drained: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/missing-modifier |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-RWAVault_exp/RWAVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-RWAVault_exp" (rewrite)

1. RWAVault is an ERC4626 "real-world-asset" vault that custodies depositors' USDC, mints them shares, and pays monthly interest. At maturity, depositors call withdraw/redeem to pull their principal back out. 2. The vault overrides the standard ERC4626.withdraw(uint256 assets, address receiver, address owner) (src_vault_RWAVault.sol#L651-L716). The override re-implements the entire withdrawal flow itself — it reads _depositInfos[owner], computes the shares to burn, _burn(owner, shares), and safeTransfer(receiver, assets). 3. The override never calls _spendAllowance(owner, msg.sender, shares) and never compares msg.sender to owner. OpenZeppelin's canonical _withdraw does exactly this guard (if (caller != owner) _spendAllowance(owner, caller, shares), ERC4626.sol#L286-L288). By rewriting the function from scratch, the developer silently deleted the only check that ties the caller's authority to the owner whose funds are moving. 4. Consequently anyone can withdraw any depositor's position to any receiver. The attacker passes owner = <a real depositor> and receiver = <attacker contract>,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-RWAVault_exp`: loss 398,655.47 USDC total vault outflow (392,763.999994 USDC principal pulled to the attacker + 5,891.472458 USDC of "interest" force-paid to the depositors); the attacker EOA netted 387,763.999994 USDC after paying the block builder. USDC drained: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48; date Ethereum mainnet / fork block 24,979,315 / April 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
