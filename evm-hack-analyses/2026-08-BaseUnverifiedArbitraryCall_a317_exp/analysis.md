# 2026-08 — BaseUnverifiedArbitraryCall_a317: Base Unverified Arbitrary CALL — Allowance Drain via 0x42be3129

**Incident summary:** 1. An unverified Base contract holds a privileged pattern: a public function that performs a low-level CALL to an arbitrary target with attacker-controlled calldata (SlowMist: selector 0x42be3129). 2. The victim had approved this helper for ~16.623 WETH. 3. The attacker deploys a one-shot contract that, during construction / entry, drives the helper’s unrestricted CALL to execute WETH.transferFrom(victim, attacker, amount). 4. No SC ownership of the WETH was required — only the stale allowance + open CALL. - Missing auth on a helper that can perform arbitrary external calls. - No target / selector / calldata allowlist. - Combined with ERC-20 allowance previously granted to the helper, this is equivalent to “anyone can spend the victim’s allowance.” - https://x.com/DefimonAlerts/status/2083469594526675203) | 1. Victim previously approved WETH to 0xa317…c170 (allowance ≈ 16.623 WETH at block 49304015). 2. Attacker EOA 0xbdce…f17a sends creation tx 0xe831…7ad7 with bytecode that embeds the victim address and WETH (0x4200…0006). 3. Deployed contract interacts with the unverified helper v

**Loss: ~16.623 WETH (~$31k, SlowMist TI).** Bug class: **vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | 2026-08-01 (Base) |
| Chain / block | Base (8453) |
| Vulnerable contract | Unverified helper 0xA31722CA2a32695280d0E7e325b3dd6d699Fc170 |
| Victim / pool | 0x386218744a2053D949a1cafAE0b7B49a35e03F53 |
| Attacker | 0xBDCe6BDd52bacEaDd1fC91BF01F3bc6AB24df17A |
| Attacker contract | 0x45e7503fAe45bED10Db4540DECf97FC8F84C15cC (from create) |
| Attack tx | 0xe831f399…7ad7 (block 49304016) |
| Loss | ~16.623 WETH (~$31k, SlowMist TI) |
| Bug class | vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-BaseUnverifiedArbitraryCall_a317_exp/BaseUnverifiedArbitraryCall_a317_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-BaseUnverifiedArbitraryCall_a317_exp" (rewrite)

1. An unverified Base contract holds a privileged pattern: a public function that performs a low-level CALL to an arbitrary target with attacker-controlled calldata (SlowMist: selector 0x42be3129). 2. The victim had approved this helper for ~16.623 WETH. 3. The attacker deploys a one-shot contract that, during construction / entry, drives the helper’s unrestricted CALL to execute WETH.transferFrom(victim, attacker, amount). 4. No SC ownership of the WETH was required — only the stale allowance + open CALL. - Missing auth on a helper that can perform arbitrary external calls. - No target / selector / calldata allowlist. - Combined with ERC-20 allowance previously granted to the helper, this is equivalent to “anyone can spend the victim’s allowance.” - https://x.com/DefimonAlerts/status/2083469594526675203) | 1. Victim previously approved WETH to 0xa317…c170 (allowance ≈ 16.623 WETH at block 49304015). 2. Attacker EOA 0xbdce…f17a sends creation tx 0xe831…7ad7 with bytecode that embeds the victim address and WETH (0x4200…0006). 3. Deployed contract interacts with the unverified helper v

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-BaseUnverifiedArbitraryCall_a317_exp`: loss ~16.623 WETH (~$31k, SlowMist TI); date Base (8453).
- Registry classes: `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/missing-validation`.
