# 2023-07 — FFIST (FIRE FIST): `_airdrop()` derives 4 pseudo-random addresses from caller-chosen `to`/`amount` and **hard-writes `_balances[addr] = 1`** — solve for `to` so the derived address is the PancakeSwap pair, overwrite the reserve to 1 wei, `sync()`, then sell 0.237 FFIST for the whole USDT side: 228.30 WBNB (~$110K)

**Incident summary:** **`GoldCoin` / `FFIST`** (`0x80121DA952A74c06adc1d7f85A237089b57AF347`, Solidity v0.8.17, optimizer 200) is a fee-on-transfer token whose `_airdrop()` (lines 350-365) derives **4 pseudo-random addresses** from a `seed` and **hard-writes `_balances[airdropAddress] = 1`** — a direct balance overwrite, not an additive mint. The `seed` is fully derived from caller-supplied inputs (`from`, `to`, `tAmount`, `block.number`, public `lastAirdropAddress`), so choosing `to` and `tAmount` lets the attacker **solve for an address that makes the first derived airdrop address equal the PancakeSwap pair** — zeroing `_balances[pair]` to **1 wei**. A `pair.sync()` then accepts `reserveFFIST = 1` while the USDT side stays fully intact (~55,423 USDT): the constant-product invariant is annihilated.

Attack (BSC, fork block **30,113,117**, ~19 July 2023, tx `0x199c4b88cab6b4b495b9d91af98e746811dd8f82f43117c48205e6332db9f0e0`; attacker EOA `0xcc8617331849962c27f91859578dc91922f6f050`, contract `0xb31c7b7bdf69554345e47a4393f53c332255c9fb`; FFIST/USDT pair `0x7a3Adf2F6B239E64dAB1738c695Cf48155b6e152`, token0 = USDT, token1 = FFIST):
1. **buys a tiny amount of FFIST** (0.01 WBNB → USDT → FFIST), ending with 0.2371 FFIST;
2. **crafts the malicious `to`** and calls `FFIST.transfer(to, 0)` — `_airdrop` overwrites the pair's FFIST balance from `5,696.5` → **1 wei**; then `pair.sync()`;
3. **sells its 0.2371 FFIST** through the degenerate pool — with `reserveFFIST = 1 wei`, even a fraction of a token buys essentially the entire 55,423 USDT reserve, routed to **228.30 WBNB**; net **+228.2877 WBNB**.

**Loss: ~$110K (228.30 WBNB).** Bug class: **attacker-controllable balance write (insecure pseudo-random "airdrop") used to zero out an AMM pool reserve → broken `x·y = k` invariant**.

| Field | Value |
|---|---|
| Date | ~July 19, 2023 (fork block **30,113,117**) |
| Chain / block | BSC |
| Vulnerable contract | `GoldCoin`/FFIST `0x80121DA952A74c06adc1d7f85A237089b57AF347` (v0.8.17, opt 200) — `_airdrop()` |
| Victim pool | FFIST/USDT PancakePair `0x7a3Adf2F6B239E64dAB1738c695Cf48155b6e152` |
| Attacker | EOA `0xcc861733…f050` / contract `0xb31c7b7b…c9fb` |
| Attack tx | `0x199c4b88cab6b4b495b9d91af98e746811dd8f82f43117c48205e6332db9f0e0` |
| Loss | **+228.2877 WBNB (~$110K)** |
| Bug class | Deterministic `_airdrop` overwrites pair balance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FFIST_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FFIST_exp" (rewrite)

Solve `to` → `_airdrop` writes pair balance = 1 wei → `sync()` → sell 0.2371 FFIST → **+228.2877 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-FFIST_exp` forks BSC at block **30,113,117**:

- PoC: 0.01 WBNB outlay → 0.2371 FFIST → balance overwrite + `sync()` → **+228.2877 WBNB** (tx `0x199c4b88…f0e0`).
- Registry notes: classes `vuln/logic/state-update · vuln/oracle/spot-price · vuln/defi/slippage`.
