# 2026-10 — Argent: Argent relay modules — a public owner signature is replayed, and the recovery deadline can be wrapped into the past

**Incident summary:** Two Argent-style wallets are drained, in the test's account of the incident, by relaying signatures that have been public since 2020 and 2021. The execution module's execute checks the ECDSA signature and then runs the wallet's DEX swap anyway, as many times as the caller wants, because nothing marks the signature used. A second bug on the recovery module lets a crafted period overflow the recovery deadline, so a years-old guardian signature can executeRecovery and finalizeRecovery in one transaction on wallet e545. The PoC encodes that plan: e545 overflows the deadline, flips the owner to 0x56F17DD1…, flash-borrows 0.5 WETH, and loops 19 times against the thin MARK/WETH pair 0x6f23D2FE… (~0.001 WETH of depth). 5a79 skips the owner change, flash-borrows 2 WETH, and loops 9 times, each replay spending 1,000 USDC of the wallet on MARK. Targets are 48,778.499253 USDC and 1,877.419234 USDC. The committed trace finishes the e545 drain. The e545 leg forks at 26,225,797, overflows the recovery deadline via setter 0x254a2e49 output.txt:1647, relays the years-old guardian signature through ex

**Loss: 50,655.918487 USDC = 48,778.499253 (e545) + 1,877.419234 (5a79). Those are assertApproxEqAbs targets (±0.1 USDC) in test/Argent_exp.sol. The e545 leg reproduces offline and logs its gain: 48,778.499253 USDC output.txt:16.** Bug class: **vuln/auth · vuln/arithmetic · vuln/logic · vuln/auth/signature-replay**.

| Field | Value |
|---|---|
| Date | Ethereum / 2026-10-19 per the test header. The committed anvil_state.json serves both fork parents: e545 forks at 26,225,797 output.txt:1630 and 5a79 at 26,225,802 output.txt:1537 |
| Chain / block | Ethereum / 2026-10-19 per the test header. The committed anvil_state.json serves both fork parents: e545 forks at 26,225,797 output.txt:1630 and 5a79 at 26,225,802 output.txt:1537 |
| Vulnerable contract | Recovery module proxy 0xF490557d67D934440677a4f16793d5EF319B8ef5 (impl 0x9996396280fbf9271ba2dd66bea8326207df50a0). Execution module proxy 0x4e50aDFc953551286BBD7Fee2b2b846D1D227394 (impl 0x7CD62b0258cC51ca988cafC6Ff0597516c844b03). sources/ is empty |
| Victim / pool | e545 0xe545B9a69bfF1Bf0ed2E922551DDA4AFc8EE8f66. 5a79 0x5a79E5772493cF4329682D202aA2D28f85A85440 |
| Attacker | 0xc10609ce5c032db92e562e463b1234aab0872b02 |
| Attack tx | e545 0xbfed8d33561ed5f9cbd0f4e62a5bbd20187a64f3e22180148dcb58ed6ebaa795 block 26,225,798. 5a79 0xa0ee8f914205a948c79eca039b7d8265537eb220472c9be1455d3321f1bd571b block 26,225,803 |
| Loss | 50,655.918487 USDC = 48,778.499253 (e545) + 1,877.419234 (5a79). Those are assertApproxEqAbs targets (±0.1 USDC) in test/Argent_exp.sol. The e545 leg reproduces offline and logs its gain: 48,778.499253 USDC output.txt:1632. The 5a79 leg does not reproduce on this snapshot (see below), so its 1,877.419234 USDC is not realized here. The header also says SlowMist reported ~59.8K against ~50,655.92 USDC measured… |
| Bug class | vuln/auth · vuln/arithmetic · vuln/logic · vuln/auth/signature-replay |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-Argent_exp/Argent_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-Argent_exp" (rewrite)

Two Argent-style wallets are drained, in the test's account of the incident, by relaying signatures that have been public since 2020 and 2021. The execution module's execute checks the ECDSA signature and then runs the wallet's DEX swap anyway, as many times as the caller wants, because nothing marks the signature used. A second bug on the recovery module lets a crafted period overflow the recovery deadline, so a years-old guardian signature can executeRecovery and finalizeRecovery in one transaction on wallet e545. The PoC encodes that plan: e545 overflows the deadline, flips the owner to 0x56F17DD1…, flash-borrows 0.5 WETH, and loops 19 times against the thin MARK/WETH pair 0x6f23D2FE… (~0.001 WETH of depth). 5a79 skips the owner change, flash-borrows 2 WETH, and loops 9 times, each replay spending 1,000 USDC of the wallet on MARK. Targets are 48,778.499253 USDC and 1,877.419234 USDC. The committed trace finishes the e545 drain. The e545 leg forks at 26,225,797, overflows the recovery deadline via setter 0x254a2e49 output.txt:1647, relays the years-old guardian signature through ex

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-Argent_exp`: loss 50,655.918487 USDC = 48,778.499253 (e545) + 1,877.419234 (5a79). Those are assertApproxEqAbs targets (±0.1 USDC) in test/Argent_exp.sol. The e545 leg reproduces offline and logs its gain: 48,778.499253 USDC output.txt:1632. The 5a79 leg does not reproduce on this snapshot (see below), so its 1,877.419234 USDC is not realized here. The header also says SlowMist reported ~59.8K against ~50,655.92 USDC measured…; date Ethereum / 2026-10-19 per the test header. The committed anvil_state.json serves both fork parents: e545 forks at 26,225,797 output.txt:1630 and 5a79 at 26,225,802 output.txt:1537.
- Registry classes: `vuln/auth · vuln/arithmetic · vuln/logic · vuln/auth/signature-replay`.
