# 2026-04 — QNT_EIP7702_BatchCall: <!-- non-defihacklabs -->

**Incident summary:** 1. A QNT reserve is controlled under the authority of admin EOA 0xc6ddf907…. 2. That EOA is EIP-7702-delegated to BatchExecutor 0x95538e1c… (designator code 0xef0100 || delegate). 3. BatchExecutor exposes BATCHER() = BatchCall 0x044dc3… and treats that BatchCall as an authorized owner (isOwner(BatchCall) == true). 4. BatchCall.batch(address[],bytes[]) has no caller auth — any EOA can supply targets + calldatas. 5. Attacker CREATE (nonce 0) constructor drives the open batch path, transfers all 1,988.5465 QNT out of the reserve wallet, multi-hop swaps, and realizes ~54.93 ETH on the attacker EOA. This is a smart-contract access-control bug (open batch) composed with a dangerous 7702 admin setup — not pure private-key theft. Once the EOA delegated to the bad executor design, any caller could invoke the open batch path in the admin's authority. On-chain evidence (attack tx logs): 1. Custom execute event from RESERVE encoding transfer(0x5a81…, 1988.5465e18). 2. QNT Transfer(RESERVE → intermediate, 1988546547972979064297). 3. Subsequent DEX swaps (Balancer, Uniswap-style pools, Permit2, Ba

**Loss: 1,988.546547972979064297 QNT (exact wei: 1988546547972979064297) → swapped to ~54.93 ETH.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/dependency/unsafe-external-call**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 24978302 (attack in 24978303) / ~2026-04-29 |
| Chain / block | Ethereum mainnet / fork 24978302 (attack in 24978303) / ~2026-04-29 |
| Vulnerable contract | BatchCall — 0x044dc3e39c566a95011e272ec800dbd2cc9c057c (permissionless batch) |
| Victim / pool | 0x4a220E6096B25EADb88358cb44068A3248254675 |
| Attacker | 0xe6dE6836F3fDC9ea186E267634DCa95a4a3672eF |
| Attacker contract | 0xf2108E4C4472ab542e90bE5e8D8E258F50c4de56 (CREATE in attack tx, nonce 0) |
| Attack tx | 0x4f31f68d… (entire drain in constructor) |
| Loss | 1,988.546547972979064297 QNT (exact wei: 1988546547972979064297) → swapped to ~54.93 ETH |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/dependency/unsafe-external-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-QNT_EIP7702_BatchCall_exp/QNT_EIP7702_BatchCall_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-QNT_EIP7702_BatchCall_exp" (rewrite)

1. A QNT reserve is controlled under the authority of admin EOA 0xc6ddf907…. 2. That EOA is EIP-7702-delegated to BatchExecutor 0x95538e1c… (designator code 0xef0100 || delegate). 3. BatchExecutor exposes BATCHER() = BatchCall 0x044dc3… and treats that BatchCall as an authorized owner (isOwner(BatchCall) == true). 4. BatchCall.batch(address[],bytes[]) has no caller auth — any EOA can supply targets + calldatas. 5. Attacker CREATE (nonce 0) constructor drives the open batch path, transfers all 1,988.5465 QNT out of the reserve wallet, multi-hop swaps, and realizes ~54.93 ETH on the attacker EOA. This is a smart-contract access-control bug (open batch) composed with a dangerous 7702 admin setup — not pure private-key theft. Once the EOA delegated to the bad executor design, any caller could invoke the open batch path in the admin's authority. On-chain evidence (attack tx logs): 1. Custom execute event from RESERVE encoding transfer(0x5a81…, 1988.5465e18). 2. QNT Transfer(RESERVE → intermediate, 1988546547972979064297). 3. Subsequent DEX swaps (Balancer, Uniswap-style pools, Permit2, Ba

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-QNT_EIP7702_BatchCall_exp`: loss 1,988.546547972979064297 QNT (exact wei: 1988546547972979064297) → swapped to ~54.93 ETH; date Ethereum mainnet / fork 24978302 (attack in 24978303) / ~2026-04-29.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/broken-logic · vuln/dependency/unsafe-external-call`.
