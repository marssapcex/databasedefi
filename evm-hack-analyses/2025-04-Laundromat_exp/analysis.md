# 2025-04 — Laundromat mixer (ETH): `deposit()` has the payment check **commented out** (`//if(msg.value != payment) throw;`) — register attacker public keys for free until the ring is full, then forge a ring signature and `withdraw()` the honest depositor's 1 ETH

**Incident summary:** **`Laundromat`** (`0x934cbbE5377358e6712b5f041D90313d935C501C`, Ethereum, Solidity **v0.4.4**, optimizer 200) is an ancient on-chain mixer implementing a **linkable ring signature** scheme over secp256k1 (EC math delegated to `ArithLib` `0x600ad7b57f3e6aeee53acb8704a5ed50b60cacd6`: `jmul`, `jsub`, `jdecompose`, `hash_pubkey_to_pubkey`). Fixed ring size `participants` and fixed `payment`: each participant `deposit(pubkey1, pubkey2)` with `payment`; once full, any participant proves ring membership and withdraws `payment`. The security model assumes each slot is backed by one real fee-paying independent participant — destroyed by a single commented-out line in `deposit()` (Laundromat.sol:82-89): `function deposit(uint _pubkey1, uint _pubkey2) payable { //if(msg.value != payment) throw; if(gotParticipants >= participants) throw; pubkeys1.push(_pubkey1); pubkeys2.push(_pubkey2); gotParticipants++; }` — the payment check is **disabled**. At the fork block the contract had sat dormant since ~2016 with `participants = 5`, `payment = 1 ETH`, `gotParticipants = 1`, and a **1 ETH balance** (one honest depositor in slot 0). Missing access/payment validation → free ring membership → forgeable ring signature.

Attack (Ethereum mainnet, block **22,222,687** (fork **22,222,686**), **2025-04-08**, tx `0x08ffb5f7ab6421720ab609b6ab0ff5622fba225ba351119c21ef92c78cb8302c`; attacker EOA `0xd6BE07499d408454D090c96bd74A193F61f706F4`, contract `0x2E95CFC93EBb0a2aACE603ed3474d451E4161578`):
1. calls `deposit(pubkey1, pubkey2)` for the remaining 4 slots **with zero ETH** — all keys the attacker's;
2. the ring is now full and attacker-dominated; it produces a valid ring signature and `withdraw()`s;
3. net **+1.0 ETH** — the honest depositor's entire stake.

**Loss: 1.0 ETH.** Bug class: **missing access/payment validation → free ring membership → forgeable ring signature**.

| Field | Value |
|---|---|
| Date | 2025-04-08 (block **22,222,687**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Laundromat` `0x934cbbE5377358e6712b5f041D90313d935C501C` (v0.4.4) |
| Helper | `ArithLib` `0x600ad7b57f3e6aeee53acb8704a5ed50b60cacd6` |
| Attacker | EOA `0xd6BE0749…06F4` / contract `0x2E95CFC9…1578` |
| Attack tx | `0x08ffb5f7ab6421720ab609b6ab0ff5622fba225ba351119c21ef92c78cb8302c` |
| Loss | **+1.0 ETH** |
| Bug class | Commented-out payment check in `deposit` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-Laundromat_exp/Laundromat_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Laundromat_exp" (rewrite)

Free `deposit` fills ring with attacker keys → ring signature → withdraw 1 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-Laundromat_exp` forks Ethereum at block **22,222,686**:

- PoC: participants 5, gotParticipants 1, payment 1 ETH; **+1.0 ETH** (tx `0x08ffb5f7…302c`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/auth/signature-validation`.
