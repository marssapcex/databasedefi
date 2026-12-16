# 2025-03 — 0x MainnetSettler (ETH): the permissionless `execute()` accepts a `BASIC` action (`0x38c9c147`) whose **`sellToken == address(0)` branch** (commented `// TODO: check for zero bps`) performs an arbitrary external call to the attacker-chosen `pool` with attacker `data` — only Permit2 is restricted — so `pool = USDT`, `data = transferFrom(victim, attacker, 3_008_000_000)`: 3,008 USDT

**Incident summary:** The 0x **`MainnetSettler`** `0x0d0E364aa7852291883C162B22D6D81f6355428F` (Ethereum, Solidity `v0.8.25`, optimizer 1) exposes `execute(AllowedSlippage, bytes[] actions, bytes32 zidAndAffiliate)` (selector `0x00b35a4d`) as `takerSubmitted` — the caller (msg.sender via the transient payer) is treated as the swapper, with no signature. One of the actions, **`BASIC`** (selector `0x38c9c147`, decoding `(sellToken, bps, pool, offset, data)`), dispatches into `basicSellToPool` (src_flat…:5852-5894). That function has three branches keyed on `sellToken` — ETH, **`address(0)`**, and anything else — and the **`address(0)` branch (commented `// TODO: check for zero bps`) only checks the restricted-target guard**, which blocks exactly one address: Permit2 (`0x000000000022D473030F116dDEE9F6B43aC78BA3`) (6997 / 7000-7001). So the Settler — which users have approved — can be told to call **any** target with **any** calldata: an arbitrary-call confused deputy. (Same bug family as the Nov 2024 `MainnetSettler` incident.)

Attack (Ethereum mainnet, fork at block **22,022,764**, **March 2025**, tx `0x4e2f5bccc5d428c39cd93c64dcd2502d5cf05fb30892c753475155d498ef5887`; attacker EOA `0xC58A769E3089792670DFf22aB85A11983816323b`, contract `0x447cD3A83134941523e7c0676f80E4e99bAb28ab`, PoC re-deploys `SettlerExploit`):
1. submits `execute` with a `BASIC` action: `sellToken = address(0)`, `pool = USDT`, `offset = 0`, `data = abi.encodeWithSelector(IERC20.transferFrom.selector, victim, attacker, 3_008_000_000)`;
2. the victim `0x4D387992614Ff184fb587D590b76C00c48057b4b` had pre-approved the Settler for ~3.21e26 USDT (output.txt:1596);
3. the Settler executes `USDT.transferFrom(victim, attacker, 3,008 USDT)` from itself;
4. victim balance 3,008,000,000 → 0; attacker 0 → 3,008,000,000: **3,008 USDT** lost — a one-call confused-deputy theft.

**Loss: 3,008 USDT.** Bug class: **public `execute()` / `BASIC` action with `sellToken == address(0)` performing an arbitrary external call to attacker-chosen `pool` (confused deputy)**.

| Field | Value |
|---|---|
| Date | March 2025 (fork block **22,022,764**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MainnetSettler` `0x0d0E364aa7852291883C162B22D6D81f6355428F` (v0.8.25) |
| Victim | USDT holder `0x4D387992614Ff184fb587D590b76C00c48057b4b` |
| Attacker | EOA `0xC58A769E…323b` / contract `0x447cD3A8…28ab` |
| Attack tx | `0x4e2f5bccc5d428c39cd93c64dcd2502d5cf05fb30892c753475155d498ef5887` |
| Loss | **3,008 USDT** |
| Bug class | BASIC arbitrary call / confused deputy |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-ZeroExSettler_exp/ZeroExSettler_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ZeroExSettler_exp" (rewrite)

`execute` + BASIC with `sellToken=0`, `pool=USDT`, `data=transferFrom(victim, attacker, 3,008 USDT)` → drain via allowance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-ZeroExSettler_exp` forks Ethereum at block **22,022,764**:

- PoC: victim approval 321,312,213,123,123,143,242,344,143 USDT; **3,008,000,000 raw (3,008 USDT)** profit.
- Registry notes: classes `vuln/access-control/missing-auth · vuln/business-logic/arbitrary-call · vuln/business-logic/confused-deputy`.
