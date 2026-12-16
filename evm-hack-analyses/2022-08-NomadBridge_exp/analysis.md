# 2022-08 — Nomad Bridge: a June upgrade initialized `committedRoot` to `0x00`, so `acceptableRoot(0)` is true and every forged message is "proven" — ~$190M drained by copycats in hours

**Incident summary:** **Nomad** is a cross-chain bridge (Ethereum side). Its **`Replica`** contract (`0xb92336759618f55bd0f8313bd843604592e27bd8`, proxy `0x5D94309E5a0090b165FA4181519701637B6DAEBA`, Solidity v0.7.6, optimizer 999,999 runs) held the core message-validation logic via `BridgeRouter` (`0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3`, logic `0x15fdA9F60310d09FEA54E3c99d1197DfF5107248`). The June 2022 upgrade tx `0x53fd92771d2084a9bf39a6477015ef53b7f116c79d98a21be723d06d79024cad` **mis-initialized `Replica` with `committedRoot = 0x00`**, which set `confirmAt[bytes32(0)] = 1` — pre-approving the zero root. The new `process()` logic `require(acceptableRoot(messages[_messageHash]), "!proven")` then **always accepted unproven messages**, because Solidity's missing-key default for `messages[_messageHash]` is `bytes32(0)` and `acceptableRoot(0x00)` was `true`. **On 1 August 2022 at 21:32 UTC** the first attacker called **`process()`** with a fabricated message naming themselves recipient — no flash loan, no key, no signature — taking **~$2.3M** in one transaction (PoC mirrors the 100 WBTC claim tx `0xa5fe9d044e4f3e5aa5bc4c0709333cd2190cba0f4e7f16bcf73f49f83e4a5460`). As soon as the first call was visible on-chain, **anyone could copy the transaction and swap in their own address**: **300+ addresses / ~960 transactions** (Coinbase/Veridise) — "88% of unique addresses were copycats" — drained the bridge's **~$190M** (Coinbase: $186M+ between 21:32 UTC Aug 1 and 05:49 UTC Aug 2; USDC, WETH, WBTC, CQT the largest) — the balance went "from ~$190 million… to around $1,800" by the next morning. Roughly 34% of the funds sat untouched for a while; some whitehats returned funds. The registry's PoC (`2022-08-NomadBridge_exp`) forks mainnet at block **15,259,100** and reproduces a single **100 WBTC (~$2.3M) claim**. Fix/lesson: "validate initializer parameters — reject zero addresses, zero roots, zero weights, zero thresholds at deployment. The cost is one `require` statement."

