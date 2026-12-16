# 2022-08 — ANCH Token: the transfer hook rewards the pair 0.05% whenever sender or receiver is the DEX, and a 60× `skim(pair → pair)` loop compounds the free ANCH until 526 USDT drains out

**Incident summary:** **ANCH** (`ANCHToken` `0xA4f5d4aFd6b9226b3004dD276A9F778EB75f2e9e`, Solidity v0.8.15, optimizer 200 runs) is a BSC token traded in the **ANCH/USDT PancakeSwap V2 pair** `0xaD0dA05b9C20fa541012eE2e89AC99A864CC68Bb` (USDT `0x55d398326f99059fF775485246999027B3197955`). Its transfer logic (per Ancilia's disclosure and the CPMM-Exploiter paper) **checks whether the sender or receiver of a transfer is the DEX pair; if so, it rewards the counterparty 0.05% of the transfer amount**:

```solidity
// lines 11 and 13 of the token contract (Ancilia / CPMM-Exploiter):
// if (sender == DEX || receiver == DEX) → reward 0.05% to the receiver/sender
```

On **9–11 August 2022** (block **20,302,534**, tx reproduced in the registry at fork **20,302,534**; cpmm paper dates it 2022-08-09 and reports ~19.9K USD) the attacker turned this into a self-minting loop:
1. **Swapped BNB → ANCH** in the pair (so the attacker becomes an ANCH holder) and then **`ANCH.transfer(DEX, amount)`** — the token's hook credits the pair with the 0.05% reward (and the transfer moves the balance);
2. called **`Pair(DEX).skim(DEX)`** — which internally calls `ANCH.transfer(THIS, 253,000)` from the pair back to itself — another 0.05% reward to the pair each time, **~60 times in a loop** (the CPMM-Exploiter pseudocode: `for (uint i; i < 60; ++i) Pair(DEX_ADDR).skim(DEX_ADDR);`);
3. because `skim(pair→pair)` is a pair-involving transfer, **each iteration mints free ANCH into the attacker-accessible balance** ("the attacker could illegitimately trigger the reward mechanism by abusing the `skim` function"); after ~60 iterations the accumulated ANCH is swapped through the pair for **526.17 USDT** — draining **526.17 USDT** in the single PoC tx (the live campaign repeated the pattern; SlowMist lists total **~$10K**, the CPMM-Exploiter paper ~**19.9K USD**).

The registry's bug class: **"reflection-token accounting flaw — reward minted on AMM-pair transfers; abusable via `pair.skim()` self-transfers"**. The exploit was first disclosed by **Ancilia Inc** (`twitter.com/AnciliaInc/status/1557846766682140672`) and used a **DODO DPP flash loan** (`0xDa26Dd3c1B917Fbf733226e9e71189ABb4919E3f`) in the live run. The CPMM-Exploiter paper notes the interesting bit: "the ANCH exploit cannot be easily detected with existing tools… the bug needs to be triggered multiple times to generate profit" — each `skim` alone only pays 0.05%, below the 0.3% swap fee, so 60 loops are needed.

| Field | Value |
|---|---|
| Date | 9–11 August 2022 (block **20,302,534**) |
| Chain / block | BSC |
| Vulnerable contract | `ANCHToken` (ANCH) `0xA4f5d4aFd6b9226b3004dD276A9F778EB75f2e9e` (Solidity v0.8.15, optimizer 200 runs) — pair-involving transfer reward 0.05% |
| Victim pool | ANCH/USDT PancakeSwap V2 pair `0xaD0dA05b9C20fa541012eE2e89AC99A864CC68Bb`; quote USDT `0x55d398326f99059fF775485246999027B3197955` |
| Flash-loan source | DODO DPP pool `0xDa26Dd3c1B917Fbf733226e9e71189ABb4919E3f` |
| Attacker | per AnciliaInc disclosure (`x.com/AnciliaInc/status/1557846766682140672`) |
| Attack tx | PoC fork at block **20,302,534** |
| Loss | **526.17 USDT** in the single PoC tx (live campaign repeated; SlowMist ~$10K; CPMM-Exploiter paper ~$19.9K) |
| Bug class | Reflection-token accounting flaw — reward minted on AMM-pair transfers; abusable via `pair.skim()` self-transfers |

## Sources (analysis articles)

1. **Ancilia Inc** — disclosure thread on the ANCH exploit, 11 August 2022 — <https://x.com/AnciliaInc/status/1557846766682140672>
2. **CPMM-Exploiter (arXiv 2404.05297)** — *Automated Attack Synthesis for Constant Product Market Makers*, ANCH case study — <https://arxiv.org/html/2404.05297v1>
3. **SlowMist Hacked database** — *ANCH (2022-08)* — <https://hacked.slowmist.io/>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Ancilia Inc — disclosure (rewrite)

Ancilia flagged the ANCH token exploit on BSC: the token's **`transfer`** contains a special reward: if the **sender or the receiver** of a transfer is the DEX/pair (the ANCH-BSC-USD pair), it **rewards 0.05% of the transfer amount** to the receiver or sender. The attacker can **increase their ANCH token balance without making any payment**: after acquiring a small ANCH balance, they call `ANCH.transfer(DEX, …)` and then **`DEX.skim(...)` repeatedly**, which "makes the DEX send extraneous tokens to the address given as the argument, internally calling `ANCH.transfer(THIS, 253_000)`". Because each of these pair-involving transfers triggers the 0.05% reward, the attacker accumulates ANCH until the pair is nearly drained.

---

## 2. CPMM-Exploiter — ANCH case study (rewrite)

On **August 9, 2022**, an attacker exploited the **ANCH** token contract to extract approximately **19.9K USD** worth of stablecoins from the **ANCH-BSC-USD DEX** (Ancilia Inc., 2022). This happened because the attacker could **increase their ANCH token balance without making any payment**. In lines 11 and 13, the token contract checks whether the sender or receiver of the transfer is the DEX contract; if so, it **rewards 0.05% of the transfer amount** to the receiver or sender. Exploiting this behaviour, the attacker accumulated many ANCH tokens to nearly drain the ANCH-BSC-USD DEX.

Unfortunately, the ANCH exploit cannot be easily detected with existing tools: the key obstacle is that **this bug needs to be triggered multiple times to generate profit**. Existing fuzzers may produce test cases like `swapBNBtoANCH(); ANCH.transfer(DEX_ADDR);` which triggers the bug but is not profitable. The attacker can gain rewards from `ANCH.transfer(DEX, 253_000)` **and also** `DEX.skim(THIS)`; notably `skim` is a function that makes the DEX send extraneous tokens to the address given as the argument, internally calling `ANCH.transfer(THIS, 253_000)`. Since the ANCH token rewards only **0.05%** of the transfer amount, receiving the reward twice is not enough to offset the swap fees, which are typically 0.3% — so the attacker looped:

```solidity
function exploit() public {
    swapBNBtoANCH();
    ANCH.transfer(DEX_ADDR);
    // Increase attacker ANCH balance
    for (uint i; i < 60; ++i) Pair(DEX_ADDR).skim(DEX_ADDR);
}
```

---

## 3. SlowMist Hacked — entry (rewrite)

SlowMist's database records the ANCH incident on BSC in August 2022 at a reported loss of about **$10K** (contract-vulnerability class), noting the same reflection-reward/skim pattern as other "pair-rewards token" cases of the period.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-ANCH_exp` forks BSC at block **20,302,534** (Aug 11, 2022):

- The PoC takes a **DODO DPP flash loan** (`0xDa26Dd3c1B917Fbf733226e9e71189ABb4919E3f`), swaps into ANCH, **transfers ANCH to the pair** (`ANCH.transfer(DEX, …)`) and then loops **`pair.skim(pair)` ~60 times** — each pair-involving transfer pays the 0.05% reward, compounding free ANCH — and finally **drains 526.17 USDT** from the ANCH/USDT pair `0xaD0dA05b9C20fa541012eE2e89AC99A864CC68Bb`.
- Live: the campaign repeated the pattern; SlowMist lists **~$10K**, CPMM-Exploiter ~**19.9K USD**; disclosed by Ancilia.
- Registry notes: `ANCHToken` Solidity v0.8.15, optimizer 200 runs; bug class "reflection-token accounting flaw — reward minted on AMM-pair transfers; abusable via `pair.skim()` self-transfers".
