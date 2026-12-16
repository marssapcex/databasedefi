# 2022-12 — FPR: four distributor contracts expose `setAdmin(address)` with no access control, then admin-only `remaining(user, token)` sweeps the contract's whole balance — FPR and the FPR/USDT LP unwrapped for 28,094.70 USDT

**Incident summary:** **FPR** (`0xA9c7ec037797DC6E3F9255fFDe422DA6bF96024d`, Solidity v0.5.16, optimizer enabled, 999,999 runs) is a deflationary BEP-20 token whose project deployed **four "remaining"/dividend distributor contracts** — `0x81c5664be54d89E725ef155F14cf34e6213297B7`, `0xE2f0A9B60858f436e1f74d8CdbE03625b9bcc532`, `0x39eb555f…1BD3` and one holding LP tokens — that expose: **`setAdmin(address)`**, which sets the `admin` storage slot **with no access control whatsoever**, and **`remaining(address user, address token)`**, callable by `admin`, which reads `token.balanceOf(this)` and `token.transfer`s the entire balance to `user`. Because anyone can call `setAdmin`, anyone becomes admin of each distributor and then calls `remaining` to sweep the whole balance.

Attack (BSC, 14–15 December 2022; fork at block **23,904,152**, attack blocks 23,904,153 / 166 / 174; attacker EOA `0xE3104e645BC3f6fD821930a6a39EE509a0E87D3b`, contracts `0xe3293F89FD3B9336Ac2d514Ec4a90477ca94b0d8` and `0x5Dd07F8b12B8D5dBDF3664c2Fa7c37Da5048b462`; txs `0xec1b969e…78102f4a`, `0x1b661702…6d2a7dde6`, `0x43da4322…8fd0ebd81`, `0x1f8e8140…5f89ccacd3`):
1. for each of the **3 FPR-holding distributors**: `setAdmin(self)` → `remaining(self, FPR)` → dump the stolen FPR through the PancakeSwap **FPR/USDT pair** `0x039D05a19e3436c536bE5c814aaa70FcdbDde58b` for USDT;
2. for the **LP-holding distributor**: `setAdmin(self)` → `remaining(self, Pair)` → `removeLiquidity` to unwrap the stolen LP into USDT + FPR, then dump the FPR for more USDT.

**Net result: 28,094.70 USDT (~$28,095)** extracted in a single atomic transaction — no flash loan, no oracle trick, just a public `setAdmin` that should have been `onlyOwner`. Bug class: **missing access control on admin setter (`setAdmin`) + admin-gated withdrawal (`remaining`) ⇒ public theft of contract-held tokens and LP**.

| Field | Value |
|---|---|
| Date | Dec 14–15, 2022 (fork block **23,904,152**; attack blocks 23,904,153 / 166 / 174) |
| Chain / block | BSC |
| Vulnerable contracts | 4 FPR distributors, incl. `0x81c5664be54d89E725ef155F14cf34e6213297B7`, `0xE2f0A9B60858f436e1f74d8CdbE03625b9bcc532`, `0x39eb555f…1BD3` — public `setAdmin(address)` |
| Victim token / pool | FPR `0xA9c7ec037797DC6E3F9255fFDe422DA6bF96024d` (v0.5.16); FPR/USDT pair `0x039D05a19e3436c536bE5c814aaa70FcdbDde58b` |
| Attacker EOA | `0xE3104e645BC3f6fD821930a6a39EE509a0E87D3b` |
| Attacker contracts | `0xe3293F89FD3B9336Ac2d514Ec4a90477ca94b0d8`, `0x5Dd07F8b12B8D5dBDF3664c2Fa7c37Da5048b462` |
| Attack txs | `0xec1b969e…78102f4a`, `0x1b661702…6d2a7dde6`, `0x43da4322…8fd0ebd81`, `0x1f8e8140…5f89ccacd3` |
| Loss | **~$28,095 (28,094.70 USDT)** |
| Bug class | Missing access control on `setAdmin` + admin-gated `remaining` sweep |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FPR_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FPR_exp" (rewrite)

FPR is a deflationary BEP-20 with several "distributor" contracts holding FPR and, in one case, the FPR/USDT LP. Each exposes `setAdmin(address)` **with no access control** and `remaining(address user, address token)` which, as `admin`, transfers `token.balanceOf(this)` to `user`. Anyone can call `setAdmin`.

The attacker: on the 3 FPR-holding distributors — `setAdmin(self)` → `remaining(self, FPR)` → dump FPR for USDT through the pair; on the LP-holding distributor — `setAdmin(self)` → `remaining(self, Pair)` → `removeLiquidity` → dump FPR. Net **28,094.70 USDT** in a single atomic transaction, no flash loan.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-FPR_exp` forks BSC at block **23,904,152**:

- PoC: `setAdmin` on 4 distributors → `remaining` sweep → FPR dumped via pair `0x039D…e58b`, LP removed → **28,094.70 USDT** (txs `0xec1b969e…`, `0x1b661702…`, `0x43da4322…`, `0x1f8e8140…`).
- Registry notes: FPR v0.5.16 optimizer 999,999 runs; bug class "missing access control on admin setter (`setAdmin`) + admin-gated withdrawal (`remaining`)".
