# 2023-09 — 0x0 Privacy DEX (OxODex): the LSAG ring signature `verify()` is forgeable (`s[last] = 1`, `s[0] = N + 1 − c[0]` closes the ring with no private key), and `swapOnWithdrawal` swaps the **stale shared `_lastWithdrawal`** slot instead of the current withdrawal — load it with 10 ETH, then withdraw 0.1 ETH repeatedly: ~49.85 ETH drained

**Incident summary:** **`OxODexPool`** (logic `0x29d2bcf0d70f95ce16697e645e2b76d218d66109`, `^0.8.5`, behind proxy `0x3d18AD735f949fEbD59BBfcB5864ee0157607616`) is a privacy mixer: users `deposit()` ETH with a public key into an anonymity ring and `withdraw()` by proving membership with an LSAG ring signature (`contracts_lib_LSAG.sol`). Two independent flaws compose: (1) **`verify()` is forgeable** — it closes the ring with `c0 == H1(…, z_1, z_2)` but lets the caller control `c0`, `s[i]`, `keyImage`, and public keys are attacker-chosen at deposit; picking `s[last] = 1` and `s[0] = N + 1 − c[0]` makes the final hash collapse back onto `c0` without any private key (lines 98-157); the trace shows the precompile returning `0x…0001` (true). (2) **`swapOnWithdrawal()` forces `wType = Swap`** — `withdraw()` stores the withdrawn ETH into `_lastWithdrawal` instead of sending it, then swaps `_lastWithdrawal` ETH through Uniswap to the recipient (lines 357-396). Because `_lastWithdrawal` is one shared slot that is **not reliably reset**, the attacker first withdraws 10 ETH to load it, then does many cheap 0.1 ETH withdrawals that each swap out the stale ~9.97 ETH.

Attack (Ethereum mainnet, fork at **18,115,707**, September 2023, tx `0x00b375f8e90fc54c1345b33c686977ebec26877e2c8cac165429927a6c9bdbec`; attacker EOA `0xcf28e9b8aa557616bc24cc9557ffa7fa2c013d53`, contract `0xc44ea7650b27f83a6b310a8fed9e9daf2864a65b`): repeats deposit→forged-withdraw with a Balancer flash loan until the pool is nearly empty, sells proceeds back to ETH, repays the loan — **~49.85 ETH drained** (~$61K); final attacker ETH **39.4548**.

**Loss: ~$61K (~49.85 ETH).** Bug class: **broken ring-signature verification (cryptographic auth bypass) compounded by stale stored parameter (`_lastWithdrawal`)**.

| Field | Value |
|---|---|
| Date | September 2023 (fork at block **18,115,707**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `OxODexPool` logic `0x29d2bcf0d70f95ce16697e645e2b76d218d66109` via proxy `0x3d18AD73…7616` |
| Victim | OxODex ETH pool (LP deposits) |
| Attacker | EOA `0xcf28e9b8…3d53` / contract `0xc44ea765…a65b` |
| Attack tx | `0x00b375f8e90fc54c1345b33c686977ebec26877e2c8cac165429927a6c9bdbec` |
| Loss | **~49.85 ETH (~$61K)** |
| Bug class | Forged LSAG signature + stale `_lastWithdrawal` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *0x0DEX_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "0x0DEX_exp" (rewrite)

Forged ring sig → load `_lastWithdrawal` with 10 ETH → repeated 0.1 ETH withdrawals re-swap stale 9.97 ETH → **~49.85 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-0x0DEX_exp` forks Ethereum at block **18,115,707**:

- PoC: final attacker ETH **39.4548**; ~49.85 ETH drained (tx `0x00b375f8…dbec`).
- Registry notes: classes `vuln/auth/signature-validation · vuln/logic/state-update`.
