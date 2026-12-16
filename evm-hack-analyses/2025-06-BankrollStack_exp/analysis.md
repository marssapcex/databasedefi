# 2025-06 — BankrollNetworkStack (BSC): `distribute()` divides the dippped profit by the **current `tokenSupply_`**, and a buyer's `payoutsTo_` is anchored **before** their own buy's `distribute()` runs — flash-buy 28,300 BUSD to own ~99.9% of supply, capture the pending drip, sell, withdraw: 5,385.81 BUSD

**Incident summary:** `BankrollNetworkStack` (`0x16d0a151297a0393915239373897bCc955882110`, BSC, Solidity v0.6.8, optimizer disabled) is a BUSD-denominated POWH3D/"Bankroll" clone: users `buy()` shares with BUSD, an 8–10% fee accumulates into a `dividendBalance_` pool, dripped over time via `distribute()` (~2% per day, per elapsed second); dividends follow `dividendsOf = (profitPerShare_ · tokenBalance − payoutsTo_) / magnitude` (contract header :276-278). **The flaw: `distribute()` divides the dripped profit by the *current* `tokenSupply_`** (:893), and a buyer's `payoutsTo_` is anchored to `profitPerShare_` **before** their own buy's `distribute()` runs (purchaseTokens :945-946). So a flash-loaned large `buy()` momentarily owns the overwhelming majority of `tokenSupply_`; the `distribute()` triggered by their own buy credits almost the entire pending drip of the accumulated pool to their shares; `sell()` books the sell-tax back to them as dividends; `withdraw()` pays it out (flash-loan share inflation against a time-based dividend drip).

Attack (BSC, fork block **51,698,203**, attack block **51,698,204**, **June 2025**, tx `0x0706425beba4b3f28d5a8af8be26287aa412d076828ec73d8003445c087af5fd`; attacker EOA `0x172dca3e72e4643ce8b7932f4947347c1e49ba6d`, contract `0x92c56dd0c9eee1da9f68f6e0f70c4a77de7b2b3c`; PancakeSwap V3 flash `0x4f3126d5DE26413AbDCF6948943FB9D0847d9818`, 28,300 BUSD):
1. flash-loans **28,300 BUSD**; `buy(28,300)` → 25,470 shares (10% entry fee); its `distribute()` lifts `profitPerShare_` +7.797e18 and the attacker holds ~99.9% of supply;
2. `sell(25,470)` → books **22,923 BUSD** sell-tax dividend to the attacker;
3. `withdraw()` → **33,688.636 BUSD** = 22,923 sell-tax + **10,765.636 captured drip**;
4. repays 28,302.83 BUSD → net **+5,385.806 BUSD (~$5.4K)**.

**Loss: 5,385.806 BUSD (~$5.4K).** Bug class: **flash-loan share inflation against a time-based dividend drip (POWH/Bankroll-style `profitPerShare_` accounting)**.

| Field | Value |
|---|---|
| Date | June 2025 (fork block **51,698,203**) |
| Chain / block | BSC |
| Vulnerable contract | `BankrollNetworkStack` `0x16d0a151297a0393915239373897bCc955882110` (v0.6.8) |
| Flash source | PancakeSwap V3 `0x4f3126d5DE26413AbDCF6948943FB9D0847d9818` (28,300 BUSD) |
| Attacker | EOA `0x172dca3e…ba6d` / contract `0x92c56dd0…2b3c` |
| Attack tx | `0x0706425beba4b3f28d5a8af8be26287aa412d076828ec73d8003445c087af5fd` |
| Loss | **+5,385.806 BUSD** |
| Bug class | Flash-buy captures dividend drip |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-BankrollStack_exp/BankrollStack_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BankrollStack_exp" (rewrite)

Flash 28,300 BUSD → `buy` → `distribute` credits 99.9% of pending drip → `sell` → `withdraw` 33,688.64 → repay → +5,385.81 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-BankrollStack_exp` forks BSC at block **51,698,203**:

- PoC: buy 28,300 → 25,470 shares; withdraw 33,688.636; repay 28,302.83; **+5,385.806 BUSD** (tx `0x0706425b…f5fd`).
- Registry notes: classes `vuln/governance/flash-loan-attack · vuln/logic/incorrect-order-of-operations · vuln/defi/slippage`.
