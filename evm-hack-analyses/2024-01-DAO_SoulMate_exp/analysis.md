# 2024-01 — DAO SoulMate: the DAO contract holds 2,786.53 BUI (a Set Protocol index of 18 blue-chips) and exposes a **public `redeem(uint256 _shares, address _receiver)` with no access control** — call `redeem(balanceOf(dao), attacker)` and BasicIssuanceModule ships the entire 18-token basket: ~$319K in one call

**Incident summary:** The "SoulMate" DAO contract (`0x82C063AFEFB226859aBd427Ae40167cB77174b68`, unverified) owns **2,786.53 BUI** — units of the Set Protocol v2 SetToken `0xb7470Fd67e997b73f55F85A6AF0DeB2c96194885` (Solidity v0.6.10, opt 200) backed by a basket of **18** blue-chip ERC-20s (USDC, DAI, WETH, UNI, AAVE, MATIC, ENS, ZRX, LINK, MKR, …) held at the SetToken address. To let the DAO unwind, the contract exposes **`function redeem(uint256 _shares, address _receiver) external`** — with **no onlyOwner/onlyGov/msg.sender check**. Internally it forwards to Set's **BasicIssuanceModule** (`0x69a592D2129415a4A1d1b1E309C17051B7F28d57`) `redeem(ISetToken _setToken, uint256 _quantity, address _to)`, which burns the DAO's BUI and calls `SetToken.invoke(component, 0, transfer(_to, unitQty))` for each component (`invoke` is `onlyModule`, SetToken.sol:2118/2249/2257).

Attack (Ethereum mainnet, block **19,063,676**, **Jan 23, 2024**, tx `0x1ea0a2e88efceccb2dd93e6e5cb89e5421666caeefb1e6fc41b68168373da342`; attacker EOA `0xd215ffaf0f85fb6f93f11e49bd6175ad58af0dfd`, contract `0xd129d8c12f0e7aa51157d9e6cc3f7ece2dc84ecd`): calls `SoulMateContract.redeem(BUI.balanceOf(address(SoulMateContract)), attacker)` — redeeming the *entire* balance and routing all 18 component tokens to the attacker in a single call, no flash loan, no price manipulation. The DAO held ~49.3% of BUI supply (2,786.53 of 5,653.24): **78,673.58 USDC, 93,977.15 DAI, 1,762.48 UNI, 7,955.22 MATIC, 60.9193 AAVE, 8,006.46 ZRX, 503.05 ENS, …** — ~**$319K**.

**Loss: ~$319K (18-token basket).** Bug class: **missing access control on a value-bearing entry point (CWE-284 / "no access control")**.

| Field | Value |
|---|---|
| Date | Jan 23, 2024 (block **19,063,676**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | "SoulMate" DAO `0x82C063AFEFB226859aBd427Ae40167cB77174b68` — public `redeem` |
| Victim asset | BUI SetToken `0xb7470Fd67e997b73f55F85A6AF0DeB2c96194885` (v0.6.10) |
| Issuance module | BasicIssuanceModule `0x69a592D2129415a4A1d1b1E309C17051B7F28d57` |
| Attacker | EOA `0xd215ffaf…0dfd` / contract `0xd129d8c1…4ecd` |
| Attack tx | `0x1ea0a2e88efceccb2dd93e6e5cb89e5421666caeefb1e6fc41b68168373da342` |
| Loss | **~$319K (2,786.53 BUI basket)** |
| Bug class | Public `redeem()` with attacker `_receiver` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DAO_SoulMate_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DAO_SoulMate_exp" (rewrite)

`redeem(dao BUI balance, attacker)` → BasicIssuanceModule redeems 18 tokens → ~$319K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-DAO_SoulMate_exp` forks Ethereum at block **19,063,676**:

- PoC: 78,673.58 USDC, 93,977.15 DAI, 1,762.48 UNI, … from 2,786.53 BUI (tx `0x1ea0a2e8…a342`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
