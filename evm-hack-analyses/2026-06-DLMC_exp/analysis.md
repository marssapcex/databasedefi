# 2026-06 — DLMC: DLMC Exploit — Reserve-Derived livePrice Self-Inflation Drains the Token's Own USDT Backing

**Incident summary:** 1. DLMCToken is an MLM-style "investment" token. Users buy() LPT with USDT, which is kept inside the token contract, and later sell() LPT back for USDT. The redemption price is a single storage variable, livePrice, recomputed on every trade by _updatePrice() (contracts_DLMCToken.sol:932-958). 2. _updatePrice() sets livePrice = (USDT_reserve × 1e18) / circulatingSupply, where circulatingSupply = totalSupply − PRE_MINED_LP − contractLPTBalance (:939-949). The price is therefore derived from the contract's own spot USDT balance — exactly the manipulable-reserve anti-pattern. 3. The price is doubly fragile because buy() does _mint(address(this), tokensToUser) (:419): freshly bought LPT is parked in the contract, so contractLPTBalance grows in lockstep with totalSupply and the circulating denominator stays tiny. A big USDT deposit thus moves the numerator a lot and the denominator almost nothing, so livePrice explodes. 4. The attacker flash-borrows 1,420,000 USDT from the Pancake USDT/WBNB pair (test/DLMC_exp.sol:81, output.txt:49) and registers into the affiliate tree under an already-re

**Loss: ~$222,560 — 222,560.22 USDT drained from DLMCToken's own USDT reserve (output.txt:337); the contract's USDT balance ended at 6 wei (output.txt:341).** Bug class: **vuln/oracle/price-manipulation · vuln/oracle/single-source**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork block 106,091,606 / Jun 2026 |
| Chain / block | BSC (chainId 56) / fork block 106,091,606 / Jun 2026 |
| Vulnerable contract | DLMCToken — 0xF2ca2A3572B26Ae7c479dC7ae36D922113B1bdF2 |
| Victim / pool | DLMCToken itself — it holds the buyers' USDT and prices its LPT token off its own USDT balance (it is also the "pool") |
| Attacker | 0x701bb7b460ae231dbbcfa3d87f0ab5b458429699 (profit receiver) |
| Attacker contract | 0xe81bf6e392eca9ad594b5452ea53cf7071760a04 (the child DLMCBuyHelper); deployer 0x74c4a756933d0f713facb1dea325ef511646c3b1 |
| Attack tx | 0x151025d3f0a782340a74d30ef33a5fad044b838e74437a803f0652e70c231306 |
| Loss | ~$222,560 — 222,560.22 USDT drained from DLMCToken's own USDT reserve (output.txt:337); the contract's USDT balance ended at 6 wei (output.txt:341) |
| Bug class | vuln/oracle/price-manipulation · vuln/oracle/single-source |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-DLMC_exp/DLMC_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-DLMC_exp" (rewrite)

1. DLMCToken is an MLM-style "investment" token. Users buy() LPT with USDT, which is kept inside the token contract, and later sell() LPT back for USDT. The redemption price is a single storage variable, livePrice, recomputed on every trade by _updatePrice() (contracts_DLMCToken.sol:932-958). 2. _updatePrice() sets livePrice = (USDT_reserve × 1e18) / circulatingSupply, where circulatingSupply = totalSupply − PRE_MINED_LP − contractLPTBalance (:939-949). The price is therefore derived from the contract's own spot USDT balance — exactly the manipulable-reserve anti-pattern. 3. The price is doubly fragile because buy() does _mint(address(this), tokensToUser) (:419): freshly bought LPT is parked in the contract, so contractLPTBalance grows in lockstep with totalSupply and the circulating denominator stays tiny. A big USDT deposit thus moves the numerator a lot and the denominator almost nothing, so livePrice explodes. 4. The attacker flash-borrows 1,420,000 USDT from the Pancake USDT/WBNB pair (test/DLMC_exp.sol:81, output.txt:49) and registers into the affiliate tree under an already-re

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-DLMC_exp`: loss ~$222,560 — 222,560.22 USDT drained from DLMCToken's own USDT reserve (output.txt:337); the contract's USDT balance ended at 6 wei (output.txt:341); date BSC (chainId 56) / fork block 106,091,606 / Jun 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/oracle/single-source`.
