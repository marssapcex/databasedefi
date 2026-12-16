# 2023-09 — APIG: `transfer()` credits `to` without debiting `from` when `from == to` — a self-transfer **doubles** the caller's balance; 38 doublings turn 960.93 APIG into 257,947,240,540.22 and drain the APIG/BSC-USD and APIG/ETH pools: 59.5 ETH + 72,113.58 BUSD (~$169K)

**Incident summary:** **`APIG`** (`0xDc630Fb4F95FaAeE087E0CE45d5b9c4fc9888888`) is a BEP-20 reflection/tax token on BSC. Its `transfer()` has no handling for the **`from == to`** case: the sender's balance is **credited without being debited**, so `APIG.transfer(self, balanceOf(self))` doubles the caller's balance for free. The trace confirms each transfer event has the same `from` and `to` and the balance slot exactly doubles (`960.93 → 1,921.86 → 3,843.71 → …`); the token also routes tax to reflection helper `0x2C117488…D9E5` and burns to `0x…dEaD`.

Attack (BSC, fork block **31,562,011** (`31,562,012 − 1`), **7 Sept 2023**, tx `0x66dee84591aeeba6e5f31e12fe728f2ddc79a06426036793487a980c3b952947`; attacker EOA `0x73d80500b30a6ca840bfab0234409d98cf588089`, contract `0xfdc6a621861ed2a846ab475c623e13764f6a5ad0`; pools APIG/BSC-USD `0xEFBf31B0…871d`, APIG/ETH `0xb920456A…B2Ce`, flash source `0xaDaD973f…1467`):
1. flash-borrows **500 BSC-USD**, buys APIG → **960.93 APIG**;
2. **doubles ~38 times** via self-transfer → **257,947,240,540.22 APIG** out of thin air;
3. dumps into APIG/BSC-USD down to 50 BSC-USD (taking **72,628.58 BUSD**) and APIG/ETH down to 0.1 ETH (taking **59.5 ETH**);
4. repays 515 BSC-USD → **72,113.58 BUSD + 59.5 ETH ≈ $169K**.

**Loss: ~$169K (59.5 ETH + 72,113.58 BUSD).** Bug class: **broken ERC-20 `transfer` — self-transfer (`from == to`) doubles the sender's balance**.

| Field | Value |
|---|---|
| Date | Sept 7, 2023 (fork block **31,562,011**) |
| Chain / block | BSC |
| Vulnerable contract | `APIG` `0xDc630Fb4F95FaAeE087E0CE45d5b9c4fc9888888` |
| Victim pools | APIG/BSC-USD `0xEFBf31B0…871d`, APIG/ETH `0xb920456A…B2Ce` |
| Attacker | EOA `0x73d80500…8089` / contract `0xfdc6a621…5ad0` |
| Flash-loan source | `0xaDaD973f…1467` (500 BSC-USD) |
| Attack tx | `0x66dee84591aeeba6e5f31e12fe728f2ddc79a06426036793487a980c3b952947` |
| Loss | **59.5 ETH + 72,113.58 BUSD (~$169K)** |
| Bug class | Self-transfer balance doubling |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *APIG_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "APIG_exp" (rewrite)

Self-transfer doubles balance 38× → 257.9B APIG → dump two pools → **59.5 ETH + 72,113.58 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-APIG_exp` forks BSC at block **31,562,011**:

- PoC: 960.93 APIG → 257,947,240,540.22 APIG; **72,113.58 BUSD** net (tx `0x66dee845…2947`).
- Registry notes: classes `vuln/arithmetic/overflow · vuln/logic/state-update`.
