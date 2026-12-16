# 2025-07 — VDS (BSC): `deposit(AVD)` mints **5× VDS per AVD**, while sending VDS to the contract redeems **1:1 AVD** — the inconsistent mint/redeem ratio lets a flash-bought AVD round-trip multiply ~2.43×, sold for BSC-USD: +11,136 BSC-USD

**Incident summary:** `VDS` (`0x6ce69d7146dbaae18c11c36d8D94428623B29D5A`, BSC, source unverified; logic extension `0x1f428ffB964dE7d906278382bA8902E3290f83a1` delegatecalled by `deposit`, selector `b70c79f4`). From the live trace: `deposit(token, amount)` with **AVD** (`0x4Ec93ee81f25dA3C8e49F01533cfB734545190A8`, 6 decimals, fee-on-transfer) **mints 5 VDS per 1 AVD** (deposit 69,282,157,129 AVD → 346,410,785,645 VDS = ×5); **sending VDS to the VDS contract itself** acts as a redeem/burn returning AVD at **1:1** (168,205,391,822 VDS → 168,205,391,822 AVD). **The two rates are inconsistent** — deposit AVD → 5× VDS → redeem 1:1 AVD multiplies the attacker's AVD up to 5× for free (broken token economic invariant / price calculation / incorrect order of operations).

Attack (BSC, block **54,252,253** (fork block), **2025-07-16** (ts `0x6877e1d9` = 17:31:05 UTC), tx `0x0e01fd8798f970fd689014cb215e622aca8b7c8c243176c5b504e0043402e31f`; attacker EOA `0xa3e18e6028b1ca09433157cd6a5e807ffe705350`, contract `0x383794a0c68e5c8c050f8f361b26a22b3f60eccf`; Moolah zero-fee flash `0x8F73b65B4caAf64FBA2aF91cC5D4a2A1318E5D8C`; AVD/BSC-USD pair `0x7b63B359A9B614fa8A40ED40C7766366e89f6845`):
1. flash-borrows **20,000 BSC-USD** from Moolah (no fee);
2. buys **69,282.16 AVD** on PancakeSwap;
3. deposits all → mints **346,410.79 VDS** (5×);
4. redeems **168,205.39 VDS** by transferring to the VDS contract → receives 168,205.39 AVD (1:1) — already ≈2.43× the AVD bought;
5. sells the AVD (80% after fee-on-transfer) → 31,136.14 BSC-USD; repays 20,000 → **net +11,136.139 BSC-USD (~$11,136)**.

**Loss: ~$11,136 (11,136.14 BSC-USD).** Bug class: **broken token economic invariant — asymmetric mint/redeem exchange rate (5:1 mint vs 1:1 redeem)**.

| Field | Value |
|---|---|
| Date | 2025-07-16 (block **54,252,253**) |
| Chain / block | BSC |
| Vulnerable contract | `VDS` `0x6ce69d7146dbaae18c11c36d8D94428623B29D5A` (unverified) |
| Tokens | AVD `0x4Ec93ee8…90A8`; BSC-USD `0x55d398326f99059fF775485246999027B3197955` |
| Victim pool | AVD/BSC-USD pair `0x7b63B359A9B614fa8A40ED40C7766366e89f6845` |
| Attacker | EOA `0xa3e18e60…5350` / contract `0x383794a0…eccf` |
| Attack tx | `0x0e01fd8798f970fd689014cb215e622aca8b7c8c243176c5b504e0043402e31f` |
| Loss | **+11,136.139 BSC-USD** |
| Bug class | 5:1 mint vs 1:1 redeem |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-VDS_exp/VDS_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "VDS_exp" (rewrite)

Flash 20,000 BSC-USD → buy AVD → `deposit` mints 5× VDS → send VDS back redeems 1:1 AVD → sell → +11,136 BSC-USD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-VDS_exp` forks BSC at block **54,252,253**:

- PoC: 69,282.16 AVD → 346,410.79 VDS; redeem 168,205.39 AVD; **+11,136.139 BSC-USD** (tx `0x0e01fd87…e31f`).
- Registry notes: classes `vuln/logic/price-calculation · vuln/logic/incorrect-order-of-operations`.
