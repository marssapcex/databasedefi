# 2025-07 — MulticallWithETH (BSC): `aggregate()` executes caller-supplied `(target, callData, value)` **verbatim from the contract's own address** with no access control or allowlist — call it to make the multicall run `USDC.transferFrom(victim, attacker, balance)` as the approved spender: 10,536.89 USDC

**Incident summary:** `MulticallWithETH` (`0x3DA0F00d5c4E544924bC7282E18497C4A4c92046`, BSC, v0.8.20, optimizer 200) is a Multicall3-style batch executor. Its `aggregate(Call[] calls)` (selector `0xc9586258`, contracts_MulticallWithETH.sol:17-35) loops over a caller-supplied list of `(target, callData, value, allowFailure)` and runs `(bool success, bytes memory ret) = calls[i].target.call{value: calls[i].value}(calls[i].callData)` — **no access control, no target allowlist, no calldata restriction** (also `viewAggregate` :37-46 staticcall, `getBalances` :70-77). Every sub-call runs with `msg.sender == MulticallWithETH`, so any privilege/allowance ever granted *to the multicall* is freely usable by anyone — arbitrary external call / unauthenticated proxy-call (missing auth / unsafe external call / missing allowance).

Attack (BSC, block **55,371,342**, **July 2025**, tx `0x6da7be6edf3176c7c4b15064937ee7148031f92a4b72043ae80a2b3403ab6302`; attacker EOA `0x726fb298168c89d5dce9a578668ab156c7e7be67`, contract `0x756d614e3d277baea260f64cc2ab9a3ac89877d3`):
1. the victim `0xfb0De204791110Caa5535aeDf4E71dF5bA68A581` had earlier granted the Multicall an (effectively) unlimited **USDC** (`0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`) allowance;
2. a single `aggregate()` call with one sub-call: `USDC.transferFrom(victim, attacker, victimBalance)`;
3. because the multicall is the approved spender, the transfer succeeds → **10,536.89 USDC** (`10,536,885,633,853,077,370,507` wei, 18-dec BSC USDC).

**Loss: ~10,536.89 USDC.** Bug class: **arbitrary external call / unauthenticated proxy-call (CWE-749, "phantom approval drain")**.

| Field | Value |
|---|---|
| Date | July 2025 (block **55,371,342**) |
| Chain / block | BSC |
| Vulnerable contract | `MulticallWithETH` `0x3DA0F00d5c4E544924bC7282E18497C4A4c92046` (v0.8.20) |
| Victim | approver `0xfb0De204791110Caa5535aeDf4E71dF5bA68A581` |
| Drained asset | USDC (BSC) `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d` |
| Attacker | EOA `0x726fb298…be67` / contract `0x756d614e…77d3` |
| Attack tx | `0x6da7be6edf3176c7c4b15064937ee7148031f92a4b72043ae80a2b3403ab6302` |
| Loss | **10,536.89 USDC** |
| Bug class | Arbitrary aggregate() call |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-MulticallWithETH_exp/MulticallWithETH_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "MulticallWithETH_exp" (rewrite)

`aggregate([USDC.transferFrom(victim, attacker, bal)])` → multicall is approved spender → 10,536.89 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-MulticallWithETH_exp` forks BSC at block **55,371,342**:

- PoC: **10,536,885,633,853,077,370,507 wei USDC → ~10,536.89 USDC** (tx `0x6da7be6e…6302`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/missing-allowance`.
