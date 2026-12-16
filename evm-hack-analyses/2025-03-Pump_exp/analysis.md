# 2025-03 — Pump / TiPTAG launchpad (BSC): the Pump token template's **pre-listing liquidity seeding** is permissionless — anyone can call it and have the token contract's own liquidity committed into the freshly-created PancakeSwap V2 pair, then swap the seeded WBNB out: 11.29 BNB (~$6.4K)

**Incident summary:** **Pump** (`0xa77253Ac630502A35A6FcD210A01f613D33ba7cD`, BSC) is a launchpad deploying `Token` contracts (Pump/TiPTAG template; e.g. **TAGAIFUN** `0x09762e00Ce0DE8211F7002F70759447B1F2b1892`) that bond and then list on PancakeSwap V2 against WBNB. The template's **pre-listing liquidity seeding** function has **no access control** (missing auth / incorrect state transition): the function is meant to be called once by the launcher to seed the token/WBNB pair from the token contract's own inventory, but any caller can invoke it — and then trade against the seeded liquidity. The exploit drains **4 Pump/TiPTAG tokens in one tx** (TAGAIFUN, GROK, PEPE, TEST).

Attack (BSC, tx/output; attacker EOA `0x5d6e908c4cd6eda1c2a9010d1971c7d62bdb5cd3`, contract `0x0e220c6c52d383869a5085ef074b6028254b3462`):
1. for each of the four listed tokens, calls the permissionless liquidity-seeding entry point, forcing the token contract to commit its own tokens into the token/WBNB PancakeSwap V2 pair;
2. swaps the seeded WBNB side / the attacker's allocation out through the pool;
3. net **+11.29 BNB (~$6.4K)**.

**Loss: ~11.29 BNB (~$6.4K).** Bug class: **permissionless pre-listing liquidity seeding**.

| Field | Value |
|---|---|
| Date | March 2025 |
| Chain / block | BSC |
| Vulnerable contract | `Token` (Pump/TiPTAG template), e.g. TAGAIFUN `0x09762e00Ce0DE8211F7002F70759447B1F2b1892` |
| Launchpad | `Pump` `0xa77253Ac630502A35A6FcD210A01f613D33ba7cD` |
| Victim tokens | TAGAIFUN, GROK, PEPE, TEST (each token/WBNB pair) |
| Attacker | EOA `0x5d6e908c…5cd3` / contract `0x0e220c6c…3462` |
| Loss | **~11.29 BNB (~$6.4K)** |
| Bug class | Permissionless liquidity seeding |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-Pump_exp/Pump_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Pump_exp" (rewrite)

Call the unguarded seeding function on 4 launchpad tokens → swap seeded WBNB out → 11.29 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-Pump_exp` reproduces the exploit:

- PoC: 4 tokens in one tx; **+11.29 BNB (~$6.4K)**.
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition`.
