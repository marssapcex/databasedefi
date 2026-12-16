# 2026-09 — EtherFiVedaAtomicQueue: ether.fi Liquid / Veda AtomicQueue — Unauthenticated solver Drain

**Incident summary:** 1. ether.fi Liquid withdrawals on Ethereum share a Veda AtomicQueue (AtomicQueue.sol). Users who want to sell liquidETH (or other vault shares) for a want asset approve the queue and open an AtomicRequest. 2. solve(offer, want, users, runData, solver) is permissionless. The last argument is an unauthenticated address. The queue (a) pulls offer from each listed user to solver, (b) calls IAtomicSolver(solver).finishSolve(...), then (c) pulls want from solver to each user via want.safeTransferFrom (AtomicQueue.sol:230). 3. Step (c) reuses the same allowance users granted so the queue could take their *offer* tokens. Nothing binds that allowance to "only when I am the request owner". Naming a prior approver as solver spends it as *want*. 4. finishSolve is a high-level interface call. On this 0.8.21 bytecode an empty-code EOA reverts (extcodesize == 0), but the live victims were EIP-7702 smart accounts / tiny wallets whose unknown-selector path was a no-op. The queue then continues as if a real solver had sourced want. 5. The attacker needed no capital. They minted a worthless ERC20, open

**Loss: 14.445541086626480232 liquidETH + 7.047848 USDC in the PoC (14445541086626480232 wei + 7047848 USDC wei, output.txt:9–output.txt:10). The live attacker swapped that inventory to 15.453645063405167626 ETH (~$38.2k at ~$2,.** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork 25,952,623 / 11 Sep 2026 |
| Chain / block | Ethereum (chainId 1) / fork 25,952,623 / 11 Sep 2026 |
| Vulnerable contract | AtomicQueue (tagged ether.fi Withdrawal Queue) — 0xD45884B592E316eB816199615A95C182F75dea07 |
| Victim / pool | ether.fi Liquid / liquidETH — 0xf0bb20865277aBd641a307eCe5Ee04E79073416C (BoringVault) |
| Attacker | 0xa5CC6e490Bce9185fA47b421f2EaC677A83B64Ea (nonce 0 on the live tx) |
| Attacker contract | CREATE'd in the live tx then self-destructed: 0x7f5A5f66…DEC1 (wrapper) → 0x679c53fF…663E (drain + swap helper) → 0xd9b51a9b…3f64 (junk ERC20). PoC deploys its own EtherFiVedaAtomicQueueExploit |
| Attack tx | 0x7cbe0b4349513fed6d03ba8bf9ed708e10e07a501d10b5f344a25ae10595599b @ Ethereum block 25952624 (2026-09-11 07:20 UTC) |
| Loss | 14.445541086626480232 liquidETH + 7.047848 USDC in the PoC (14445541086626480232 wei + 7047848 USDC wei, output.txt:9–output.txt:10). The live attacker swapped that inventory to 15.453645063405167626 ETH (~$38.2k at ~$2,471/ETH) |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-EtherFiVedaAtomicQueue_exp/EtherFiVedaAtomicQueue_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-EtherFiVedaAtomicQueue_exp" (rewrite)

1. ether.fi Liquid withdrawals on Ethereum share a Veda AtomicQueue (AtomicQueue.sol). Users who want to sell liquidETH (or other vault shares) for a want asset approve the queue and open an AtomicRequest. 2. solve(offer, want, users, runData, solver) is permissionless. The last argument is an unauthenticated address. The queue (a) pulls offer from each listed user to solver, (b) calls IAtomicSolver(solver).finishSolve(...), then (c) pulls want from solver to each user via want.safeTransferFrom (AtomicQueue.sol:230). 3. Step (c) reuses the same allowance users granted so the queue could take their *offer* tokens. Nothing binds that allowance to "only when I am the request owner". Naming a prior approver as solver spends it as *want*. 4. finishSolve is a high-level interface call. On this 0.8.21 bytecode an empty-code EOA reverts (extcodesize == 0), but the live victims were EIP-7702 smart accounts / tiny wallets whose unknown-selector path was a no-op. The queue then continues as if a real solver had sourced want. 5. The attacker needed no capital. They minted a worthless ERC20, open

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-EtherFiVedaAtomicQueue_exp`: loss 14.445541086626480232 liquidETH + 7.047848 USDC in the PoC (14445541086626480232 wei + 7047848 USDC wei, output.txt:9–output.txt:10). The live attacker swapped that inventory to 15.453645063405167626 ETH (~$38.2k at ~$2,471/ETH); date Ethereum (chainId 1) / fork 25,952,623 / 11 Sep 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call`.
