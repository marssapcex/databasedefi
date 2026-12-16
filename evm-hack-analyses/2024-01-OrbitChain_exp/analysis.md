# 2024-01 — Orbit Chain bridge: the `EthVault`'s `withdraw()` verifies a quorum of **validator signatures** via a hand-rolled `ecrecover` loop — with **no nonce per withdrawer, no per-asset limit, no timelock and no on-chain proof of a source-chain deposit**; the validator keys were compromised off-chain, so the attacker signed their own withdrawal: 230.879 WBTC this leg, ~$81.5M across 5 assets

**Incident summary:** Orbit Bridge releases assets on the destination chain only after a quorum of validator signatures is presented to the vault's `withdraw()`. The ETH vault (proxy `0x1Bf68A9d1EaEe7826b3593C20a0ca93293cb489a`, source `^0.5.0`, logic via `delegatecall` to `EthVaultImpl`, inheriting a Gnosis-style `MultiSigWallet` for `isOwner`/`owners`/`required`) rebuilds a withdrawal hash `whash = sha256(hubContract, fromChain, chain, fromAddr, toAddr, token, bytes32s, uints)`, checks `isUsedWithdrawal[whash]` and marks it used, then verifies `(v, r, s)` triples with `ecrecover` in `_validate` — releasing funds when `validatorCount >= required`. There is **no nonce on the withdrawer, no per-asset limit, no timelock, and no on-chain anchor to a real source-chain deposit**. The attacker obtained the validators' private keys off-chain (the Orbit signer infrastructure was compromised) and signed their own withdrawal message.

Attack (Ethereum mainnet, fork at **18,908,049**, **Dec 31, 2023 – Jan 1, 2024**, WBTC-leg tx `0xe0bada18fdc56dec125c31b1636490f85ba66016318060a066ed7050ff7271f9`; `fromAddr` EOA `0x9263e7873613DDc598a701709875634819176AfF`, beneficiary `toAddr` `0x9ca536d01B9E78dD30de9d7457867F8898634049`; Orbit Hub `0xB5680a55d627c52DE992e3EA52a86f19DA475399`):
1. presents the exact on-chain `(v, r, s)` arrays; 7 `ecrecover` calls return 7 distinct legitimate validator addresses (trace 1630-1643) — genuine signatures from the compromised keys;
2. `withdraw()` marks the hash used and releases the assets: **+230.879 WBTC (~$9.8M)** this leg;
3. ~**$81.5M** across 5 assets (ETH, WBTC, USDT, USDC, DAI); the contract is the enabler: all security rested on key secrecy with zero on-chain defence in depth.

**Loss: ~$81.5M total; 230.879 WBTC (~$9.8M) this leg.** Bug class: **off-chain validator private-key compromise + on-chain signature-set verification with no on-chain spending limits / `ecrecover` zero-address guard**.

| Field | Value |
|---|---|
| Date | Dec 31, 2023 – Jan 1, 2024 (fork at **18,908,049**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Orbit `EthVault` proxy `0x1Bf68A9d1EaEe7826b3593C20a0ca93293cb489a` |
| Orbit Hub | `0xB5680a55d627c52DE992e3EA52a86f19DA475399` |
| Attacker from/to | `0x9263e787…6AfF` → `0x9ca536d0…4049` |
| Attack tx (WBTC leg) | `0xe0bada18fdc56dec125c31b1636490f85ba66016318060a066ed7050ff7271f9` |
| Loss | **~$81.5M; +230.879 WBTC (~$9.8M) here** |
| Bug class | Forged validator signatures drain vault |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OrbitChain_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OrbitChain_exp" (rewrite)

Compromised validator keys sign a withdrawal → `withdraw()` `ecrecover` quorum passes → 230.879 WBTC out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-OrbitChain_exp` forks Ethereum at block **18,908,049**:

- PoC: 7 validator signatures verified; net **+230.879 WBTC** (tx `0xe0bada18…71f9`).
- Registry notes: classes `vuln/access-control/secret-exposure · vuln/bridge/missing-validation`.
