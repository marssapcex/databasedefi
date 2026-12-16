# 2026-08 — FloatProtocol: Float Protocol Hypervisor — Uniswap V3 spot-priced deposit/withdraw sandwich

**Incident summary:** Float's Hypervisor (Gamma/Visor concentrated-liquidity vault) prices LP shares off getTotalAmounts(), which values the Uni V3 position at the pool's instantaneous slot0 — no TWAP, no deviation guard on the permissionless deposit/withdraw path (whitelist disabled). Two hypervisors share one pool, so one tick move prices both. Inside a Morpho 1,000 WETH flash + a V2 flash-swap of 120,000 token0: 1. V3 dump 114,000 token0 → WETH (skew slot0 down). 2. Deposit (2000 / 200) into Hypervisor A and (4000 / 400) into B via DepositProxy; immediately withdraw those shares (mint at the skewed price). 3. V3 buy token0 with 250 WETH (skew back up). 4. Single-sided token0 deposits (395,035 and 394,911) into A and B, then withdraw — redeeming a WETH-richer mix than deposited. 5. Repay the V2 flash-swap, dump leftover token0, settle surplus token0 into ~8.26 WETH via a second V2 swap, repay Morpho, unwrap to ETH. Net 10.7066 ETH to the attacker EOA. Verified Hypervisor getTotalAmounts() (conceptual; Gamma public source): deposit mints shares = f(amount0, amount1, getTotalAmounts(), totalSupply) with n

**Loss: 10.706591043820923462 ETH (~$28K) output.txt.** Bug class: **vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,874,401 / 2026-08-31 |
| Chain / block | Ethereum / fork 25,874,401 / 2026-08-31 |
| Vulnerable contract | Hypervisor A 0x85CBeD52…A70C · Hypervisor B 0xc86B1e7F…1153 (Gamma/Visor-style) |
| Attacker | 0xAEA29218262dc6b0904Ca077f6527C49dfd426D9 |
| Attacker contract | 0xb46655eb5b77de277063a75586d1883e951b6c54 |
| Attack tx | 0x3d7549db65344da2a41067e17791b17fac16ec6b8e5132e82e243f6541de5cff (block 25,874,402) |
| Loss | 10.706591043820923462 ETH (~$28K) output.txt |
| Bug class | vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-FloatProtocol_exp/FloatProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-FloatProtocol_exp" (rewrite)

Float's Hypervisor (Gamma/Visor concentrated-liquidity vault) prices LP shares off getTotalAmounts(), which values the Uni V3 position at the pool's instantaneous slot0 — no TWAP, no deviation guard on the permissionless deposit/withdraw path (whitelist disabled). Two hypervisors share one pool, so one tick move prices both. Inside a Morpho 1,000 WETH flash + a V2 flash-swap of 120,000 token0: 1. V3 dump 114,000 token0 → WETH (skew slot0 down). 2. Deposit (2000 / 200) into Hypervisor A and (4000 / 400) into B via DepositProxy; immediately withdraw those shares (mint at the skewed price). 3. V3 buy token0 with 250 WETH (skew back up). 4. Single-sided token0 deposits (395,035 and 394,911) into A and B, then withdraw — redeeming a WETH-richer mix than deposited. 5. Repay the V2 flash-swap, dump leftover token0, settle surplus token0 into ~8.26 WETH via a second V2 swap, repay Morpho, unwrap to ETH. Net 10.7066 ETH to the attacker EOA. Verified Hypervisor getTotalAmounts() (conceptual; Gamma public source): deposit mints shares = f(amount0, amount1, getTotalAmounts(), totalSupply) with n

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-FloatProtocol_exp`: loss 10.706591043820923462 ETH (~$28K) output.txt; date Ethereum / fork 25,874,401 / 2026-08-31.
- Registry classes: `vuln/defi/sandwich-attack · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker`.
