# 2026-06 — DTXT: DTXT Exploit — 1-Wei USDT Donation Misclassifies a Sell as a Liquidity Add (Fee Bypass + Stale-Reserve Drain)

**Incident summary:** 1. DTXT is a fee-on-transfer token. On a *sell* (a transfer to the AMM pair) it skims a 5% destroy/dividend fee in _transfer (DTXT.sol:933-940). But before charging any fee it asks _isLiquidity(from, to) (DTXT.sol:948-962) whether the transfer is actually a liquidity *add* — and if so, it forwards the full amount fee-free (DTXT.sol:895-899). 2. The add-liquidity heuristic is trivially spoofable. The pair's token0 is USDT, not DTXT, so _isLiquidity decides "this is an add" purely by checking whether the pair's *USDT* balance is greater than its cached reserve0 (bal0 > r0). It never looks at the DTXT side at all. 3. The attacker pre-positions the pool with a Moolah USDT flash loan: add DTXT/USDT liquidity, then immediately removeLiquidity so DTXT's *del-liquidity* branch hands back the LP'd DTXT, leaving the attack contract holding ~350.14M DTXT and the pool shrunk back to ~35,637 USDT / ~5.94M DTXT. 4. The attacker then sends 1 wei of USDT straight to the pair (DTXT_exp.sol:142). Now bal0 (USDT) = r0 + 1 > r0, so the *next* DTXT transfer into the pair is classified as an "add." 5. The

**Loss: ~35,041.11 USDT drained from the DTXT/USDT PancakeSwap pair (the pool's entire ~35,637 USDT reserve, net of the swap math).** Bug class: **vuln/logic/wrong-condition · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC / 102,432,239 / June 2026 |
| Chain / block | BSC / 102,432,239 / June 2026 |
| Vulnerable contract | DTXT token — 0xAc9Bf7C320d4cE2D0ac978B83955Dd67351897D2 |
| Victim / pool | DTXT/USDT PancakeV2 pair — 0x90BfC1dBc878bA54858bA8A635B3DAebd2aC6c01 |
| Attacker | 0xd304ea1592f733e0A46436A01fe54bD504009526 |
| Attacker contract | 0x3065bc8ed8bd53bdc3fd4633c3097c40726b5f5f |
| Attack tx | 0x07ba2ccf2b5c1aaca4c017af4fe87762a73ef7177f6ea8bb569367e908a0671d |
| Loss | ~35,041.11 USDT drained from the DTXT/USDT PancakeSwap pair (the pool's entire ~35,637 USDT reserve, net of the swap math) |
| Bug class | vuln/logic/wrong-condition · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-DTXT_exp/DTXT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-DTXT_exp" (rewrite)

1. DTXT is a fee-on-transfer token. On a *sell* (a transfer to the AMM pair) it skims a 5% destroy/dividend fee in _transfer (DTXT.sol:933-940). But before charging any fee it asks _isLiquidity(from, to) (DTXT.sol:948-962) whether the transfer is actually a liquidity *add* — and if so, it forwards the full amount fee-free (DTXT.sol:895-899). 2. The add-liquidity heuristic is trivially spoofable. The pair's token0 is USDT, not DTXT, so _isLiquidity decides "this is an add" purely by checking whether the pair's *USDT* balance is greater than its cached reserve0 (bal0 > r0). It never looks at the DTXT side at all. 3. The attacker pre-positions the pool with a Moolah USDT flash loan: add DTXT/USDT liquidity, then immediately removeLiquidity so DTXT's *del-liquidity* branch hands back the LP'd DTXT, leaving the attack contract holding ~350.14M DTXT and the pool shrunk back to ~35,637 USDT / ~5.94M DTXT. 4. The attacker then sends 1 wei of USDT straight to the pair (DTXT_exp.sol:142). Now bal0 (USDT) = r0 + 1 > r0, so the *next* DTXT transfer into the pair is classified as an "add." 5. The

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-DTXT_exp`: loss ~35,041.11 USDT drained from the DTXT/USDT PancakeSwap pair (the pool's entire ~35,637 USDT reserve, net of the swap math); date BSC / 102,432,239 / June 2026.
- Registry classes: `vuln/logic/wrong-condition · vuln/oracle/price-manipulation`.
