# 2026-05 — Renegade: Renegade Darkpool Exploit — Re-Initializable Proxy → Attacker-Controlled delegatecall

**Incident summary:** The Renegade Darkpool is an upgradeable proxy whose logic lives in an Arbitrum Stylus (Rust) implementation. Its initialize(...) function — which records core protocol addresses including an injectedLogic/"executor" address — was not protected by a one-shot initializer guard and could be called a *second* time by anyone, even though the pool had already been initialized and held real user funds. The attacker: 1. Re-called initialize on the live, funded proxy, passing their own contract (0x33FB...4a34) as the first address argument. This overwrote the slot that the legitimate deployment had set (it held 993219) with the attacker's address (output.txt L1769-1773). 2. Called updateWallet — a normal user-facing entry point. Inside the proxy's storage context, updateWallet delegatecalls into the address that initialize just stored. Because that address is now the attacker's contract, the attacker gains arbitrary code execution with the proxy as msg.sender / storage owner. 3. The injected code (drainTokens()) simply loops over the 26 tokens the Darkpool held and calls token.transfer(attack

**Loss: ~$210K — 26 ERC-20 tokens drained from the Darkpool. Largest: 104,383.59 USDC + 0.3466 WBTC (~$34.7K) + 10.276 WETH (~$24.7K).** Bug class: **vuln/access-control/uninitialized-proxy · vuln/dependency/unsafe-external-call · vuln/dependency/upgradeable-contract**.

| Field | Value |
|---|---|
| Date | Arbitrum One / May 2026 |
| Chain / block | Arbitrum One / May 2026 |
| Vulnerable contract | Renegade Darkpool proxy 0x30bD8eAb29181F790D7e495786d4B96d7AfDC518 (Arbiscan) delegating to Stylus impl 0xC038933d0b33359f5C87B4B2f92Ee0DAd11EaDc5 |
| Victim / pool | The Renegade Darkpool itself (custodian of pooled deposits) |
| Attacker | 0x777253F28AdC29645152b7b41BE5c772A9657777 |
| Attacker contract | 0x33FB722C76D4e9fC0c86BbF10EBDeA45a4434a34 |
| Attack tx | 0x0e494685ace16d372066c5b4db959b58ebac6d88166c2d9d618e0e421dc0c77e |
| Loss | ~$210K — 26 ERC-20 tokens drained from the Darkpool. Largest: 104,383.59 USDC + 0.3466 WBTC (~$34.7K) + 10.276 WETH (~$24.7K) |
| Bug class | vuln/access-control/uninitialized-proxy · vuln/dependency/unsafe-external-call · vuln/dependency/upgradeable-contract |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-Renegade_exp/Renegade_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-Renegade_exp" (rewrite)

The Renegade Darkpool is an upgradeable proxy whose logic lives in an Arbitrum Stylus (Rust) implementation. Its initialize(...) function — which records core protocol addresses including an injectedLogic/"executor" address — was not protected by a one-shot initializer guard and could be called a *second* time by anyone, even though the pool had already been initialized and held real user funds. The attacker: 1. Re-called initialize on the live, funded proxy, passing their own contract (0x33FB...4a34) as the first address argument. This overwrote the slot that the legitimate deployment had set (it held 993219) with the attacker's address (output.txt L1769-1773). 2. Called updateWallet — a normal user-facing entry point. Inside the proxy's storage context, updateWallet delegatecalls into the address that initialize just stored. Because that address is now the attacker's contract, the attacker gains arbitrary code execution with the proxy as msg.sender / storage owner. 3. The injected code (drainTokens()) simply loops over the 26 tokens the Darkpool held and calls token.transfer(attack

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-Renegade_exp`: loss ~$210K — 26 ERC-20 tokens drained from the Darkpool. Largest: 104,383.59 USDC + 0.3466 WBTC (~$34.7K) + 10.276 WETH (~$24.7K); date Arbitrum One / May 2026.
- Registry classes: `vuln/access-control/uninitialized-proxy · vuln/dependency/unsafe-external-call · vuln/dependency/upgradeable-contract`.
