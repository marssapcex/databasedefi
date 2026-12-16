# 2023-12 — TIME (ChronoTech): thirdweb `TokenERC20`'s **ERC-2771 + Multicall** combo — through the trusted Forwarder, `multicall(burn(amount) ‖ POOL)` runs by `delegatecall` so `_msgSender()` = the trailing 20 bytes = the **TIME/WETH pair**; `burn` destroys 62,227,259,510 TIME out of the pool's balance, `sync()` collapses k, sell the pre-bought TIME: 89.51 WETH gross from 5 ETH

**Incident summary:** **`TIME`** (`0x4b0E9a7dA8bAb813EfAE92A6651019B8bd6c0a29`, thirdweb `TokenERC20` clone, compiler ^0.8.11) is both an ERC-2771 meta-tx recipient — it trusts the forwarder `0xc82BbE41f2cF04e3a8efA18F7032BDD7f6d98a81` and reads the logical sender from the **last 20 bytes of calldata** (`ERC2771ContextUpgradeable` 30-39) — **and** a `Multicall` that batches sub-calls with `delegatecall(data[i])`. Inside `multicall`, the sub-call carries fully attacker-controlled calldata, so the attacker simply **appends any address** to the inner sub-call bytes and that address becomes `_msgSender()`.

Attack (Ethereum mainnet, fork at **18,730,462**, December 2023, tx `0xecdd111a60debfadc6533de30fb7f55dc5ceed01dfadd30e4a7ebdb416d2f6b6`; attacker EOA `0xfde0d1575ed8e06fbf36256bcdfa1f359281455a`, contract `0x6980a47bee930a4584b09ee79ebe46484fbdbdd0`; TIME/WETH Uni V2 pair `0x760dc1E043D99394A10605B2FA08F123D60faF84`; ~5 ETH paid to Flashbots in the live tx):
1. submits a multicall whose single sub-call is `burn(amount)` with the **liquidity pool's address appended** as the spoofed sender;
2. `burn()` executes `_burn(_msgSender(), amount)` = `_burn(pool, amount)` — destroying **62,227,259,510 TIME straight out of the pool's balance** with no matching WETH outflow;
3. forces `pair.sync()` so the shrunken TIME balance becomes the reserve — the constant product `k` collapses;
4. sells the TIME it had pre-bought into the gutted pool, taking the pool's entire WETH side: **5 ETH in → 94.51 WETH out**; gross **+89.51 WETH**, net loss to victims **~84.59 ETH (~$185K)**.

**Loss: ~84.59 ETH (~$185K).** Bug class: **ERC-2771 + Multicall sender-spoofing (disclosed by OpenZeppelin, Dec 2023): arbitrary `_msgSender()` via attacker-appended trailing calldata in a `delegatecall`-based `multicall`**.

| Field | Value |
|---|---|
| Date | Dec 2023 (fork at **18,730,462**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TIME` `0x4b0E9a7dA8bAb813EfAE92A6651019B8bd6c0a29` |
| Trusted forwarder | thirdweb `Forwarder` `0xc82BbE41f2cF04e3a8efA18F7032BDD7f6d98a81` |
| Victim pool | TIME/WETH pair `0x760dc1E043D99394A10605B2FA08F123D60faF84` |
| Attacker | EOA `0xfde0d157…455a` / contract `0x6980a47b…bdd0` |
| Attack tx | `0xecdd111a60debfadc6533de30fb7f55dc5ceed01dfadd30e4a7ebdb416d2f6b6` |
| Loss | **+89.51 WETH gross (~84.59 ETH net)** |
| Bug class | ERC-2771 `_msgSender()` spoof via multicall |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TIME_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TIME_exp" (rewrite)

Forwarder → `multicall(burn ‖ pool)` → burn 62,227,259,510 TIME from the pair → `sync()` → sell → **+89.51 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-TIME_exp` forks Ethereum at block **18,730,462**:

- PoC: 62,227,259,510 TIME burned from pool; 5 ETH → 94.51 WETH; gross **+89.51** (tx `0xecdd111a…f6b6`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/access-control/missing-auth`.
