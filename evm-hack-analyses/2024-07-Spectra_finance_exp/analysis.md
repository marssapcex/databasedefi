# 2024-07 — Spectra Finance (ETH): the Router's `KYBER_SWAP` command (`0x12`) `abi.decode`s an arbitrary `kyberRouter` and `targetData`, then does `kyberRouter.call{value: msg.value}(targetData)` — **no check it's KyberSwap** — so it can call **any address with any calldata as the Router itself**: `transferFrom(victim, attacker, bal)` on asdCRV: 188,013.365 asdCRV (~$73K)

**Incident summary:** Spectra Finance is a yield-tokenization protocol (PT/YT splitting of ERC-4626 tokens) whose **`Router`** (impl `0x51BdbfCd7656e2C25Ad1BC8037F70572B7142eCC` behind proxy `0x3d20601a…`, Solidity v0.8.20, optimizer 1 run) batches protocol actions into one tx à la the Uniswap Universal Router: `execute(bytes calldata _commands, bytes[] calldata _inputs, uint256 _deadline)` dispatches each command. To enable Spectra↔Kyber swaps the Router added a **`KYBER_SWAP` command (`0x12`)** whose handler (Dispatcher.sol:322-350) does: `(address kyberRouter, address tokenIn, uint256 amountIn, address tokenOut, , bytes memory targetData) = abi.decode(_inputs, (address, address, uint256, address, uint256, bytes));` then `(bool success, ) = kyberRouter.call{value: msg.value}(targetData);` — **there is no check that `kyberRouter` is the real KyberSwap aggregator**, and `targetData` is arbitrary. An attacker can therefore ask the Router to call **any address with any calldata, as the Router itself**. Since Spectra users grant the Router ERC-20 approvals (the entire point of a router), the attacker points it at asdCRV (`0x43E54C2E7b3e294De3A155785F52AB49d87B9922`, StakeDAO `SdCrvCompounder`) and makes it execute `transferFrom(victim, attacker, victimBalance)` — the Router is a previously-approved spender for the victim, so it succeeds. No flash loan, no capital — just one live approval.

Attack (Ethereum mainnet, block **20,369,956**, **July 23, 2024**, tx `0x491cf8b2a5753fdbf3096b42e0a16bc109b957dc112d6537b1ed306e483d0744`; attacker EOA `0x53635bf7b92b9512f6de0eb7450b26d5d1ad9a4c`, contract `0xba8ce86147ded54c0879c9a954f9754a472704aa`):
1. calls `execute` with command `KYBER_SWAP`, `kyberRouter = asdCRV`, `targetData = transferFrom(0x279a7DBFaE376427FFac52fcb0883147D42165FF, attacker, 188,013.365e18)`;
2. the Router's generic `.call` executes the token transfer as the approved spender;
3. victim loses **188,013.365 asdCRV (~$73K)**; attacker `0x7FA9…1496` gains the same.

**Loss: ~$73,000.** Bug class: **arbitrary external call / unsanitized call target (CWE-749) abusing third-party token approvals**.

| Field | Value |
|---|---|
| Date | July 23, 2024 (block **20,369,956**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Spectra `Router` impl `0x51BdbfCd7656e2C25Ad1BC8037F70572B7142eCC` (v0.8.20) |
| Stolen token / pool | asdCRV `0x43E54C2E7b3e294De3A155785F52AB49d87B9922` |
| Victim | `0x279a7DBFaE376427FFac52fcb0883147D42165FF` |
| Attacker | EOA `0x53635bf7…9a4c` / contract `0xba8ce861…04aa` |
| Attack tx | `0x491cf8b2a5753fdbf3096b42e0a16bc109b957dc112d6537b1ed306e483d0744` |
| Loss | **188,013.365 asdCRV (~$73K)** |
| Bug class | Arbitrary `.call` in `KYBER_SWAP` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Spectra_finance_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Spectra_finance_exp" (rewrite)

`KYBER_SWAP` decodes attacker `kyberRouter`/`targetData` → `.call` → `asdCRV.transferFrom(victim, …)` via Router approval.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-Spectra_finance_exp` forks Ethereum at block **20,369,956**:

- PoC: victim −188,013.365 asdCRV; attacker +188,013.365 asdCRV (~$73K) (tx `0x491cf8b2…0744`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
