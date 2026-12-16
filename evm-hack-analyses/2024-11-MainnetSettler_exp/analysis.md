# 2024-11 — 0x Protocol "Settler" (ETH): `execute()` is **permissionless** and the generic `BASIC` action is simply "call this `pool` with this `data`" — its only target restriction is that it must not be Permit2 — so anyone can make the router call **any address as the Settler**, picking `Hold.transferFrom(victim, attacker, balance)` against the victim's leftover **unlimited approval**: 308,453,642.48 Hold (~$66K)

**Incident summary:** 0x Protocol's **`MainnetSettler`** (Settler v1.7, `0x70bf6634eE8Cb27D04478f184b9b8BB13E5f4710`, Ethereum, Solidity v0.8.25, optimizer 10,000) is a stateless router: a taker calls `execute(AllowedSlippage, bytes[] actions, bytes32)` (MainnetFlat.sol:3435-3459) which decodes each action's selector and dispatches — `UNISWAPV3`, `UNISWAPV2`, `VELODROME`, `RFQ`, `TRANSFER_FROM` (Permit2), `POSITIVE_SLIPPAGE`, and the generic **`BASIC`**. `BASIC` exists so the router can talk to arbitrary pools/aggregators; **its only target restriction is that the target must not be the Permit2 contract** (`_isRestrictedTarget`, 2974-2976) — everything else is permitted. Because `execute()` is **permissionless** and `BASIC` lets the caller pick *both* target and raw calldata, anyone can make the Settler perform an arbitrary call **with the Settler as `msg.sender`** — and users who have swapped through 0x have granted the Settler approvals.

Attack (Ethereum mainnet, block **21,230,768** (PoC forks **21,230,767**), **Nov 21, 2024**, tx `0xfab5912f858b3768b7b7d312abcc02b64af7b1e1b62c4f29a2c1a2d1568e9fa2`; attacker EOA `0x3A38877312D1125d2391663CBa9f7190953Bf2d9`, contracts `0x285d37b0480910f977cd43c9bd228527bfad816e` → `AttackerCC`):
1. calls `execute` with a `BASIC` action targeting the **`Hold`** ERC-20 (`0x68B36248477277865c64DFc78884Ef80577078F3`, sym "Hold"/"EVERYBODY") with calldata `transferFrom(0xA31d98b1aA71a99565EC2564b81f834E90B1097b, attacker, 308_453_642.48e18)`;
2. the victim had earlier granted the Settler an **unlimited (`type(uint256).max`) approval** for Hold — a normal step before swapping through 0x;
3. the Settler executes the `transferFrom`, moving the victim's entire **308,453,642.48 Hold (~$66K)** to the attacker — no swap, no slippage check (`buyToken = address(0)`, `minAmountOut = 0`), no signature, a single call.

**Loss: ~$66,000.** Bug class: **confused-deputy / arbitrary external call — the router forwards an attacker-chosen `transferFrom` on an attacker-chosen token, exploiting a victim's leftover unlimited approval**.

| Field | Value |
|---|---|
| Date | Nov 21, 2024 (block **21,230,768**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MainnetSettler` `0x70bf6634eE8Cb27D04478f184b9b8BB13E5f4710` (v0.8.25) |
| Stolen token | Hold `0x68B36248477277865c64DFc78884Ef80577078F3` |
| Victim | `0xA31d98b1aA71a99565EC2564b81f834E90B1097b` |
| Attacker | EOA `0x3A388773…f2d9` / contracts `0x285d37b0…816e` → `AttackerCC` |
| Attack tx | `0xfab5912f858b3768b7b7d312abcc02b64af7b1e1b62c4f29a2c1a2d1568e9fa2` |
| Loss | **308,453,642.48 Hold (~$66K)** |
| Bug class | `BASIC` arbitrary call + leftover approval |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MainnetSettler_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MainnetSettler_exp" (rewrite)

`BASIC` action → `Hold.transferFrom(victim, attacker, balance)` executed by the Settler as approved spender.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-MainnetSettler_exp` forks Ethereum at block **21,230,767**:

- PoC: **308,453,642.48 Hold** drained (tx `0xfab5912f…9fa2`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
