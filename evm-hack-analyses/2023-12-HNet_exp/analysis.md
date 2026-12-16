# 2023-12 — HNet (thirdweb TokenERC20): `multicall([ burn(amount) ‖ victim ])` routed through the trusted ERC-2771 **Forwarder** — inside `delegatecall` `msg.sender` is still the forwarder while `msg.data` is attacker-chosen, so `_msgSender()` = the trailing 20 bytes = the **HNet/WBNB pair**; anyone can burn anyone's HNet, `sync()` the shrunken reserve and sell: +4.2847 WBNB

**Incident summary:** `HNet` (clone at `0x256D3BC542Ff4eDb5959b584Cc98741d28165BBc`) is thirdweb's `TokenERC20` preset, which inherits **both** `ERC2771ContextUpgradeable` and `MulticallUpgradeable` (TokenERC20.sol:48-49). `ERC2771Context._msgSender()` returns the **last 20 bytes of `msg.data`** whenever the caller is the trusted forwarder (ERC2771ContextUpgradeable.sol:30-39); `Multicall.multicall()` runs each entry as `address(this).delegatecall(data[i])` (MulticallUpgradeable.sol:23-29), where `msg.sender` is *still* the forwarder but `msg.data` is the attacker's blob. So a `multicall([ burn(amount) ‖ victim ])` sent through the forwarder makes `burn()` read `_msgSender() == victim` and `ERC20Burnable.burn()` does `_burn(_msgSender(), amount)` — **anyone can burn anyone's HNet**.

Attack (BSC, block **34,141,220**, **Thu 7 Dec 2023**, tx `0x1ee617cd739b1afcc673a180e60b9a32ad3ba856226a68e8748d58fcccc877a8` per the registry; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0xaed80b8a821607981e5e58b7a753a3336c0bfd6f`; forwarder `0x7C4717039B89d5859c4Fbb85EDB19A6E2ce61171`; HNet/WBNB pair `0x7E3F53Af12B2C84c35700BE68Cd316518546ca34`): points the burn at the **HNet/WBNB liquidity pool**, destroying the pool's HNet, calls `pair.sync()` to commit the shrunken reserve, then sells pre-bought HNet into the now-inflated pool: **~2.4 WBNB drained live (~$550)**; this reproduction burns the entire pool and nets **4,284,670,302,101,102,911 wei ≈ 4.2847 WBNB**.

**Loss: ~2.4 WBNB live; PoC +4.2847 WBNB.** Bug class: **ERC-2771 meta-tx sender spoofing via `multicall` delegatecall (trusted-forwarder context confusion) → unauthorized burn of an arbitrary holder's balance**.

| Field | Value |
|---|---|
| Date | Dec 7, 2023 (block **34,141,220**) |
| Chain / block | BSC |
| Vulnerable contract | `TokenERC20` (HNet) `0x256D3BC542Ff4eDb5959b584Cc98741d28165BBc` |
| Trusted forwarder | `0x7C4717039B89d5859c4Fbb85EDB19A6E2ce61171` |
| Victim pool | HNet/WBNB pair `0x7E3F53Af12B2C84c35700BE68Cd316518546ca34` |
| Attacker | EOA `0x835b45d3…c502` / contract `0xaed80b8a…fd6f` |
| Attack tx | `0x1ee617cd739b1afcc673a180e60b9a32ad3ba856226a68e8748d58fcccc877a8` |
| Loss | **+4.2847 WBNB (PoC); ~2.4 WBNB live** |
| Bug class | ERC-2771 `_msgSender()` spoof via multicall |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HNet_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HNet_exp" (rewrite)

Forwarder → `multicall(burn ‖ pair)` → `_msgSender()` = pair → burn pool's HNet → `sync()` → sell → **+4.2847 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-HNet_exp` forks BSC at block **34,141,220**:

- PoC: net **4,284,670,302,101,102,911 wei ≈ 4.2847 WBNB** (tx `0x1ee617cd…77a8`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/access-control/missing-auth`.
