# 2023-12 — HYPR: the OP-Stack `L1StandardBridge` proxy was **never initialized** — call `initialize(attacker)` to set the trusted `messenger` to your own contract, then `finalizeERC20Withdrawal(...)`: `onlyOtherBridge` checks `msg.sender == messenger` (true) and `messenger.xDomainMessageSender() == OTHER_BRIDGE` (your contract just returns `0x4200…0010`) → 2,570,000 HYPR out of the bridge in two calls

**Incident summary:** HYPR deployed an **OP-Stack Bedrock `L1StandardBridge`** (impl `0xE468B43b4Ae4D750Cd6a5D7EdACC1A751302c99C`, Solidity 0.8.15) behind a legacy `L1ChugSplashProxy` (`0x40C31236B228935b0329eFF066B1AD96e319595e`) — and the proxy was **never initialized**. `initialize(CrossDomainMessenger _messenger)` (L1StandardBridge.sol:90) is `public`, guarded only by OpenZeppelin `reinitializer(2)`; because the proxy's `_initialized` slot had never advanced (the implementation's constructor ran in the implementation's own storage), **anyone could call `initialize` on the proxy** and point the trusted `messenger` at any address.

Attack (Ethereum mainnet, block **18,774,584**, **Dec 13, 2023**, tx `0x51ce3d9cfc85c1f6a532b908bb2debb16c7569eb8b76effe614016aac6635f65`; attacker EOA `0x3ea6ba6d3415e4dfd380516c799aafa94e420519`, contract `0xba6fa6e8500cd8eeda8ebb9dfbcc554ff4a3eb77`; HYPR token `0x31aDdA225642a8f4D7e90d4152BE6661ab22a5a2`):
1. **`initialize(attacker)`** — storage slot 3 (`messenger`, `0xf0e9a593…`) now points at the attacker's contract;
2. **`finalizeERC20Withdrawal(HYPR, l2Token, bridge, attacker, 2_570_000e18, "")`** → `finalizeBridgeERC20`, gated by `onlyOtherBridge` (StandardBridge.sol:109-115): `msg.sender == messenger` passes because the attacker calls through its own contract, and `messenger.xDomainMessageSender() == OTHER_BRIDGE` passes because the attacker's contract simply **returns the hard-coded L2 bridge predeploy** `0x4200…0010`;
3. HYPR is not an OptimismMintable token, so the bridge takes the `safeTransfer` branch and sends **2,570,000 HYPR** from its own balance → bridge 2,570,012 → 12 HYPR (**~$200K**), no flash loan, no capital.

**Loss: ~$200K (2,570,000 HYPR).** Bug class: **uninitialized proxy → attacker-controlled cross-domain messenger → spoofed `onlyOtherBridge` authorization**.

| Field | Value |
|---|---|
| Date | Dec 13, 2023 (block **18,774,584**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `L1StandardBridge` proxy `0x40C31236B228935b0329eFF066B1AD96e319595e` (impl `0xE468B43b…c99C`) |
| Token drained | HYPR `0x31aDdA225642a8f4D7e90d4152BE6661ab22a5a2` |
| Attacker | EOA `0x3ea6ba6d…0519` / contract `0xba6fa6e8…eb77` |
| Attack tx | `0x51ce3d9cfc85c1f6a532b908bb2debb16c7569eb8b76effe614016aac6635f65` |
| Loss | **2,570,000 HYPR (~$200K)** |
| Bug class | Uninitialized bridge proxy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HYPR_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HYPR_exp" (rewrite)

`initialize(attacker)` → fake messenger → `finalizeERC20Withdrawal` 2,570,000 HYPR → **~$200K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-HYPR_exp` forks Ethereum at block **18,774,584**:

- PoC: bridge 2,570,012 → 12 HYPR; drained **2,570,000 HYPR** (tx `0x51ce3d9c…5f65`).
- Registry notes: classes `vuln/access-control/uninitialized-proxy · vuln/bridge/message-spoofing`.
