# 2025-04 — BTNFT (BSC): its overridden ERC-721 `_update` pays the vested BTT reward to **`msg.sender`, not the NFT owner**, and bypasses OZ v5's `_checkAuthorized` — call `claimReward`/transfer on any tokenId and take the reward: 19,025.92 BUSD

**Incident summary:** **`BTNFT`** (`0x0FC91B6Fea2E7A827a8C99C91101ed36c638521B`, BSC, Solidity v0.8.20, optimizer 1 run) is an ERC-721 (OpenZeppelin v5) where each NFT carries a 1-year linear vesting schedule of **BTT** (`0xDAd4df3eFdb945358a3eF77B939Ba83DAe401DA8`). To let an owner "redeem" an NFT's vested rewards, the contract overrides OZ's `_update`. Two fatal mistakes: (1) **it pays the reward to `msg.sender`, not to the NFT owner** — `claimReward` ends with `bttToken.transfer(msg.sender, claimableAmount)` (BTNFT.sol:3938); (2) **it bypasses the transfer-authorization check** — in OZ v5 `transferFrom` calls `_update(to, tokenId, _msgSender())`, and the base `_update` is what enforces `_checkAuthorized` (caller must own or be approved); the override skips it (broken access control + wrong reward beneficiary). The reward is dumped via a custom BTT router `0x82C7…68ED2` + BTT/BUSD pair `0x1e16…1C98` (both unverified) into BUSD (`0x55d3…7955`).

Attack (BSC, fork at block **48,472,355** (one before the claim block), **~April 18, 2025**, claim tx `0x1e90cbff665c43f91d66a56b4aa9ba647486a5311bb0b4381de4d653a9d8237d`, sell tx `0x7978c002d12be9b748770cc31cbaa1b9f3748e4083c9f419d7a99e2e07f4d75f`; attacker EOA `0xbda2a27cdb2ffd4258f3b1ed664ed0f28f9e0fc3`, contract `0x7A4D144307d2DFA2885887368E4cd4678dB3c27a`; PoC author rotcivegaf):
1. calls `claimReward` (the overridden `_update` path) — pays the claimable BTT to `msg.sender`;
2. drains **19,158.41 BTT** and dumps it through the BTT/BUSD pair;
3. receives **19,025.92 BUSD** (~19K).

**Loss: 19,025.92 BUSD.** Bug class: **broken access control + wrong reward beneficiary in an overridden ERC-721 hook**.

| Field | Value |
|---|---|
| Date | ~April 18, 2025 (fork block **48,472,355**) |
| Chain / block | BSC |
| Vulnerable contract | `BTNFT` `0x0FC91B6Fea2E7A827a8C99C91101ed36c638521B` (v0.8.20) |
| Reward token | BTT `0xDAd4df3eFdb945358a3eF77B939Ba83DAe401DA8` |
| Attack txs | claim `0x1e90cbff…237d` · sell `0x7978c002…4d75f` |
| Attacker | EOA `0xbda2a27c…0fc3` / contract `0x7A4D1443…c27a` |
| Loss | **≈19,025.92 BUSD** |
| Bug class | Reward paid to `msg.sender` in `_update` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-BTNFT_exp/BTNFT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BTNFT_exp" (rewrite)

`claimReward` → overridden `_update` pays BTT to caller, no owner check → dump for BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-BTNFT_exp` forks BSC at block **48,472,355**:

- PoC: 19,158.41 BTT → **19,025.92 BUSD** (tx `0x1e90cbff…237d`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
