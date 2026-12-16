# 2025-05 — RICE / BentoBox-clone (Base): `setMasterContractApproval(user, masterContract, true, 0, 0, 0)` accepts **v=r=s=0 — no signature and no `msg.sender == user` check** — register your own master contract, get operator rights over any depositor, `withdraw` their 22.19M RICE: 34.52 WETH

**Incident summary:** The unverified contract at `0xcfE0DE4A50C80B434092f87e106DFA40b71A5563` (Base) is a **BentoBox/DegenBox clone** (selectors, layouts and events `LogRegisterProtocol`, `LogSetMasterContractApproval`, `LogWithdraw` match Sushi BentoBox byte-for-byte, including `withdraw(token, from, to, amount, share)`). In a correct BentoBox, `setMasterContractApproval` requires **either** `msg.sender == user` **or** a valid EIP-712 signature `(v, r, s)` from `user` authorising a *registered* master contract. **This clone enforced neither** — a broken access-control / signature-verification path. Missing auth → full operator rights over any depositor's vault balance.

Attack (Base, block **30,655,996** (forked at 30,655,995), **2025-05-24**, tx `0x8421c96c1cafa451e025c00706599ef82780bdc0db7d17b6263511a420e0cf20`; attacker EOA `0x2a49c6fd18bd111d51c4fffa6559be1d950b8eff`, contract `0x7ee23c81995fe7992721ac14b3af522718b63f8f`):
1. `registerProtocol()` — permissionlessly registers its own attack contract as a "master contract";
2. `setMasterContractApproval(victim 0x49876a20…3455, attackContract, true, 0, 0, 0)` — grants operator rights **with v=0, r=0, s=0, no signature at all**;
3. `withdraw(RICE 0xf501E4c5…cd9c, victim, attackContract, 22_189_176.5e18, …)` — pulls the victim's whole **22,189,176.5 RICE** deposit;
4. routes RICE → USDT (Uni V3) → USDC → WETH (Aerodrome Slipstream);
5. net **+34.52 WETH (~$88.1K)**, zero capital (gas only).

**Loss: ~34.52 WETH ($88.1K).** Bug class: **broken access control / signature verification — approval set without authentication**.

| Field | Value |
|---|---|
| Date | 2025-05-24 (block **30,655,996**) |
| Chain / block | Base |
| Vulnerable contract | BentoBox clone `0xcfE0DE4A50C80B434092f87e106DFA40b71A5563` |
| Victim | depositor `0x49876a20bB86714e98A7E4d0a33d85a4011b3455` (22,189,176.5 RICE) |
| Token | RICE `0xf501E4c51dBd89B95de24b9D53778Ff97934cd9c` |
| Attacker | EOA `0x2a49c6fd…8eff` / contract `0x7ee23c81…3f8f` |
| Attack tx | `0x8421c96c1cafa451e025c00706599ef82780bdc0db7d17b6263511a420e0cf20` |
| Loss | **+34.52 WETH (~$88.1K)** |
| Bug class | Signature-less `setMasterContractApproval` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-RICE_exp/RICE_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "RICE_exp" (rewrite)

`registerProtocol` → `setMasterContractApproval(victim, attacker, true, 0,0,0)` → `withdraw` 22.19M RICE → swap to WETH → 34.52 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-RICE_exp` forks Base at block **30,655,995**:

- PoC: 22,189,176.5 RICE → **+34.52 WETH (~$88.1K)** (tx `0x8421c96c…cf20`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/auth/signature-validation`.
