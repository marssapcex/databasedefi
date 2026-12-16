# 2025-01 — AI IPC Token (BSC): on every sell into the pair, `_transfer` calls `_destroy(destroyNum)` which **burns IPC straight out of the pair to a 1e18 floor and calls `pair.sync()`** — before the seller's own IPC arrives — so the router prices the sell against ~1 IPC reserve and pays out almost the entire USDT reserve: 591,936 → 3.4 USDT; +591,933 USDT

**Incident summary:** **`Token`** ("AI IPC", symbol IPC, `0xEAb0d46682Ac707A06aEFB0aC72a91a3Fd6Fe5d1`, BSC, Solidity v0.8.6, optimizer 1 run) is a deflationary token with a "destroy → reproduce" gimmick wired into `_transfer` (Token_extracted.sol): trading gate `isOpenSwap` (194-198), buy tax 1.5%/sell tax 3.5% (215, 224), a 30-minute `TRANSFER_LOCK` on sells (223). On **every sell** (an IPC transfer **into** the IPC/USDT pair `0xDe3595a72f35d587e96d5C7B6f3E6C02ed2900AB`), the hook calls **`_destroy(destroyNum)`** (225), which: (1) **burns IPC directly out of the pair's balance** down to a fixed `1e18` floor (279-283), and (2) **calls `pair.sync()`** (284), forcing the pair to accept the shrunken IPC balance as its reserve. That is an *un-compensated* deletion of one side of the pool — IPC annihilated, no USDT leaves, so k collapses and IPC's marginal price explodes. Critically the burn happens **before** the seller's own IPC arrives, so the router's fee-on-transfer sell prices the seller's IPC against a reserve of ~1 IPC and pays out almost the entire USDT reserve.

Attack (BSC, block **45,561,316** (forked at −1), **2025-01-07**, front-run tx `0x5ef1edb9749af6cec511741225e6d47103e0b647d1e41e08649caaff66942a91`, victim tx `0x3a3683119e1801821faa15c319cb9c8fb3fcf6ee92b1904a829d82c432e09a44`; DODO flash loans DPP `0x6098…B476` + DVM `0x0e15…55A7` totalling 334,079.86 USDT, 0% fee; TenArmor reference):
1. takes two DODO flash loans totalling **334,079.86 USDT** (repaid in full, 0% fee);
2. **loops 16 times**: (a) a `pair.swap(1, …)` flash-swap deposits the USDT back into the pair (refilling the USDT reserve to ~926,016 and bypassing the 30-min sell time-lock), then (b) sells its IPC through the router — the `_destroy` burn crushes the IPC reserve to ~1 IPC right before each sell, so each sell pulls out up to ~**926,014 USDT**;
3. repays both flash loans; the pool's USDT reserve goes **591,936 → 3.4 USDT**; net **+591,933.37 USDT (~$590K)**.

**Loss: ~$590K.** Bug class: **broken AMM invariant — token `_transfer` hook burns from the pool and `sync()`s on every sell**.

| Field | Value |
|---|---|
| Date | 2025-01-07 (block **45,561,316**) |
| Chain / block | BSC |
| Vulnerable contract | `Token` (IPC) `0xEAb0d46682Ac707A06aEFB0aC72a91a3Fd6Fe5d1` (v0.8.6) |
| Victim pool | IPC/USDT pair `0xDe3595a72f35d587e96d5C7B6f3E6C02ed2900AB` |
| Capital | DODO DPP `0x6098…B476` + DVM `0x0e15…55A7` (334,079.86 USDT) |
| Attack tx | `0x5ef1edb9749af6cec511741225e6d47103e0b647d1e41e08649caaff66942a91` |
| Loss | **+591,933.37 USDT (~$590K)** |
| Bug class | Sell-triggered pool burn + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *IPC_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "IPC_exp" (rewrite)

16 loops: refill USDT via `pair.swap(1,…)`, sell IPC → `_destroy` burns pair to 1 wei + sync → sell at ~1 IPC reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-IPC_exp` forks BSC at block **45,561,315**:

- PoC: 334,079.86 USDT flash; 16 loops; reserve 591,936 → 3.4 USDT; **+591,933.37 USDT** (tx `0x5ef1edb9…2a91`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/oracle/price-manipulation`.
