# 2025-02 — HenloKart (Base): `Transfers.transferEth` authorizes an outbound ETH payment whenever **`from == msg.sender`** — not when `msg.value` covers it — and `cancelCommitment`'s lock check is **inverted** (`lockedUntil < block.timestamp` reverts only after expiry) — commit with 0 value, then cancel immediately to refund from the contract's own balance: 0.59 ETH

**Incident summary:** **HenloKart** (ERC1967/UUPS proxy `0x27faFC210e4B240786d9EF3Aa44399Fb7E107F6f`, impl `0x5E30de…`, Base, Solidity v0.8.24, optimizer 10,000 runs) is an on-chain hamster-racing game: players stake `betSize * count` of a bet token against a registered hamster via `commitToRace(player, agent, betToken, tokenId, betSize, deadline, count)`, races via `executeRace(commitmentHashes)` (4 commitments), and refund via `cancelCommitment(commitmentHash)` (restricted to the original player, gated by `commitmentLockPeriod` = 1 day from `initialize`). ETH is a first-class bet token (`initialize` enables `address(0)` and bet sizes 0 / 0.001 / 0.01 ether, HenloKart.sol:56-61). Two independent logic bugs in the ETH path combine: **first**, `Transfers.transferEth` authorizes an outbound ETH payment whenever `from == msg.sender` instead of requiring `msg.value`, so a **zero-value** commitment is "funded" from the contract's own balance; **second**, the cancellation lock check is inverted — `cancelCommitment` reverts with `CommitmentLocked` only when `lockedUntil < block.timestamp`, i.e. only *after* the lock has expired — so a fresh commitment can be cancelled immediately. Net: commit with 0 value, cancel to refund from the contract's balance.

Attack (Base, block **26,884,275**, **2025-02**, tx `0xf9ccb244be71ce3ff8c61021dc43a51c21bd1e11d73e61e64d05a9218f832c7e`; attacker EOA `0xc2B2197ca4B2eE3b4EB61Fc59E6D592d04a2e26A`, contract `0xBB7cef7b870BdB80CdD2857785AD7E84303B5625`):
1. calls `commitToRace` with `betToken = address(0)` (ETH) and **zero value** — allowed because `transferEth` only checks `from == msg.sender`;
2. immediately calls `cancelCommitment` — the inverted lock check lets it through, refunding the bet amount out of the contract's own ETH balance to the attacker;
3. net **0.59 ETH** (reported by @KeyInfo).

**Loss: 0.59 ETH.** Bug class: **native-token helper authorized by `from == msg.sender` + inverted cancellation lock**.

| Field | Value |
|---|---|
| Date | 2025-02 (block **26,884,275**) |
| Chain / block | Base |
| Vulnerable contract | HenloKart proxy `0x27faFC210e4B240786d9EF3Aa44399Fb7E107F6f` (impl `0x5E30de…`) |
| Attacker | EOA `0xc2B2197c…e26A` / contract `0xBB7cef7b…5625` |
| Attack tx | `0xf9ccb244be71ce3ff8c61021dc43a51c21bd1e11d73e61e64d05a9218f832c7e` |
| Loss | **0.59 ETH** |
| Bug class | Zero-value commit + inverted lock |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-HenloKart_exp/HenloKart_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "HenloKart_exp" (rewrite)

0-value ETH `commitToRace` → inverted lock allows `cancelCommitment` right away → refund from contract ETH balance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-HenloKart_exp` forks Base at block **26,884,275**:

- PoC: **0.59 ETH** (tx `0xf9ccb244…2c7e`).
- Registry notes: classes `vuln/logic/wrong-condition · vuln/logic/incorrect-state-transition · vuln/logic/missing-validation · vuln/dependency/unchecked-return-value`.
