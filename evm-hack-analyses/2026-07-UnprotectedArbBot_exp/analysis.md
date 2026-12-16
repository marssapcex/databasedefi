# 2026-07 — UnprotectedArbBot: UnprotectedArbBot: ungated forwarder drains a pre-granted allowance

**Incident summary:** The bot's execute() forwards an attacker-supplied target+calldata via a low-level CALL with NO access-control check, then sweeps the named token's balance to msg.sender. A different entrypoint IS onlyOwner-gated, so the omission on execute() is the bug. The attacker makes the bot call WETH.transferFrom(owner, bot, 16.623 WETH) against an allowance the owner had pre-granted the bot, then the same call sweeps that WETH to the attacker - 16.623 WETH (~$31.7K) drained from the owner EOA. The bot's execute() forwards an attacker-supplied target+calldata via a low-level CALL with NO access-control check, then sweeps the named token's balance to msg.sender. A different entrypoint IS onlyOwner-gated, so the omission on execute() is the bug. The attacker makes the bot call WETH.transferFrom(owner, bot, 16.623 WETH) against an allowance the owner had pre-granted the bot, then the same call sweeps that WETH to the attacker - 16.623 WETH (~$31.7K) drained from the owner EOA. The EVM Playground pins each step to the exact executed source line: 1. L73 — The ungated forwarder: execute() is public w

**Loss: ~16.623 WETH (~$31.7K).** Bug class: **vuln/logic · vuln/access-control**.

| Field | Value |
|---|---|
| Date | see registry |
| Chain / block | Base |
| Vulnerable contract | 0xce01759b… (Finding #2026: ArbBot) |
| Loss | ~16.623 WETH (~$31.7K) |
| Bug class | vuln/logic · vuln/access-control |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-UnprotectedArbBot_exp/2026-07-UnprotectedArbBot_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-UnprotectedArbBot_exp" (rewrite)

The bot's execute() forwards an attacker-supplied target+calldata via a low-level CALL with NO access-control check, then sweeps the named token's balance to msg.sender. A different entrypoint IS onlyOwner-gated, so the omission on execute() is the bug. The attacker makes the bot call WETH.transferFrom(owner, bot, 16.623 WETH) against an allowance the owner had pre-granted the bot, then the same call sweeps that WETH to the attacker - 16.623 WETH (~$31.7K) drained from the owner EOA. The bot's execute() forwards an attacker-supplied target+calldata via a low-level CALL with NO access-control check, then sweeps the named token's balance to msg.sender. A different entrypoint IS onlyOwner-gated, so the omission on execute() is the bug. The attacker makes the bot call WETH.transferFrom(owner, bot, 16.623 WETH) against an allowance the owner had pre-granted the bot, then the same call sweeps that WETH to the attacker - 16.623 WETH (~$31.7K) drained from the owner EOA. The EVM Playground pins each step to the exact executed source line: 1. L73 — The ungated forwarder: execute() is public w

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-UnprotectedArbBot_exp`: loss ~16.623 WETH (~$31.7K); date Base.
- Registry classes: `vuln/logic · vuln/access-control`.
