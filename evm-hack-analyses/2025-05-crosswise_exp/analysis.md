# 2025-05 — Crosswise (BSC): `MasterChef.setTrustedForwarder()` has **no access modifier** — call it, become the GSN trusted forwarder, and forge `_msgSender()` for every owner/dev/treasury/staker-gated function: set pool 0 deposit fee to 100% and re-point fee recipients to the CRSS/WBNB pair: ~4.16 WBNB

**Incident summary:** Crosswise's `MasterChef` (`0x70873211CB64c1D4EC027Ea63a399A7D07c4085B`, BSC, Solidity v0.6.12) is a MasterChef-style staking vault and inherits OpenGSN's **`BaseRelayRecipient`**, which overrides `_msgSender()`: when the caller is `trustedForwarder`, the *real* sender is read from the last 20 bytes of `msg.data`. **`setTrustedForwarder()` has no access modifier** (`trustedForwarder` is neither immutable nor owner-gated), so any caller can become the forwarder and make `_msgSender()` return any address — every function gated on `_msgSender()` is compromised: `onlyOwner` (`owner() == _msgSender()`), `setDevAddress` (`_msgSender() == devAddress`), treasury/staker gates, etc. (missing auth / broken logic / centralization).

Attack (BSC, fork block **49,186,830**, **May 2025**, tx `0xfe88443d73e8ae6d4799c4d3cc42488730c084624fd2daa5f035c1ad2927ea0f`; attacker EOA `0xc49F2938327aa2cDc3F2f89Ed17b54B3671F05DE`, contract `0xafc88CaB578Af298BA412376C34B43F6392E939a`):
1. hijacks `trustedForwarder`;
2. spoofs the owner to set pool 0's `depositFeeBP = 10000` (100% deposit fee);
3. spoofs `devAddress` and `treasuryAddress` and re-points both to the CRSS/WBNB pair;
4. deposits and the 100% "fee" transfers the LP into the pair, then swaps to WBNB;
5. PoC drains **~4.16 WBNB** from the CRSS/WBNB pair (on-chain drained more).

**Loss: ~4.16 WBNB (PoC).** Bug class: **`setTrustedForwarder()` has no access modifier, so any caller becomes the GSN trusted forwarder and can forge `_msgSender()`**.

| Field | Value |
|---|---|
| Date | May 2025 (fork block **49,186,830**) |
| Chain / block | BSC |
| Vulnerable contract | Crosswise MasterChef `0x70873211CB64c1D4EC027Ea63a399A7D07c4085B` (v0.6.12) |
| Attacker | EOA `0xc49F2938…05DE` / contract `0xafc88CaB…939a` |
| Attack tx | `0xfe88443d73e8ae6d4799c4d3cc42488730c084624fd2daa5f035c1ad2927ea0f` |
| Loss | **~4.16 WBNB** |
| Bug class | Permissionless `setTrustedForwarder` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-crosswise_exp/crosswise_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "crosswise_exp" (rewrite)

`setTrustedForwarder(attacker)` → spoof owner → deposit fee 100% to pair → deposit → swap → ~4.16 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-crosswise_exp` forks BSC at block **49,186,830**:

- PoC: **~4.16 WBNB** drained from CRSS/WBNB pair (tx `0xfe88443d…ea0f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/access-control/centralization`.