| Field | Value |
|---|---|
| Date | 1–2 August 2022 (start 21:32 UTC Aug 1; fork block **15,259,100**) |
| Chain / block | Ethereum mainnet (Nomad Bridge) |
| Vulnerable contract | `Replica` logic `0xb92336759618f55bd0f8313bd843604592e27bd8` (proxy `0x5D94309E5a0090b165FA4181519701637B6DAEBA`); victim funds in `BridgeRouter` proxy `0x88A69B4E698A4B090DF6CF5Bd7B2D47325Ad30A3` |
| Trigger | `Replica` initialized with `committedRoot = 0x00` → `confirmAt[0x00] = 1` (upgrade tx `0x53fd92771d2084a9bf39a6477015ef53b7f116c79d98a21be723d06d79024cad`) |
| Attacker | permissionless — any EOA (first exploiter 0xb5c5…590e per Coinbase's sample payload); 300+ copycat addresses |
| Attack tx / PoC | PoC replays `0xa5fe9d044e4f3e5aa5bc4c0709333cd2190cba0f4e7f16bcf73f49f83e4a5460` (100 WBTC ≈ $2.3M) |
| Loss | **~$190M** (~$186M+ in hours; USDC, WETH, WBTC, CQT); PoC: 100 WBTC (~$2.3M) |
| Bug class | Broken message-authentication invariant — un-initialized / fraudulent Merkle root treated as a valid (`acceptableRoot`) proof root |

## Sources (analysis articles)

1. **Coinbase** — *Nomad Bridge incident analysis* (and Coinbase blog follow-up), 9 August 2022 — <https://www.coinbase.com/blog/nomad-bridge-incident-analysis>
2. **Veridise** — *Bridge misconfiguration vulnerability: Nomad $190M exploit*, July 2026 — <https://veridise.com/blog/audit-insights/bridge_misconfiguration_nomad_190m_exploit/>
3. **Ancilar (Block Magnates)** — *The 48-Hour Bridge Exploit…*, May 2026 — <https://blog.blockmagnates.com/the-48-hour-bridge-exploit-that-could-have-been-caught-in-threat-modeling-a-forensic-breakdown-79a0812794c0>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Coinbase — "Nomad Bridge incident analysis" (rewrite)

On **August 1, 2022**, Nomad Bridge suffered the fourth-largest DeFi hack with **more than $186M stolen in just a few hours**. Interestingly the initialization parameter **`committedRoot` was set to 0**. As a result the **`confirmAt`** map now has a value of **1 for a 0 entry** that, from April to this day, persisted.

The vulnerability appears in the scenario when **fraudulent messages**, not present in the trusted `messages[]` map, are sent directly to the **`process()`** method. Here `messages[_messageHash]` returns a default null value for non-existent entries, so **`acceptableRoot()` is called as `require(acceptableRoot(0))`**; in turn `acceptableRoot()` performs a lookup against the `confirmAt[]` map with a null value. **Over $186M in ERC-20 tokens were stolen from the Nomad Bridge between August 1, 2022 at 21:32 UTC and August 2, 2022 at 05:49 UTC.** The largest volumes were **USDC**, followed by WETH, WBTC and CQT. Within the first hour only WBTC and WETH were stolen, then several other ERC-20s.

The transaction succeeded **even without providing a necessary proof** by triggering the vulnerability in `acceptableRoot()` with a **`0x0000…0000` root hash** value. The sample `process()` payload from `0xb5c5…590e` was reused. **In total, 88% of addresses conducting the exploits were identified as copycats**, stealing about **$88M**; most used a variation of the original exploit by modifying targeted tokens, amounts, and recipient addresses. More than 88% of unique addresses called the vulnerable contract directly with the `928bc4b2` selector — **`process(bytes)`** — while the rest used intermediary contracts such as `1cff79cd` (`execute(address,bytes)`). Approximately **34% of funds continued to sit untouched**.

---

## 2. Veridise — "Bridge misconfiguration vulnerability: Nomad $190M exploit" (rewrite)

Nomad was a cross-chain bridge on Ethereum. Its **`Replica`** contract held the core validation logic: a message was processed only if its hash mapped to a trusted Merkle root. A message with no corresponding root entry was unproven and should have been rejected.

During a routine upgrade in **June 2022**, the trusted root was **initialized to `0x00`**. On **August 1**, weeks after that value went live, someone called **`process()`** with a fabricated message listing themselves as the recipient of funds they had never deposited — and the call succeeded. The **first transaction drained about $2.3M**; once the first successful call was visible on-chain, **anyone could copy the transaction and swap in their own address**; hundreds of copycat accounts did, and the bridge's roughly **$190M in liquidity was gone within hours**.

The upgrade initialized the `Replica`'s `_committedRoot` to `bytes32(0)`, which set `confirmAt[bytes32(0)]` to 1. A root is trusted when `confirmAt[root]` is non-zero and smaller than the current timestamp. Since unproven messages default to a root of `bytes32(0)`, **after the upgrade every unproven message was processed as though it had been proven**. The configuration error violated a key invariant: `process()` must never succeed when a message has a proof entry of zero — `!finished(r.process(m), old(r.messages(h.getMessageHash(m))) = bytes32(0))`. Before the June upgrade the invariant held; after it, the first well-formed call broke it, and the funds sat exposed for weeks.

---

## 3. Ancilar / Block Magnates — forensic breakdown (rewrite)

On **August 1, 2022**, the bridge had roughly **$190 million** sitting in its contracts; by the next morning the balance was around **$1,800**. Old logic (safe): `require(messages[_messageHash] == MessageStatus.Proven, "!proven")`; new logic (broken): `require(acceptableRoot(messages[_messageHash]), "!proven")`. In Solidity, a mapping key never written returns the default value — for `bytes32`, `0x00` — so any new message hash returned `0x00`. And `initialize()` had pre-approved the zero root: `committedRoot = _committedRoot; confirmAt[_committedRoot] = 1;`. The committed root initialized to `0x00` **pre-approved `0x00` as a valid root**, so `acceptableRoot(0x00)` **always returned true**. Every fabricated, unsigned, never-validated message passed verification. The first attacker didn't need a flash loan, a private key, or a validator signature — they just called `process()` with a payload naming themselves recipient; the contract said yes. Within hours, **300+ addresses copied the technique**, draining **$190M across roughly 960 transactions**. Lesson: **validate initializer parameters** — reject zero addresses, zero roots, zero weights, zero thresholds at deployment.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-NomadBridge_exp` forks mainnet at block **15,259,100**:

- The PoC calls **`Replica` `0xb9233675…7bd8`'s `process()`** with a forged message whose `messages[hash]` is `bytes32(0)`; `acceptableRoot(0)` returns true because `confirmAt[0x00] = 1` from the mis-initialized `committedRoot`, and **`BridgeRouter`** pays out **100 WBTC (~$2.3M)** in the replayed tx `0xa5fe9d04…5460` — the same shape as the live opening claim.
- Live: **~$190M** (~$186M+ between 21:32 UTC Aug 1 and 05:49 UTC Aug 2) drained across **300+ addresses / ~960 txs**, 88% copycats; largest tokens USDC, WETH, WBTC, CQT; the trigger upgrade tx is `0x53fd9277…4cad`.
- Registry notes: `Replica` Solidity v0.7.6+commit.7338295f, optimizer 999,999 runs; bug class "broken message-authentication invariant — un-initialized / fraudulent Merkle root treated as a valid (`acceptableRoot`) proof root".
