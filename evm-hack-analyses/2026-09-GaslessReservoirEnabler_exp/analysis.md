# 2026-09 — GaslessReservoirEnabler: GaslessReservoirEnabler — whitelisted WETH plus arbitrary module.call spends every standing approval

**Incident summary:** GaslessReservoirEnabler is a Polygon meta-transaction helper. The intended path is EIP-712: a user signs, a relayer calls executeMetaTransaction, and _msgSender() is the signer so the contract can transferFrom that user. A second entrypoint, erc20WithTransfersAndExecute(ERC20Transfer[], ExecutionInfo[]), was added to pull tokens and then call whitelisted modules. It is external and nonReentrant only. It does not check a signature, a role, or that data is a known function. _executeInternal requires moduleWhitelist[module] and module.isContract(), then module.call{value}(data). At the fork, moduleWhitelist(WETH) is true output.txt:381. WETH (0x7ceB23fD…f619) is a contract. Passing data = transferFrom(victim, attacker, amount) makes the enabler the ERC-20 msg.sender. Every holder who had approved the enabler — the approval the gasless flow needs — is then spendable by any caller. The historical transaction batches 466 such ExecutionInfos and takes 8.7199 WETH. The public alert also describes a wider set of about 997 holders across WETH and ZED. This PoC does not replay that calldata. It

**Loss: This tx: 8.7199 WETH from 466 victims (~$23.8K at the fork-block price; the ~$23K alert). This PoC drains the 3 largest: 2.354604103666610298 WETH, priced at $6,439 output.txt:363, output.txt:456.** Bug class: **vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/input-validation/missing**.

| Field | Value |
|---|---|
| Date | Polygon / attack block 94,199,850 (fork parent 94,199,849) / 2026-09-21 |
| Chain / block | Polygon / attack block 94,199,850 (fork parent 94,199,849) / 2026-09-21 |
| Vulnerable contract | GaslessReservoirEnabler — 0x9B58fDAdc16E30fBA313E044bf9e88689C3F163e |
| Victim / pool | WETH |
| Attacker | 0x46f54C1A86575679FC3d29666C1717E9786279Aa |
| Attacker contract | 0x26a3d1f28de682f116744a5f026848dc0d7862eb (the tx to; pre-deployed helper, not a creation) |
| Attack tx | 0x2e476745f0f546dbe4583359ea6258dfb4fababea08734f676df2e6006e1fdee |
| Loss | This tx: 8.7199 WETH from 466 victims (~$23.8K at the fork-block price; the ~$23K alert). This PoC drains the 3 largest: 2.354604103666610298 WETH, priced at $6,439 output.txt:363, output.txt:456 |
| Bug class | vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/input-validation/missing |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-GaslessReservoirEnabler_exp/GaslessReservoirEnabler_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-GaslessReservoirEnabler_exp" (rewrite)

GaslessReservoirEnabler is a Polygon meta-transaction helper. The intended path is EIP-712: a user signs, a relayer calls executeMetaTransaction, and _msgSender() is the signer so the contract can transferFrom that user. A second entrypoint, erc20WithTransfersAndExecute(ERC20Transfer[], ExecutionInfo[]), was added to pull tokens and then call whitelisted modules. It is external and nonReentrant only. It does not check a signature, a role, or that data is a known function. _executeInternal requires moduleWhitelist[module] and module.isContract(), then module.call{value}(data). At the fork, moduleWhitelist(WETH) is true output.txt:381. WETH (0x7ceB23fD…f619) is a contract. Passing data = transferFrom(victim, attacker, amount) makes the enabler the ERC-20 msg.sender. Every holder who had approved the enabler — the approval the gasless flow needs — is then spendable by any caller. The historical transaction batches 466 such ExecutionInfos and takes 8.7199 WETH. The public alert also describes a wider set of about 997 holders across WETH and ZED. This PoC does not replay that calldata. It

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-GaslessReservoirEnabler_exp`: loss This tx: 8.7199 WETH from 466 victims (~$23.8K at the fork-block price; the ~$23K alert). This PoC drains the 3 largest: 2.354604103666610298 WETH, priced at $6,439 output.txt:363, output.txt:456; date Polygon / attack block 94,199,850 (fork parent 94,199,849) / 2026-09-21.
- Registry classes: `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/input-validation/missing`.
