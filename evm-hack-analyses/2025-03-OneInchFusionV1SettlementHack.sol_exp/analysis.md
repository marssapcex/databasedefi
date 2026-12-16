# 2025-03 — 1inch Fusion V1 Settlement (ETH): in the hand-written Yul suffix assembly, `add(interactionLength, suffixLength)` and `offset := add(interactionOffset, interactionLength)` have **no bounds check** — pass `interactionLength = 0xfff…fe00` (−512): the sum wraps to 0 and the DynamicSuffix (including `resolver`) is written **inside attacker zero-padding**, forging it to a victim resolver: 1,000,000 USDC (~$4.5M campaign)

**Incident summary:** 1inch **Fusion** is intent-based swapping: a user signs an order and **resolvers** fill it on-chain via `AggregationRouterV5` (`0x1111111254EEB25477B68fb85Ed929f73A960582`, the Limit Order Protocol engine) and **`Settlement`** (`0xA88800CD213dA5Ae406ce248380802BD53b47647`, Solidity 0.8.17), where the resolver calls `settleOrders`; Settlement crafts calldata for `fillOrderTo` and appends a "dynamic suffix" (`totalFee`, `resolver`, `token`, `rateBump`, `takingFee`, `tokensAndAmounts`) so that the callback `fillOrderInteraction` knows what to settle. That suffix is assembled in **hand-written Yul** inside `_settleOrder` (contracts_Settlement.sol:98-153). The attacker-controlled order calldata supplies `interactions`; the Settlement reads the claimed `interactionLength` and computes, **with no bounds check**: `mstore(add(add(ptr, interactionLengthOffset), 4), add(interactionLength, suffixLength))` (L132) and `let offset := add(add(ptr, interactionOffset), interactionLength)` (L136). Supplying `interactionLength = 0xfff…fe00` (two's-complement **−512**) makes `add(interactionLength, suffixLength)` overflow to **0** (patching the interaction length field to zero) and moves `offset` **backwards** 512 bytes in the copied calldata buffer — so the suffix fields get written **in the middle of the calldata over attacker pre-filled zero padding** instead of the true tail. The attacker plants a forged `DynamicSuffix.Data` whose `resolver` is the victim (`TrustedVolumes` `0xB02F39e382c90160Eb816DE5e0E428ac771d77B5`, a whitelisted Fusion resolver that had approved the Settlement) — unsound input validation / arithmetic wraparound.

Attack (Ethereum mainnet, fork at block **21,982,110**, **March 2025**, tx `0x62734ce80311e64630a009dd101a967ea0a9c012fabbfce8eac90f0f4ca090d6`; attacker `0xA7264a43A57Ca17012148c46AdBc15a5F951766e`, contract `0x019BfC71D43c3492926D4A9a6C781F36706970C9` acting as fake maker/taker with `isValidSignature`, funds receiver `0xBbb587E59251D219a7a05Ce989ec1969C01522C0`):
1. submits an order with `interactionLength = 0xfff…fe00`;
2. the Yul suffix write lands inside the attacker's zero padding, setting `resolver = TrustedVolumes`;
3. `fillOrderInteraction` executes the forged suffix against the victim resolver's allowance, sending **1,000,000 USDC** to the funds receiver;
4. net **+1,000,000 USDC**; **~$4.5M** across affected resolvers.

**Loss: ~$4.5M (1,000,000 USDC PoC).** Bug class: **hand-rolled Yul calldata manipulation — unchecked `add(interactionLength, suffixLength)` underflow/wraparound letting an attacker control the `tokensAndAmounts` dynamic suffix and redirect funds**.

| Field | Value |
|---|---|
| Date | March 2025 (fork block **21,982,110**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | 1inch Fusion V1 `Settlement` `0xA88800CD213dA5Ae406ce248380802BD53b47647` (0.8.17) |
| Victim | `TrustedVolumes` resolver `0xB02F39e382c90160Eb816DE5e0E428ac771d77B5` |
| Attacker | `0xA7264a43…766e` / contract `0x019BfC71…70C9` / receiver `0xBbb587E5…22C0` |
| Attack tx | `0x62734ce80311e64630a009dd101a967ea0a9c012fabbfce8eac90f0f4ca090d6` |
| Loss | **+1,000,000 USDC (~$4.5M across resolvers)** |
| Bug class | Yul calldata length underflow |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-OneInchFusionV1SettlementHack.sol_exp/OneInchFusionV1SettlementHack.sol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "OneInchFusionV1SettlementHack.sol_exp" (rewrite)

`interactionLength = −512` wraps `add(len, suffixLen)` to 0 and moves offset backwards → forged suffix with victim resolver → 1M USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-OneInchFusionV1SettlementHack.sol_exp` forks Ethereum at block **21,982,110**:

- PoC: flow receiver +1,000,000.00 USDC; victim TrustedVolumes −1,000,000.00 USDC (tx `0x62734ce8…90d6`).
- Registry notes: classes `vuln/arithmetic/overflow · vuln/input-validation/missing`.
