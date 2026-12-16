# 2025-01 — Odos Limit Order Router (Base): the public ERC-6492 `isValidSigImpl(_signer, _hash, _signature, allowSideEffects)` validator can be called with **`allowSideEffects = true`** and an arbitrary `(factory, factoryCalldata)` — it does `create2Factory.call(factoryCalldata)` **with the router as `msg.sender`**: pass USDC as "factory" and `transfer(attacker, routerBalance)`: 15,578.33 USDC

**Incident summary:** **`OdosLimitOrderRouter`** (`0xB6333E994Fd02a9255E794C177EfBDEB1FE779C7`, Base, Solidity v0.8.19, optimizer 1000; `contract OdosLimitOrderRouter is EIP712, Ownable2Step, SignatureValidator`, line 2370) inherits the Ambire `UniversalSigValidator` implementation of **ERC-6492** ("signature validation for predeploy contracts"). The fatal mistake: the deploy-call path is reachable through a **`public`** function **`isValidSigImpl(...)`**, whose `allowSideEffects` flag can be set to `true` by **anyone**, with fully attacker-controlled `(factory, factoryCalldata)` — so `create2Factory.call(factoryCalldata)` executes an arbitrary call **with `msg.sender == the router`** (arbitrary external call via public ERC-6492 universal signature validator).

Attack (Base, block **25,431,001**, **Jan 24, 2025**, tx `0xd10faa5b33ddb501b1dc6430896c966048271f2510ff9ed681dd6d510c5df9f6`; attacker EOA `0x4015d786e33c1842c3e4d27792098e4a3612fc0e`, contract `0x22a7da241a39f189a8aec269a6f11a238b6086fc`):
1. calls `odosRouter.isValidSigImpl(address(0x04), bytes32(0), abi.encodePacked(abi.encode(USDC, abi.encodeCall(IUSDC.transfer, (attacker, routerBalance)), hex"01"), ERC6492_DETECTION_SUFFIX), true)` — `_signer` with no code triggers the "deploy" branch, `USDC` is chosen as `create2Factory`, `transfer(attacker, routerBalance)` as `factoryCalldata`, and **`allowSideEffects = true`**;
2. the router executes `USDC.transfer(attacker, routerBalance)` from itself — moving its entire **15,578.334373 USDC** balance;
3. PoC: starts with 0.02 USDC, ends with **15,578.354373 USDC**; **+15,578.334373 USDC (~$15.6K)** on Base (~$50K campaign across chains).

**Loss: 15,578.33 USDC (~$50K campaign).** Bug class: **arbitrary external call via a public ERC-6492 universal signature validator (`allowSideEffects = true`)**.

| Field | Value |
|---|---|
| Date | Jan 24, 2025 (block **25,431,001**) |
| Chain / block | Base |
| Vulnerable contract | `OdosLimitOrderRouter` `0xB6333E994Fd02a9255E794C177EfBDEB1FE779C7` (v0.8.19) |
| Drained token | USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` |
| Attacker | EOA `0x4015d786…fc0e` / contract `0x22a7da24…86fc` |
| Attack tx | `0xd10faa5b33ddb501b1dc6430896c966048271f2510ff9ed681dd6d510c5df9f6` |
| Loss | **+15,578.334373 USDC (~$15.6K)** |
| Bug class | `isValidSigImpl` arbitrary call |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ODOS_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ODOS_exp" (rewrite)

`isValidSigImpl(signer=0x04, …, factory=USDC, calldata=transfer(attacker, bal), allowSideEffects=true)` → router transfers its USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-ODOS_exp` forks Base at block **25,431,001**:

- PoC: +0.02 → 15,578.354373 USDC; **+15,578.334373 USDC** (tx `0xd10faa5b…f9f6`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
