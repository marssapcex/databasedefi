# 2023-06 — Biswap V3Migrator: `migrate()` calls `pair.transferFrom(params.recipient, …)` with an **arbitrary caller-chosen `recipient`** and no auth check — the victim had approved the migrator, so anyone can migrate their 1,094.357 LP out (28.149 BTCB + 53,553.74 BSC-USD) into an attacker-owned V3 position: ~$72K

**Incident summary:** Biswap's **`V3Migrator`** (`0x839b0AFD0a0528ea184448E890cbaAFFD99C1dbf`, Solidity v0.8.16, optimizer 200 runs) is a periphery helper meant to move a user's Uniswap-V2-style LP into a Biswap V3 position. Its **`migrate(MigrateParams)`** takes a fully caller-supplied struct and, on its very first line, runs `IBiswapPair(params.pair).transferFrom(params.recipient, params.pair, params.liquidityToMigrate)` — pulling LP tokens out of an arbitrary `params.recipient` with **no check that `msg.sender` is that recipient** (the interface comment merely says `liquidityToMigrate` is "expected to be `balanceOf(msg.sender)`" — nothing enforces it). Because the victim had previously approved the migrator (normal precondition of the migrate flow), any attacker can drain the victim's LP.

Attack (BSC, fork at block **29,554,461**, 30 June 2023, tx `0xebe5248820241d8de80bcf66f4f1bfaaca62962824efaaa662db84bd27f5e47e`; victim LP holder `0x2978D920a1655abAA315BAd5Baf48A2d89792618`, victim pair Biswap V2 BTCB/BSC-USD `0x63b30de1A998e9E64FD58A21F68D323B9BcD8F85`; attacker EOA `0xa1E31b29f94296fc85FAc8739511360f279b1976`, contract `0x1d448E9661c5abFC732Ea81330c6439B0aA449b5`):
1. `migrate()` with `recipient = victim` → pulls the victim's **1,094.357 LP** and burns it; the underlying **28.149 BTCB + 53,553.74 BSC-USD** land in the migrator;
2. the attacker runs a **second `migrate()` against a self-deployed fake pair** reporting the same balances, redirecting the migrator's `safeTransfer` refund of real tokens to the attacker (lines 85-104);
3. the attacker ends with the victim's **28.149 BTCB** plus a Biswap V3 BTCB/USDT position (NFT id 1512, recipient = attacker) funded with the victim's 53,553.74 BSC-USD.

**Loss: ~$72K (the victim's entire BTCB/BSC-USD LP).** Bug class: **missing authorization — `transferFrom` from an attacker-chosen `recipient` whose approval was pre-granted**.

| Field | Value |
|---|---|
| Date | June 30, 2023 (fork at block **29,554,461**) |
| Chain / block | BSC |
| Vulnerable contract | `V3Migrator` `0x839b0AFD0a0528ea184448E890cbaAFFD99C1dbf` (v0.8.16, opt 200) — `migrate()` |
| Victim | LP holder `0x2978D920a1655abAA315BAd5Baf48A2d89792618` (1,094.357 LP) |
| Victim pair | Biswap V2 BTCB/BSC-USD `0x63b30de1A998e9E64FD58A21F68D323B9BcD8F85` |
| Attacker | EOA `0xa1E31b29…1976` / contract `0x1d448E96…49b5` |
| Attack tx | `0xebe5248820241d8de80bcf66f4f1bfaaca62962824efaaa662db84bd27f5e47e` |
| Loss | **~$72K (28.149 BTCB + 53,553.74 BSC-USD)** |
| Bug class | Unauthorized `migrate(recipient=victim)` LP theft |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Biswap_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Biswap_exp" (rewrite)

`migrate` pulls `transferFrom(params.recipient, pair, liquidity)` with no `msg.sender == recipient` check. Approve-approved victim → burn → fake-pair second migrate redirects refund → attacker gets 28.149 BTCB + V3 NFT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-Biswap_exp` forks BSC at block **29,554,461**:

- PoC: `migrate(victim)` → 1,094.357 LP → 28.149 BTCB + 53,553.74 USDC → fake-pair redirect (tx `0xebe52488…e47e`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-allowance · vuln/logic/missing-validation`.
