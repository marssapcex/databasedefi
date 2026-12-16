# 2026-07 — RWT: RWT Token Exploit — Owner-Gated burn() Lets a Role-Holder Delete an AMM Pair's Own Reserve

**Incident summary:** RWT (0xf8A3…) ships a custom burn(address _From, uint256 _amount) external onlyOwner that calls _burn(_From, _amount) directly — no allowance check, no restriction on _From. Its onlyOwner modifier does not actually check the single _owner address; it checks a role mapping that the owner can hand out to any contract via setRole(). The unverified "sell" contract 0x8812bb… holds that role. The attacker: 1. Flash-loans 1,000,000 USDT from a Moolah-style lending pool (output.txt:1607, callback onMoolahFlashLoan at output.txt:1616). 2. Buys 36,718,733.01 RWT for 93,612.06 USDT through the "sell" contract's buy() (which itself charges a 15% buyFeeBps fee, output.txt:1641–output.txt:1699). 3. Calls sell() 14 times with a shrinking slice of the RWT stash. Each call genuinely swaps a little RWT back to USDT via PancakeRouter, quietly adds a small matched-liquidity deposit locked to the dead address, deposits a slice into a dividend-style distributor — and then, as a side effect completely disconnected from "selling my tokens", calls RWT.burn(pair, hugeAmount) to erase almost the entire current

**Loss: ~118,069.28 USDT extracted in this reproduction (assertApproxEqAbs target ~118,000 USDT); the RWT/USDT pair's USDT reserve dropped 158,616.47 USDT and its RWT reserve was collapsed from ~110.16M down to 3 wei (functional.** Bug class: **vuln/oracle/price-manipulation · vuln/access-control/broken-logic · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / block 110,827,952 / ~2026-07-19 |
| Chain / block | BSC (chainId 56) / block 110,827,952 / ~2026-07-19 |
| Vulnerable contract | RWT token — 0xf8A36777415C09fEAfF3dC78DcBb3ed00ce989Cd (verified); its burn(address,uint256) is onlyOwner-gated but the "owner" check is really a multi-address role mapping that can be handed out to any contract |
| Victim / pool | RWT/USDT PancakeSwap V2 pair — 0xC1c2ef25372f12CE18d35044446064B720C4aA27 |
| Attacker | 0x84DD3A5D4DE44c8ad0CE032BeAb8bc3f01D1dcf7 |
| Attacker contract | 0x7ed953Ff42509568f620aa340a33A9373447f4CE (unverified) |
| Attack tx | 0x22300140e7c44899c2602382a6e7a4a34a70f47f9736721744bc6434c07171dc |
| Loss | ~118,069.28 USDT extracted in this reproduction (assertApproxEqAbs target ~118,000 USDT); the RWT/USDT pair's USDT reserve dropped 158,616.47 USDT and its RWT reserve was collapsed from ~110.16M down to 3 wei (functionally zero) |
| Bug class | vuln/oracle/price-manipulation · vuln/access-control/broken-logic · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-RWT_exp/RWT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-RWT_exp" (rewrite)

RWT (0xf8A3…) ships a custom burn(address _From, uint256 _amount) external onlyOwner that calls _burn(_From, _amount) directly — no allowance check, no restriction on _From. Its onlyOwner modifier does not actually check the single _owner address; it checks a role mapping that the owner can hand out to any contract via setRole(). The unverified "sell" contract 0x8812bb… holds that role. The attacker: 1. Flash-loans 1,000,000 USDT from a Moolah-style lending pool (output.txt:1607, callback onMoolahFlashLoan at output.txt:1616). 2. Buys 36,718,733.01 RWT for 93,612.06 USDT through the "sell" contract's buy() (which itself charges a 15% buyFeeBps fee, output.txt:1641–output.txt:1699). 3. Calls sell() 14 times with a shrinking slice of the RWT stash. Each call genuinely swaps a little RWT back to USDT via PancakeRouter, quietly adds a small matched-liquidity deposit locked to the dead address, deposits a slice into a dividend-style distributor — and then, as a side effect completely disconnected from "selling my tokens", calls RWT.burn(pair, hugeAmount) to erase almost the entire current

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-RWT_exp`: loss ~118,069.28 USDT extracted in this reproduction (assertApproxEqAbs target ~118,000 USDT); the RWT/USDT pair's USDT reserve dropped 158,616.47 USDT and its RWT reserve was collapsed from ~110.16M down to 3 wei (functionally zero); date BSC (chainId 56) / block 110,827,952 / ~2026-07-19.
- Registry classes: `vuln/oracle/price-manipulation · vuln/access-control/broken-logic · vuln/logic/incorrect-state-transition`.
