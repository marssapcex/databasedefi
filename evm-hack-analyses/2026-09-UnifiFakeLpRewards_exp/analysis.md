# 2026-09 — UnifiFakeLpRewards: Unifi Protocol — fake LP drains UP rewards for ~5.86 BNB (BSC)

**Incident summary:** Unifi's UP reward manager lets the caller pick the LP. It checks that the pool *looks* like a WBNB pair and sizes the reward from balanceOf / totalSupply on that same address. It never asks Pancake's factory whether the pair is real. The attacker deploys a contract that: 1. Flash-borrows 0.001 WBNB from the WBNB/BUSD Pancake pair. 2. Implements token0() = WBNB, token1() = 1, totalSupply() = 1e18, balanceOf(self) = 1e18. 3. Calls mintUP{value}(fakeLP) then 3-arg claimUP(to, upRecipient, pool = fakeLP). 4. The manager (holds MINT_ROLE) credits its entire 0.559116757634477509 UP inventory plus new-fee dust onto the fake LP. 5. UPRedeemer.redeem burns that UP through UPController.redeem and pays ~5.86 BNB of native backing. 6. Wraps ~0.0010025 WBNB and repays the flash. A readable Solidity fake-LP that only implements token0/totalSupply/balanceOf and then calls 3-arg claimUP receives new-fee delta only (~9.25e13 UP), not the vault inventory. The live constructor sweeps inventory + fees in one transfer. This PoC therefore replays the live 5,618-byte creation bytecode from tx 0x74634e4c….

**Loss: ~5.86 BNB. PoC realizes 5.859108237446175701 BNB; controller native 15.024751453223642762 → 9.165640709511802899 output.txt.** Bug class: **vuln/logic/reward-calculation · vuln/input-validation/missing · vuln/logic/missing-check · vuln/access-control/broken-logic**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork 121,045,766 / 2026-09 |
| Chain / block | BNB Chain / fork 121,045,766 / 2026-09 |
| Vulnerable contract | UP reward manager 0x5D8aA155…6EAE (unverified) · UPbnb 0x36F20660…33A7 · UPController 0xf199c50b…9E95 · UPRedeemer 0x1b8c6808…419A |
| Attacker | 0xB78E77dE…dd81 |
| Attacker contract | Fake LP 0x44ED72d8…b324 (inner CREATE from the live deploy) |
| Attack tx | 0x74634e4c…02e8 (BSC block 121,045,767) |
| Loss | ~5.86 BNB. PoC realizes 5.859108237446175701 BNB; controller native 15.024751453223642762 → 9.165640709511802899 output.txt |
| Bug class | vuln/logic/reward-calculation · vuln/input-validation/missing · vuln/logic/missing-check · vuln/access-control/broken-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-UnifiFakeLpRewards_exp/UnifiFakeLpRewards_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-UnifiFakeLpRewards_exp" (rewrite)

Unifi's UP reward manager lets the caller pick the LP. It checks that the pool *looks* like a WBNB pair and sizes the reward from balanceOf / totalSupply on that same address. It never asks Pancake's factory whether the pair is real. The attacker deploys a contract that: 1. Flash-borrows 0.001 WBNB from the WBNB/BUSD Pancake pair. 2. Implements token0() = WBNB, token1() = 1, totalSupply() = 1e18, balanceOf(self) = 1e18. 3. Calls mintUP{value}(fakeLP) then 3-arg claimUP(to, upRecipient, pool = fakeLP). 4. The manager (holds MINT_ROLE) credits its entire 0.559116757634477509 UP inventory plus new-fee dust onto the fake LP. 5. UPRedeemer.redeem burns that UP through UPController.redeem and pays ~5.86 BNB of native backing. 6. Wraps ~0.0010025 WBNB and repays the flash. A readable Solidity fake-LP that only implements token0/totalSupply/balanceOf and then calls 3-arg claimUP receives new-fee delta only (~9.25e13 UP), not the vault inventory. The live constructor sweeps inventory + fees in one transfer. This PoC therefore replays the live 5,618-byte creation bytecode from tx 0x74634e4c….

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-UnifiFakeLpRewards_exp`: loss ~5.86 BNB. PoC realizes 5.859108237446175701 BNB; controller native 15.024751453223642762 → 9.165640709511802899 output.txt; date BNB Chain / fork 121,045,766 / 2026-09.
- Registry classes: `vuln/logic/reward-calculation · vuln/input-validation/missing · vuln/logic/missing-check · vuln/access-control/broken-logic`.
