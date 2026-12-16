# 2024-04 — Hedgey Finance `ClaimCampaigns`: `createLockedCampaign` approves **`claimLockup.tokenLocker` — whatever address the caller passes** (never validated) — and `cancelCampaign` refunds your deposit but **never reduces that allowance**; the shared escrow holds every project's tokens: `USDC.transferFrom(ClaimCampaigns, attacker, balanceOf)` takes it all: 1,303,910.12 USDC in one tx (≈$48M incident-wide)

**Incident summary:** **`ClaimCampaigns`** (`0xBc452fdC8F851d7c5B72e1Fe74DFB63bb793D511`, Solidity v0.8.19, optimizer 200 runs) is a shared, multi-tenant escrow: many token projects deposit tokens into the **same** contract to fund Merkle-tree airdrop claim campaigns (three shapes: Unlocked / Locked / Vesting). For locked/vesting campaigns, `createLockedCampaign(id, campaign, claimLockup, donation)` pulls `campaign.amount` of `campaign.token` from the creator (contracts_Periphery_ClaimCampaigns.sol:173) and then approves `claimLockup.tokenLocker` — meant to be Hedgey's `TokenLockupPlans`/`TokenVestingPlans` NFT contract — for `campaign.amount` (`SafeERC20.safeIncreaseAllowance(..., claimLockup.tokenLocker, campaign.amount)`). The fatal flaw: **`claimLockup.tokenLocker` is whatever address the caller passes** — it is never checked against a real Hedgey lockup-plans contract. The attacker then **cancels** the campaign: `cancelCampaign` deletes the campaign and refunds the attacker's own deposit — but **never reduces the allowance** that `createLockedCampaign` granted. The allowance is now a free-floating right to pull tokens from the escrow. Because the escrow holds **all** projects' tokens in one balance, the attacker exercises it with `USDC.transferFrom(ClaimCampaigns, attacker, ClaimCampaigns.balanceOf())` and walks off with everyone else's deposits; a Balancer flash loan supplies the throwaway deposit.

Attack (Ethereum mainnet, block **19,687,890** (PoC forks 19,687,889), **Apr 19, 2024**, tx `0x2606d459a50ca4920722a111745c2eeced1d8a01ff25ee762e22d5d4b1595739`; attacker EOA `0xDed2b1a426E1b7d415A40Bcad44e98F47181dda2`, contract `0xC793113F1548B97E37c409f39244EE44241bF2b3`):
1. `createLockedCampaign` with `tokenLocker = attackerContract` → escrow approves the attacker's contract for the campaign amount;
2. `cancelCampaign` → deposit refunded, allowance **not** revoked;
3. `USDC.transferFrom(ClaimCampaigns, attacker, ClaimCampaigns.balanceOf())` drains **1,303,910.12 USDC** in a single tx (~$1.3M);
4. the real incident hit multiple campaigns/tokens for ~**$48M** total.

**Loss: $1.3M in this contract/tx; ~$48M incident-wide.** Bug class: **dangling ERC20 approval to an unvalidated, attacker-controlled address (missing allowance revocation on cancel)**.

| Field | Value |
|---|---|
| Date | Apr 19, 2024 (block **19,687,890**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ClaimCampaigns` `0xBc452fdC8F851d7c5B72e1Fe74DFB63bb793D511` (v0.8.19) |
| Victim | shared escrow balance of all projects' campaigns |
| Attacker | EOA `0xDed2b1a4…1dda2` / contract `0xC793113F…bF2b3` |
| Attack tx | `0x2606d459a50ca4920722a111745c2eeced1d8a01ff25ee762e22d5d4b1595739` |
| Loss | **+1,303,910.12 USDC** |
| Bug class | Dangling approval after `cancelCampaign` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HedgeyFinance_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HedgeyFinance_exp" (rewrite)

`createLockedCampaign(tokenLocker=attacker)` → `cancelCampaign` (allowance stays) → `transferFrom` the whole escrow.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-HedgeyFinance_exp` forks Ethereum at block **19,687,889**:

- PoC: 1,303,910.120000 USDC (tx `0x2606d459…5739`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/dependency/unsafe-external-call`.
