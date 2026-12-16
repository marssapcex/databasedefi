# 2026-10 — SafeApprovalSquat: Safe approval squat — unlimited ERC-20 allowances point at an empty CREATE address anyone can occupy

**Incident summary:** On 2026-03-07 the Safe approved type(uint256).max of USDC, WAVAX, WETH.e, and BTC.b to 0x3725bD4D…. At block 98,603,854 that address still has no code, and the four allowances are still max output.txt:385. The address is not random. It is fixed by (Safe Singleton Factory, salt 0, CreateCall initcode) and then by CreateCall's nonce: the 13th CREATE lands there. The PoC is a fresh EOA. It calls the factory with salt 0 and the attacker's CreateCall initcode, gets CreateCall at 0xB22D635D… output.txt:404, runs performCreate(0, 0x60006000f3) 12 times to burn nonces output.txt:407 through output.txt:462, and on the 13th call deploys Sweeper at exactly 0x3725bD4D… output.txt:468. sweep() then transferFroms each of the Safe's balances to the attacker. All four Safe balances end at 0 output.txt:541. No Safe signature is required in the draining transaction. The approval, seven months earlier, was the authorization, and it authorized an address rather than a contract the Safe had audited. The bug is not a function that forgot onlyOwner. It is the approval plus the rule that CREATE addresses ar

**Loss: The Safe's entire balance of four tokens output.txt:357. 3,078,123.681646 USDC (3078123681646, 6 decimals). 351,374.076087103761073449 WAVAX (351374076087103761073449). 183.747433456727608183 WETH.e (18374743345672760818.** Bug class: **vuln/access-control · vuln/auth · vuln/logic**.

| Field | Value |
|---|---|
| Date | Avalanche / fork parent 98,603,854, attack block 98,603,855 output.txt:364. Approvals set 2026-03-07. The drain is the 2026-10 incident in the folder name. The trace has no block timestamp |
| Chain / block | Avalanche / fork parent 98,603,854, attack block 98,603,855 output.txt:364. Approvals set 2026-03-07. The drain is the 2026-10 incident in the folder name. The trace has no block timestamp |
| Vulnerable contract | Victim Safe (2-of-7) 0x631FCa4a73AEe699638634479132452ef354b9B8. The allowances, not a Safe bug in execTransaction, are what pay out. Each allowance to the squat address is type(uint256).max output.txt:385 |
| Victim / pool | USDC 0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E. WAVAX 0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7. WETH.e 0x49D5c2BdFfac6CE2BFdB6640F4F80f226bc10bAB. BTC.b 0x152b9d0FdC40C096757F570A51E494bd4b943E50 |
| Attacker | 0x4c48b79b97516719444056d2bf0dc9564138fa0a. MEV bot that landed the drain 0x36b112875f921e51f5ea8ff39b374960694d21b3 |
| Loss | The Safe's entire balance of four tokens output.txt:357. 3,078,123.681646 USDC (3078123681646, 6 decimals). 351,374.076087103761073449 WAVAX (351374076087103761073449). 183.747433456727608183 WETH.e (183747433456727608183). 10.77385586 BTC.b (1077385586, 8 decimals). The test's USD headline is ~7.45M. This trace does not price the basket |
| Bug class | vuln/access-control · vuln/auth · vuln/logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-SafeApprovalSquat_exp/SafeApprovalSquat_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-SafeApprovalSquat_exp" (rewrite)

On 2026-03-07 the Safe approved type(uint256).max of USDC, WAVAX, WETH.e, and BTC.b to 0x3725bD4D…. At block 98,603,854 that address still has no code, and the four allowances are still max output.txt:385. The address is not random. It is fixed by (Safe Singleton Factory, salt 0, CreateCall initcode) and then by CreateCall's nonce: the 13th CREATE lands there. The PoC is a fresh EOA. It calls the factory with salt 0 and the attacker's CreateCall initcode, gets CreateCall at 0xB22D635D… output.txt:404, runs performCreate(0, 0x60006000f3) 12 times to burn nonces output.txt:407 through output.txt:462, and on the 13th call deploys Sweeper at exactly 0x3725bD4D… output.txt:468. sweep() then transferFroms each of the Safe's balances to the attacker. All four Safe balances end at 0 output.txt:541. No Safe signature is required in the draining transaction. The approval, seven months earlier, was the authorization, and it authorized an address rather than a contract the Safe had audited. The bug is not a function that forgot onlyOwner. It is the approval plus the rule that CREATE addresses ar

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-SafeApprovalSquat_exp`: loss The Safe's entire balance of four tokens output.txt:357. 3,078,123.681646 USDC (3078123681646, 6 decimals). 351,374.076087103761073449 WAVAX (351374076087103761073449). 183.747433456727608183 WETH.e (183747433456727608183). 10.77385586 BTC.b (1077385586, 8 decimals). The test's USD headline is ~7.45M. This trace does not price the basket; date Avalanche / fork parent 98,603,854, attack block 98,603,855 output.txt:364. Approvals set 2026-03-07. The drain is the 2026-10 incident in the folder name. The trace has no block timestamp.
- Registry classes: `vuln/access-control · vuln/auth · vuln/logic`.
