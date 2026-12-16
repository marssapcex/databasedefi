# 2026-10 — SliceFundsModule: Slice FundsModule — Unbacked Release From a Caller-Chosen Source

**Incident summary:** Slice’s FundsModule is the settlement contract for Slice stores. One permissionless entry point takes a list of source contracts, a recipient, a token (address(0) means ETH), and a boolean. For each source it calls source._releaseFromFundsModule(recipient, token) and trusts the amount returned. It emits Deposited for that amount. If the boolean is true it then sends that amount, minus a 1-unit floor, to the recipient and emits Withdrawn. The source address is not looked up in an allowlist. An attacker can pass their own contract, which returns the module’s live balance and transfers nothing. Before that, the same entry point with the flag clear is pointed at real Slice products so their unswept ETH and USDC are pulled into the module. The module held about 2 wei and 1 USDC unit before the attack. The drained money is other stores’ revenue. output.txt result, online: [PASS] testExploit() gas 7,033,656. Logged drain 8,716,935,563,284,127,413 wei and 19,820,734,001 USDC units (output.txt:4–output.txt:7). Assertions accept a 1-wei / 1-unit gap versus the historical totals (output.txt:278

**Loss: 8.716935563284127413 ETH and 19,820.734001 USDC to the exploit contract (output.txt:6–output.txt:7). On-chain key info is 8.716935563284127414 ETH and 19,820.734002 USDC. The trace is 1 wei and 1 USDC-unit under those fi.** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call**.

| Field | Value |
|---|---|
| Date | Base (chainId 8453) / attack block 52,866,122, fork 52,866,121 / 20 Oct 2026, about 18:39 UTC |
| Chain / block | Base (chainId 8453) / attack block 52,866,122, fork 52,866,121 / 20 Oct 2026, about 18:39 UTC |
| Vulnerable contract | FundsModule proxy 0x61bCd1ED11fC03C958A847A6687b1875f5eAcaaf. At the attack block the delegatecall target is 0x8db3B6f51b594Dc87B87a3A3b844DE9c0d8D60b5 (output.txt:25). Etherscan’s current implementation is 0x1f08a189be9b14abcf2ad18b7d46af2562e6e7a5 (post-incident). Neither implementation is verified. |
| Attacker | 0xc34572ebb26b9a4c54854aae8d2347108e8c892f |
| Attacker contract | Live 0x8eBC7878287415f1FADCF4Ace8817094E4C86f90. PoC uses SliceFundsModuleExploit plus two FakeSource contracts |
| Attack tx | 0x02b039a6345348d984e4a0b70dd233127772206e61ce82c390c4709c0b8d790a |
| Loss | 8.716935563284127413 ETH and 19,820.734001 USDC to the exploit contract (output.txt:6–output.txt:7). On-chain key info is 8.716935563284127414 ETH and 19,820.734002 USDC. The trace is 1 wei and 1 USDC-unit under those figures, inside the test’s tolerances (1e9 wei and 10 units). Reported value about $41K–$42K. |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-SliceFundsModule_exp/SliceFundsModule_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-SliceFundsModule_exp" (rewrite)

Slice’s FundsModule is the settlement contract for Slice stores. One permissionless entry point takes a list of source contracts, a recipient, a token (address(0) means ETH), and a boolean. For each source it calls source._releaseFromFundsModule(recipient, token) and trusts the amount returned. It emits Deposited for that amount. If the boolean is true it then sends that amount, minus a 1-unit floor, to the recipient and emits Withdrawn. The source address is not looked up in an allowlist. An attacker can pass their own contract, which returns the module’s live balance and transfers nothing. Before that, the same entry point with the flag clear is pointed at real Slice products so their unswept ETH and USDC are pulled into the module. The module held about 2 wei and 1 USDC unit before the attack. The drained money is other stores’ revenue. output.txt result, online: [PASS] testExploit() gas 7,033,656. Logged drain 8,716,935,563,284,127,413 wei and 19,820,734,001 USDC units (output.txt:4–output.txt:7). Assertions accept a 1-wei / 1-unit gap versus the historical totals (output.txt:278

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-SliceFundsModule_exp`: loss 8.716935563284127413 ETH and 19,820.734001 USDC to the exploit contract (output.txt:6–output.txt:7). On-chain key info is 8.716935563284127414 ETH and 19,820.734002 USDC. The trace is 1 wei and 1 USDC-unit under those figures, inside the test’s tolerances (1e9 wei and 10 units). Reported value about $41K–$42K.; date Base (chainId 8453) / attack block 52,866,122, fork 52,866,121 / 20 Oct 2026, about 18:39 UTC.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call`.
