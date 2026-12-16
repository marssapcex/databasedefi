# 2025-08 — Bebop JamSettlement (Arbitrum): the same flaw — signature only checked when `order.taker != msg.sender`, and **unconstrained `interactions[]` executed as `to.call(data)`** — call `settle` as your own taker with empty signature and `USDC.transferFrom(victim, attacker)` in interactions: 20,069.56 USDC

**Incident summary:** `JamSettlement` (`0xbeb0b0623f66bE8cE162EbDfA2ec543A522F4ea6`, Arbitrum, v0.8.27, optimizer 1,239 runs) is Bebop's "JAM" RFQ settlement engine. Solver calls `settle(order, signature, interactions, hooksData, balanceRecipient)`: validates the taker's signed order, pulls sell tokens, runs solver `interactions` (swaps), forwards bought tokens to the taker. **Two design facts combine:** (1) **signature is only checked when `order.taker != msg.sender`** (src_base_JamValidation.sol:130-133 — comment "Allow settle from user without sig"); (2) **`interactions[]` are arbitrary low-level calls with no binding to the order** (src_libraries_JamInteraction.sol:17-25: `(bool result, address to, uint256 value, bytes data)` executed as `to.call{value}(data)` with `msg.sender == JamSettlement`; only `to != balanceManager`). So an attacker sets `order.taker = msg.sender` with an **empty signature** and empty sell/buy arrays, and puts `USDC.transferFrom(victim, attacker, amount)` calls in `interactions[]` — spending the victims' allowances granted directly to the settlement contract (missing signature/auth + unconstrained external call).

Attack (Arbitrum One, block **367,586,045**, **2025-08-12 08:34:59 UTC**, tx `0xe5f8fe69b38613a855dbcb499a2c4ecffe318c620a4c4117bd0e298213b7619d`; attacker EOA `0x59537353248d0b12c7fcca56a4e420ffec4abc91`, contract `0x091101b0f31833c03dddd5b6411e62a212d05875`; victims `0x0c06E0737e81666023bA2a4A10693e93277Cbbf1` 20,068.560783 USDC and `0xe7Ee27D53578704825Cddd578cd1f15ea93eb6Fd` 1.0 USDC):
1. `settle` as own taker with empty sell/buy arrays, empty signature, interactions = two `USDC.transferFrom(victim, attacker, amount)`;
2. the settlement (the approved spender) transfers **20,069.560783 USDC** (`0xaf88d065e77c8cC2239327C5EDb3A432268e5831`) to the attacker; campaign total ≈$21K.

**Loss: 20,069.56 USDC (this tx); campaign ≈ $21K.** Bug class: **missing signature/authorization check + unconstrained arbitrary external call → theft of stale ERC20 allowances**.

| Field | Value |
|---|---|
| Date | 2025-08-12 (block **367,586,045**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | `JamSettlement` `0xbeb0b0623f66bE8cE162EbDfA2ec543A522F4ea6` (v0.8.27) |
| Victims | `0x0c06E073…bbf1` (20,068.56 USDC), `0xe7Ee27D5…b6Fd` (1 USDC) |
| Attacker | EOA `0x59537353…bc91` / contract `0x091101b0…5875` |
| Attack tx | `0xe5f8fe69b38613a855dbcb499a2c4ecffe318c620a4c4117bd0e298213b7619d` |
| Loss | **+20,069.560783 USDC** |
| Bug class | Empty-sig taker + interactions |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-Bebop_dex_exp/Bebop_dex_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Bebop_dex_exp" (rewrite)

`settle(taker=self, sig=empty, interactions=[USDC.transferFrom(victim, attacker)])` → 20,069.56 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-Bebop_dex_exp` forks Arbitrum at block **367,586,045**:

- PoC: **+20,069.560783 USDC** (tx `0xe5f8fe69…619d`).
- Registry notes: classes `vuln/auth/signature-validation · vuln/dependency/unsafe-external-call`.
