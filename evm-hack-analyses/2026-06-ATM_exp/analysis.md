# 2026-06 — ATM: ATM Token Exploit — Per-Address Anti-Whale Guards Sidestepped by 30 Sybil "Farmer" Clones

**Incident summary:** ATMToken is a PancakeSwap-listed "tax token" with a thick layer of anti-whale / anti-bot protections bolted onto its custom _transfer() (contracts_ATMToken.sol:85-210). Every one of those protections keys exclusively off freshly-controllable per-address state: - MAX_HOLDER = 100,000 ATM is checked only on the recipient (:205-209). - the 1-minute sell lock block.timestamp >= lastBuyTime[sender] + coldTime is satisfied for any address that never bought (so lastBuyTime == 0) (:149-152). - the 25% "profit fee" uses a per-address USD cost-basis ledger tOwnedU[sender]; a fresh address with tOwnedU == 0 takes the cheap else branch (:165-185). All three are trivially defeated by spreading the position across many brand-new addresses, each holding just under MAX_HOLDER. The attacker built 30 CREATE2 "farmer" clones, each loaded with ~94,999 ATM (< 100,000), and dumped them one after another into a pre-pumped pool. Compounding the loss, the token's _transfer sell branch auto-dumps 20% of the sell size of the contract's OWN ATM holdings into the same pair at amountOutMin = 0 (:190-198 → _swapTo

**Loss: ~$243,543 USDT gross drained from the ATM/USDT PancakeSwap pair in the cash-out tx (attacker net ≈ $89,224 after the ~$154,319 setup buy).** Bug class: **vuln/logic/missing-check · vuln/defi/slippage**.

| Field | Value |
|---|---|
| Date | BSC / drain block 102,072,357 / June 4, 2026 |
| Chain / block | BSC / drain block 102,072,357 / June 4, 2026 |
| Vulnerable contract | ATMToken — 0x986058ec93756E57b4e55b406dD0BeE24bcD95e3 |
| Victim / pool | ATM/USDT Cake-LP pair — 0x659b44D603052132Fd36cf048D9e0BA1e307AE3a |
| Attacker | 0x7e7C1f0D567c0483f85e1d016718E44414CdBAFE |
| Attack tx | 0x37b90a337075cd2feea93b12780abe9f953dad476e1c1418a02447aaa6dcfd86 (block 102,072,357) |
| Loss | ~$243,543 USDT gross drained from the ATM/USDT PancakeSwap pair in the cash-out tx (attacker net ≈ $89,224 after the ~$154,319 setup buy) |
| Bug class | vuln/logic/missing-check · vuln/defi/slippage |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-ATM_exp/ATM_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-ATM_exp" (rewrite)

ATMToken is a PancakeSwap-listed "tax token" with a thick layer of anti-whale / anti-bot protections bolted onto its custom _transfer() (contracts_ATMToken.sol:85-210). Every one of those protections keys exclusively off freshly-controllable per-address state: - MAX_HOLDER = 100,000 ATM is checked only on the recipient (:205-209). - the 1-minute sell lock block.timestamp >= lastBuyTime[sender] + coldTime is satisfied for any address that never bought (so lastBuyTime == 0) (:149-152). - the 25% "profit fee" uses a per-address USD cost-basis ledger tOwnedU[sender]; a fresh address with tOwnedU == 0 takes the cheap else branch (:165-185). All three are trivially defeated by spreading the position across many brand-new addresses, each holding just under MAX_HOLDER. The attacker built 30 CREATE2 "farmer" clones, each loaded with ~94,999 ATM (< 100,000), and dumped them one after another into a pre-pumped pool. Compounding the loss, the token's _transfer sell branch auto-dumps 20% of the sell size of the contract's OWN ATM holdings into the same pair at amountOutMin = 0 (:190-198 → _swapTo

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-ATM_exp`: loss ~$243,543 USDT gross drained from the ATM/USDT PancakeSwap pair in the cash-out tx (attacker net ≈ $89,224 after the ~$154,319 setup buy); date BSC / drain block 102,072,357 / June 4, 2026.
- Registry classes: `vuln/logic/missing-check · vuln/defi/slippage`.
