# 2024-01 — Bridge Mutual `BMIZapper`: `zapToBMI()` takes a caller-chosen `_aggregator` + `_aggregatorData` and does `(bool success, ) = _aggregator.call(_aggregatorData)` with **no allowlist** — set `_aggregator` = USDC and calldata = `transferFrom(victim, attacker, balance)`; the zapper holds the victim's standing approval: 114,146.25 USDC

**Incident summary:** **`BMIZapper`** (`0x4622aFF8E521A444C9301dA0efD05f6b482221b8`, Solidity v0.7.3, opt 200) is Bridge Mutual's "zap" router: a user hands it stables/vault tokens/cTokens/aTokens/Curve LPs and it converts everything to USDC then mints the `BMI` basket (zapToBMI, BMIZapper.sol:240-348). For exotic inputs it supports an off-chain-routed swap through a DEX **aggregator** whose address and calldata are passed in by the caller; the zapper approves the aggregator and then executes `(bool success, ) = _aggregator.call(_aggregatorData)` (line 416) with **no allowlist** of valid aggregators and **no validation** of calldata. The call runs in the zapper's own context, and users who use the zapper must first `approve()` it — so it holds standing allowances on behalf of many addresses.

Attack (Ethereum mainnet, block **19,029,289** (fork block), **January 2024**, tx `0x97201900198d0054a2f7a914f5625591feb6a18e7fc6bb4f0c964b967a6c15f6`; attacker EOA `0x63136677355840f26c0695dd6de5c9e4f514f8e8`, contract `0xae5919160a646f5d80d89f7aae35a2ca74738440`; victim `0x07d7685bECB1a72a1Cf614b4067419334C9f1b4d`):
1. calls `zapToBMI()` with `_aggregator` = the USDC token contract and `_aggregatorData` = `transferFrom(victim, attacker, victimBalance)`;
2. supplies `_amount = 0` and a "bare" `_from` token (BUSD) so the zapper transfers 0 tokens from itself, skips every real swap/mint step, and reaches the malicious `.call` with minimal friction;
3. the zapper — as approved spender — pulls **114,146.247097 USDC (~$114K)** out of the victim to the attacker.

**Loss: ~$114K (114,146.25 USDC).** Bug class: **arbitrary external call to attacker-controlled target with attacker-controlled calldata (unvalidated "aggregator" parameter) — abuse of victims' standing token approvals**.

| Field | Value |
|---|---|
| Date | Jan 2024 (fork at **19,029,289**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `BMIZapper` `0x4622aFF8E521A444C9301dA0efD05f6b482221b8` (v0.7.3, opt 200) |
| Victim | `0x07d7685b…1b4d` (USDC allowance to the zapper) |
| Attacker | EOA `0x63136677…f8e8` / contract `0xae591916…8440` |
| Attack tx | `0x97201900198d0054a2f7a914f5625591feb6a18e7fc6bb4f0c964b967a6c15f6` |
| Loss | **114,146.247097 USDC** |
| Bug class | Arbitrary `_aggregator.call` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bmizapper_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bmizapper_exp" (rewrite)

`_aggregator = USDC`, calldata `transferFrom(victim, attacker, bal)` → 114,146.25 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-Bmizapper_exp` forks Ethereum at block **19,029,289**:

- PoC: victim −114,146.247097; attacker +114,146.247097 USDC (tx `0x97201900…15f6`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-validation`.
