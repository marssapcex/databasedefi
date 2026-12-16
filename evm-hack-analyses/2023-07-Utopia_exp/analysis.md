# 2023-07 — Utopia: `_airdrop()` mints 1 wei to a **predictable** address derived from `lastAirdropAddress`/`block.number`/`from`/`to` and does an **assignment** (`_balances[addr] = 1`) — steer it to the PancakeSwap pair, `skim()`+`sync()` to set reserve0 = 1 wei with 507.5 WBNB intact, sell dust for the whole WBNB side: 492.08 WBNB (~$119K)

**Incident summary:** **`Utopia`** (`0xb1da08C472567eb0EC19639b1822F578d39F3333`, Solidity `^0.8.18`) is a fee-on-transfer "dividend" token (`AbsToken` style: 1% LP dividend + 1% burn on buys, 3% sell tax via `_tokenTransfer` lines 382-423). On every taxed buy/sell crossing the pair, `_transfer` calls **`_airdrop()`** (lines 327-342), which mints `1` wei to a pseudo-random address derived from `lastAirdropAddress`, `block.number`, and the `from`/`to` of the transfer — **fully attacker-controlled/predictable** (public getter, known block, chosen endpoints) — and writes `_balances[airdropAddress] = airdropAmount` (line 334): an **assignment, not an addition**, destroying the prior balance. Steer the airdrop address to the **PancakeSwap pair itself**, and its Utopia balance `1,768,803,582,795,555,809,112` wei is overwritten to **`1` wei** for free while the WBNB side is untouched. `skim()` + `sync()` sets `reserve0` to 1 wei with 507.5 WBNB intact.

Attack (BSC, fork block **30,119,396**, **20 July 2023**, tx `0xeb4eb487f58d39c05778fed30cd001b986d3c52279e44f46b2de2773e7ee1d5e`; attacker EOA `0xe84ef3615b8df94c52e5b6ef21acbf0039b29113`, contract `0x6191203510c2a6442faecdb6c7bb837a76f02d23`; Utopia/WBNB PancakePair `0xfeEf619a56fCE9D003E20BF61393D18f62B0b2D5`):
1. trigger `_airdrop()` with `to` solved so the overwritten address is the pair → balance = 1 wei;
2. `skim()` + `sync()` forces `reserve0 = 1` while `reserve1 = 507.5 WBNB`;
3. sell a few wei of Utopia into the degenerate pool → **492.088606 WBNB** after, **+492.0786 WBNB** net (~$119K) from a 0.01 WBNB start (~15.4 WBNB residue left in the pair).

**Loss: ~$119K (492.08 WBNB).** Bug class: **business-logic flaw — attacker-predictable "airdrop" address whose balance is overwritten (not added) to `1`, usable to zero out the AMM pair's token reserve**.

| Field | Value |
|---|---|
| Date | July 20, 2023 (fork block **30,119,396**) |
| Chain / block | BSC |
| Vulnerable contract | `Utopia` `0xb1da08C472567eb0EC19639b1822F578d39F3333` (`^0.8.18`) |
| Victim pool | Utopia/WBNB PancakePair `0xfeEf619a56fCE9D003E20BF61393D18f62B0b2D5` |
| Attacker | EOA `0xe84ef361…9113` / contract `0x61912035…2d23` |
| Attack tx | `0xeb4eb487f58d39c05778fed30cd001b986d3c52279e44f46b2de2773e7ee1d5e` |
| Loss | **+492.0786 WBNB (~$119K)** |
| Bug class | Predictable `_airdrop()` balance overwrite |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Utopia_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Utopia_exp" (rewrite)

Predictable airdrop address → pair Utopia balance overwritten to 1 wei → skim+sync → sell dust for WBNB → **492.088606 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Utopia_exp` forks BSC at block **30,119,396**:

- PoC: 0.01 WBNB start → **492.088606 WBNB** (net +492.0786) (tx `0xeb4eb487…1d5e`).
- Registry notes: classes `vuln/logic/state-update · vuln/oracle/spot-price · vuln/defi/slippage`.
