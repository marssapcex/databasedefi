# 2024-02 — SMOOFS Staking: `Withdraw()` returns the staked NFT via `safeTransferFrom` **before** paying the carry tokens and deleting the stake record — the `onERC721Received` callback re-enters `Withdraw()` while the stake is still live, claiming `nftStakeCarryAmount` (500 MOOVE) each pass: net +4,350 MOOVE

**Incident summary:** **`SMOOFSStaking`** (impl `MOOVEStaking` `0x9D6cb01fB91F8c6616e822Cf90A4b3D8Eb0569c6`, Polygon, Solidity v0.8.20, optimizer **off**) pays out the **MOOVE** reward token (`0xdb6dAe4B87Be1289715c08385A6Fc1A3D970B09d`) to stakers of the Smoofs ERC-721 (`0x551eC76C9fbb4F705F6b0114d1B79bb154747D38`). **`Withdraw()`** returns a staked NFT with `nftCollection.safeTransferFrom(address(this), msg.sender, _tokenId)` **and only afterwards** pays out the carry tokens and deletes the stake record (contracts_MOOVEStaking.sol:160-164). `safeTransferFrom` invokes the recipient's `onERC721Received` hook **while the stake is still fully recorded** — a classic Checks-Effects-Interactions violation with no reentrancy guard.

Attack (Polygon, fork **54,056,707**, ~**Feb 28, 2024**, tx `0xde51af983193b1be3844934b2937a76c19610ddefcdd3ffcf127db3e68749a50`; attacker EOA `0x149b268b8b8101e2b5df84a601327484cb43221c`, contract `0x367120bf791cC03F040E2574AeA0ca7790D3D2E5`):
1. calls `Withdraw()` — receives the NFT, firing `onERC721Received`;
2. inside the callback **re-enters `Withdraw()`** (or the reward claim) while the stake record is still live, extracting the `nftStakeCarryAmount` (500 MOOVE) each pass;
3. the outer call then completes and deletes the record;
4. net **+4,350 MOOVE** in this PoC slice (52,850 → 57,200).

**Loss: +4,350 MOOVE (PoC).** Bug class: **classic reentrancy — Checks-Effects-Interactions violation in `Withdraw()`; the ERC-721 `safeTransferFrom` callback re-enters before state is cleared**.

| Field | Value |
|---|---|
| Date | ~Feb 28, 2024 (fork **54,056,707**) |
| Chain / block | Polygon |
| Vulnerable contract | `SMOOFSStaking` impl `0x9D6cb01fB91F8c6616e822Cf90A4b3D8Eb0569c6` (v0.8.20, opt off) |
| Victim asset | MOOVE `0xdb6dAe4B87Be1289715c08385A6Fc1A3D970B09d` |
| NFT collateral | Smoofs `0x551eC76C9fbb4F705F6b0114d1B79bb154747D38` |
| Attacker | EOA `0x149b268b…221c` / contract `0x367120bf…D2E5` |
| Attack tx | `0xde51af983193b1be3844934b2937a76c19610ddefcdd3ffcf127db3e68749a50` |
| Loss | **+4,350 MOOVE** |
| Bug class | `Withdraw` reentrancy via NFT callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SMOOFSStaking_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SMOOFSStaking_exp" (rewrite)

`Withdraw()` → `onERC721Received` reenters before state cleared → 500 MOOVE per pass → **+4,350 MOOVE**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-SMOOFSStaking_exp` forks Polygon at block **54,056,707**:

- PoC: 52,850 → 57,200 MOOVE; net **+4,350** (tx `0xde51af98…9a50`).
- Registry notes: classes `vuln/reentrancy/single-function`.
