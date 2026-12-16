# 2023-02 — LaunchZone (LZ): the unverified `swapXImp.swapX()` lets anyone spend a victim's standing LZ allowance through a caller-chosen path — 9,886,961.35 LZ dumped into the thin BiSwap LZ/BUSD pool collapses the price to dust, and the attacker buys it back for 50 BUSD (+88,849.89 BUSD)

**Incident summary:** **LaunchZone** had quietly upgraded its `swapX` proxy (`0x0cCEE62eFeC983f3eC4bad3247153009fb483551`) to an **unverified** implementation `swapXImp` (`0x6D898184…`). That implementation exposes **`swapX(bytes, transferAmount, value, bytes, address[])`** (selector `0x4f1f05bc`) which lets **any** caller direct a swap that pulls tokens from a **victim** address — provided the victim has a standing `approve(swapXImp, …)` — and routes the swap through a **caller-chosen path**. The victim `BscexDeployer` (`0xdad254728A37D1E80C21AFae688C64d0383cc307`) held **9,886,961.36 LZ** and had granted `swapXImp` a standing allowance of **999,998,300 LZ**.

Attack (BSC, block **26,024,420**, 27 Feb 2023, tx `0xaee8ef10ac816834cd7026ec34f35bdde568191fe2fa67724fcf2739e48c3cae`; attacker EOA `0x1C2B102f22c08694EEe5B1f45E7973b6EACA3e92`, attack contract `0x7FA9385b…1496` `LaunchZoneExploit`):
1. calls `swapXImp.swapX(...)` with `transferAmount = 9,886,961.35 LZ`, `swapPath = [LZ → BUSD]` routed through the **BiSwap** LZ/BUSD pair `0xDb821BB482cfDae5D3B1A48EeaD8d2F74678D593` (thin: ≈44.8 LZ / 6.98 BUSD), and `victims[0] = BscexDeployer`;
2. `swapXImp` does `LZ.transferFrom(BscexDeployer, BISWAP_pair, 9.886M LZ)` and swaps the lot, yielding only **6.978 BUSD** to the deployer and collapsing LZ's BiSwap price to ~0;
3. the attacker buys the same 9.886M LZ back on BiSwap for just **50 BUSD** via `swapExactTokensForTokens`, then sells it on the better-priced venue (the token "ultimately drained" was the mis-priced BiSwap pool);
4. nets **+88,849.89 BUSD** (88,899.89 − 50.00) from a single victim; further victims listed in the attack (allowance still live for them).

**Loss: ~88,849.89 BUSD reproduced from a single victim; the live attack drained other approved holders.** Bug class: **logic flaw in an unverified proxy-upgraded implementation — a permissionless caller can drive `swapX` to swap a victim's tokens through a thin/mis-priced pool (cross-DEX price manipulation via a victim-funded, attacker-directed swap)**.

| Field | Value |
|---|---|
| Date | Feb 27, 2023 (block **26,024,420**) |
| Chain / block | BSC |
| Vulnerable contract | `swapX` proxy `0x0cCEE62eFeC983f3eC4bad3247153009fb483551` → unverified `swapXImp` `0x6D898184…` |
| Victim (token source) | `BscexDeployer` `0xdad254728A37D1E80C21AFae688C64d0383cc307` (9,886,961.36 LZ, 999,998,300 LZ allowance) |
| Mis-priced pool | BiSwap LZ/BUSD `0xDb821BB482cfDae5D3B1A48EeaD8d2F74678D593` |
| Attacker EOA / contract | `0x1C2B102f22c08694EEe5B1f45E7973b6EACA3e92` / `0x7FA9385b…1496` |
| Attack tx | `0xaee8ef10ac816834cd7026ec34f35bdde568191fe2fa67724fcf2739e48c3cae` |
| Loss | **+88,849.89 BUSD** (single victim; more on-chain) |
| Bug class | Permissionless `swapX` with victim allowance + caller-chosen path |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LaunchZone_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LaunchZone_exp" (rewrite)

`swapXImp.swapX(bytes, transferAmount, value, bytes, address[])` (selector `0x4f1f05bc`) lets any caller pull a victim's tokens via its standing approval and route them along a caller-chosen path. The attacker pointed `victims[0]` at `BscexDeployer` with 9,886,961.35 LZ and path LZ→BUSD on the thin BiSwap pair (44.8 LZ / 6.98 BUSD), collapsing the price to dust; it bought the same LZ back for 50 BUSD and sold elsewhere: **+88,849.89 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-LaunchZone_exp` forks BSC at block **26,024,420**:

- PoC: `swapX(selector 0x4f1f05bc)` on BiSwap → 9.886M LZ from BscexDeployer → 6.978 BUSD → buy back for 50 BUSD → **+88,849.89 BUSD** (tx `0xaee8ef10…cae`).
- Registry notes: LZToken v0.6.12 opt 200; `swapXImp` unverified; classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
