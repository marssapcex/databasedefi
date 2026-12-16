# 2025-05 — IRYSAI (BSC): its `transferFrom` **skips the allowance deduction when `msg.sender == _taxWallet`**, and `setTaxWallet` is gated only by `require(_excludedFromFee[msg.sender])` (which the deployer already has) — re-point the tax wallet to an attack contract, `transferFrom(pair, attacker, all IRYSAI)`, `sync()`, swap for 107.46 WBNB

**Incident summary:** IRYSAI / "FIRST BNB IRYS" (`StandardToken`, `0x746727FC8212ED49510a2cB81ab0486Ee6954444`, BSC, v0.8.24, optimizer disabled; 9 decimals, 1e9 supply) is a stock meme-launch ERC20 with a `_taxWallet`, a `_excludedFromFee` set, per-block limits, and `enableTrading()` that creates the PancakeSwap pair. **Two planted backdoors:** (1) in `transferFrom` (contracts_CA.sol:258-278), when `msg.sender == _taxWallet`, it performs the balance move but **skips the allowance deduction entirely** — the tax wallet can `transferFrom(victim, attacker, amount)` for any holder with no approval; (2) `setTaxWallet` (:429-432) is gated only by `require(_excludedFromFee[msg.sender])`, and the deployer (`addr1` `0xc4cE1E4A8Cd2Ba980646e855817252C7AA9C4AE8`) was already excluded in the constructor — so it can re-point `_taxWallet` to a purpose-built attack contract. Missing auth / centralization.

Attack (BSC, block **49,994,891**, **2025-05-20**; setup tx `0x8c637fc98ad84b922e6301c0b697167963eee53bbdc19665f5d122ae55234ca6`, drain tx `0xe9a66bad8975f2a7b68c74992054c84d6d80ac4c543352e23bf23740b8858645`; beneficiary EOA `addr3` `0x20bB82f7C5069c2588fa900eD438FEFD2Ae36827`, attack contract `addr3C` `0x6233a81BbEcb355059DA9983D9fC9dFB86D7119f`):
1. `addr1` deploys `addr3C` and calls `IRYSAI.setTaxWallet(addr3C)`;
2. `addr3C` calls `transferFrom(IRYSAI/WBNB pair 0xeB703Ed8…Fe04, addr3C, ~99.99% of the pair's IRYSAI)` with zero allowance;
3. `pair.sync()` re-reads the now-tiny IRYSAI balance as the reserve;
4. swaps the stolen IRYSAI through the PancakeSwap router for **107.46 WBNB**, unwraps, forwards to `addr3`;
5. profit **107.46 BNB (~$69.6K)**.

**Loss: ~$69.6K (107.46 BNB).** Bug class: **token backdoor — privileged `transferFrom` allowance-bypass + permissionless `setTaxWallet`**.

| Field | Value |
|---|---|
| Date | 2025-05-20 (block **49,994,891**) |
| Chain / block | BSC |
| Vulnerable contract | `StandardToken` (IRYSAI) `0x746727FC8212ED49510a2cB81ab0486Ee6954444` (v0.8.24) |
| Victim pool | IRYSAI/WBNB pair `0xeB703Ed8C1A3B1d7E8E29351A1fE5E625E2eFe04` |
| Attacker | deployer `0xc4cE1E4A…4AE8` → contract `0x6233a81B…119f` → beneficiary `0x20bB82f7…6827` |
| Attack tx | setup `0x8c637fc9…4ca6`, drain `0xe9a66bad…8645` |
| Loss | **107.46 BNB (~$69.6K)** |
| Bug class | Backdoored `transferFrom` + `setTaxWallet` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-IRYSAI_exp/IRYSAI_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "IRYSAI_exp" (rewrite)

`setTaxWallet(attacker)` → `transferFrom(pair, attacker, all)` with no allowance → `sync()` → swap → 107.46 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-IRYSAI_exp` forks BSC at block **49,994,891**:

- PoC: **+107.463 WBNB/Bnb** (drain tx `0xe9a66bad…8645`).
- Registry notes: classes `vuln/access-control/centralization · vuln/access-control/missing-auth`.
