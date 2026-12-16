# 2025-10 — MIM Spell "MIMSpell3" (ETH): six Privileged cauldrons shared a master whose deployed runtime had the solvency check stripped — `cook([ACTION_BORROW])` mints MIM with **zero collateral** from any caller: 1,793,766 MIM (~$1.7M, 389.75 WETH)

**Incident summary:** Abracadabra's `CauldronV4` is the MIM lending engine: `cook()` runs a sequence of actions (add collateral, borrow, repay), and a normal `ACTION_BORROW` sets a flag so `cook()` ends with `require(_isSolvent(…))`. The **six "Privileged" cauldrons** (`0x46f5…ff82c`, `0x2894…b134ED`, `0xce45…0865B`, `0x40d9…5b87a3`, `0x6bcd…5CDA2`, `0xC6D3…dC20d`) shared one master implementation `PrivilegedCheckpointCauldronV4` (`0x5E70F7AcB8ec0231c00220d11c74dC2B23187103`) whose **deployed runtime bytecode has the solvency check stripped out** (runtime contains neither the "Cauldron" revert strings nor the check; verified source is stale). Result: `cook([ACTION_BORROW], …)` **mints MIM straight out of the cauldron's DegenBox balance to any caller with zero collateral and no borrow-cap enforcement** (missing check / missing auth).

Attack (Ethereum mainnet, block **23,504,544**, **2025-10-04 12:53:59 UTC**, tx `0x842aae91c89a9e5043e64af34f53dc66daf0f033ad8afbf35ef0c93f99a9e5e6`; attacker EOA `0x1aaade3e9062d124b7deb0ed6ddc7055efa7354d`, contract `0xb8e0a4758df2954063ca4ba3d094f2d6eda9b993`; primary cauldron `0x46f54d434063e5F1a2b2CC6d9AAa657b1B9ff82c`):
1. loops over all six cauldrons, borrowing each one's *entire* available MIM via `cook(ACTION_BORROW, fullBalance)` → **1,793,766 MIM** to the attacker's DegenBox account (`0xd96f48665a1410C0cd669A88898ecA36B9Fc2cce`);
2. `DegenBox.withdraw` the MIM to the attacker contract;
3. Curve MIM/3CRV metapool `exchange` → 1,724,494 3CRV; 3Pool `remove_liquidity_one_coin` → **1,791,705 USDT**;
4. Uniswap V3 `exactInput` USDT → **389.75 WETH** profit (~$1.7M). No flash loan, no oracle play — the protocol handed out its own MIM for free.

**Loss: ~$1.7M (1,793,766 MIM → 389.75 WETH).** Bug class: **missing collateral/solvency check on borrow (undercollateralized mint)**.

| Field | Value |
|---|---|
| Date | 2025-10-04 12:53:59 UTC (block **23,504,544**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PrivilegedCheckpointCauldronV4` `0x5E70F7AcB8ec0231c00220d11c74dC2B23187103` (v0.8.20) |
| Victim cauldrons | 6 Privileged cauldrons (primary `0x46f54d43…ff82c`) |
| Asset drained | MIM `0x99D8a9C45b2ecA8864373A26D1459e3Dff1e17F3` in DegenBox `0xd96f4866…2cce` |
| Attacker | EOA `0x1aaade3e…354d` / contract `0xb8e0a475…b993` |
| Attack tx | `0x842aae91c89a9e5043e64af34f53dc66daf0f033ad8afbf35ef0c93f99a9e5e6` |
| Loss | **1,793,766 MIM → 389.75 WETH (~$1.7M)** |
| Bug class | Missing solvency check on borrow |

## Sources (analysis articles)

1. **Registry write-up** — `2025-10-MIMSpell3_exp/MIMSpell3_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "MIMSpell3_exp" (rewrite)

Stripped solvency check in deployed PrivilegedCauldron master → `cook(ACTION_BORROW)` full balances of 6 cauldrons → 1,793,766 MIM → Curve → 389.75 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-10-MIMSpell3_exp` forks Ethereum at block **23,504,544**:

- PoC: **1,793,766 MIM → 1,724,494 3CRV → 1,791,705 USDT → 389.75 WETH** (tx `0x842aae91…e5e6`).
- Registry notes: classes `vuln/logic/missing-check · vuln/access-control/missing-auth`.
