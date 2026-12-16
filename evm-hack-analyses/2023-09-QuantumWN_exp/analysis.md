# 2023-09 — Quantum Wealth Network (QWA): Olympus-style `QWAStaking` where `stake()`/`unstake()` both call `rebase()` with **35 stale epochs** queued — 40× stake/unstake in one flash-loaned tx walks the epoch counter 36 → 70, mints 35 epochs of rewards into a balance where the attacker is nearly the only holder: +0.578 WETH

**Incident summary:** **`QWAStaking`** (`0x69422c7F237D70FCd55C218568a67d00dc4ea068`, Solidity v0.8.19, opt off) is an Olympus-style staking system: staking QWA (`0xc14F8A4C8272b8466659D0f058895E2F9D3ae065`, 9 decimals, 5% buy/sell tax) yields `sQWA` (`0xf5bF1f78EDa7537F9cAb002a8F533e2733DDfBbC`, a gons/fragments rebasing token where `balanceOf = gons / _gonsPerFragment`, lines 256-260); `sQWA` rebases each epoch and `unstake()` returns more QWA than deposited. Three design choices compose (all in `Staking.sol`): (1) **every `stake()` and `unstake()` calls `rebase()` first** (lines 64, 73); (2) **`rebase()` has no per-block/per-tx guard** — only `epoch.end <= block.timestamp` (line 84) — and each run advances `epoch.end` by only one `epoch.length` (line 87), minting a fresh epoch of rewards; (3) **`unstake()` pays whatever the caller's now-inflated sQWA balance is**, capped only by the contract's QWA balance (72-80). At the fork block the epoch counter was **35 intervals stale**.

Attack (Ethereum mainnet, fork block **18,070,348**, ~**6 September 2023**, tx `0xa4659632a983b3bfd1b6248fd52d8f247a9fcdc1915f7d38f01008cff285d0bf`; attacker EOA `0x6ce9fa08f139f5e48bc607845e57efe9aa34c9f6`, contract `0x154863eb71de4a34f88ea57450840eab1c71aba6`; QWA/WETH pair `0xdb98950D58c62B8299192300d47294F20C093847`):
1. buys a small amount of QWA (4,518.6 QWA for the 5 WETH flash loan);
2. calls `stake → unstake → stake → unstake …` **40 times** — each call runs one more `rebase()`, walking the epoch counter **36 → 70**, minting and distributing **35 epochs** of accumulated rewards to the (nearly sole) staker;
3. repays the flash loan → **+0.578272417 WETH (~$900)**.

**Loss: ~$900 (0.578 WETH).** Bug class: **re-entrant/repeatable rebase reward distribution — accumulated epoch rewards harvested by a single looping staker**.

| Field | Value |
|---|---|
| Date | ~September 6, 2023 (fork block **18,070,348**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `QWAStaking` `0x69422c7F237D70FCd55C218568a67d00dc4ea068` (`sQWA` `0xf5bF1f78…fBbC`) |
| Underlying / pool | QWA `0xc14F8A4C…e065`; QWA/WETH pair `0xdb98950D…3847` |
| Attacker | EOA `0x6ce9fa08…c9f6` / contract `0x154863eb…aba6` |
| Attack tx | `0xa4659632a983b3bfd1b6248fd52d8f247a9fcdc1915f7d38f01008cff285d0bf` |
| Loss | **+0.578272417 WETH (~$900)** |
| Bug class | Stale-epoch rebase harvest loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *QuantumWN_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "QuantumWN_exp" (rewrite)

40× stake/unstake forces 35 backlogged rebases (epochs 36 → 70) → **+0.578272417 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-QuantumWN_exp` forks Ethereum at block **18,070,348**:

- PoC: 5 WETH flash → 4,518.6 QWA → 40 loop → **0.578272417 WETH** (tx `0xa4659632…d0bf`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/access-control/missing-auth · vuln/governance/flash-loan-attack`.
