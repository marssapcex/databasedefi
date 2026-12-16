# 2025-08 — Size Credit `LeverageUp` (ETH): the `GenericRoute` swap does `params.router.call(params.data)` with **caller-supplied router and calldata** — set router = the victim PT token and data = `transferFrom(victim, attacker, allowance)` and the zap calls it as itself, spending the victim's standing approval: 20,000 PT-wstUSR (~$19.7K)

**Incident summary:** `LeverageUp` (`0xF4a21Ac7e51d17A0e1C8B59f7a98bb7A97806f14`, Ethereum, v0.8.23, optimizer 200) is a "one-click leverage" zap over the Size Credit market; it pulls the user's input, swaps to collateral, deposits and loops borrow/swap/deposit, and supports several swap back-ends including a catch-all **`GenericRoute`** `_swapGenericRoute` (src_liquidator_DexSwap.sol:212-223): `GenericRouteParams memory params = abi.decode(data, …); IERC20(params.tokenIn).forceApprove(params.router, type(uint256).max); (bool success,) = params.router.call(params.data);`. **Both `params.router` and `params.data` come straight from the external caller** — no allow-list, no selector filter, no check that `data` is a swap — so the contract can be made to call **any address with any calldata, as itself**. Since users grant `LeverageUp` standing ERC-20 approvals on collateral PT tokens, the attacker picks `router = PT-wstUSR` and `data = transferFrom(victim, attacker, allowance)` (unsafe external call / missing auth).

Attack (Ethereum mainnet, block **23,145,764**, **Aug 2025**, tx `0xc7477d6a5c63b04d37a39038a28b4cbaa06beb167e390d55ad4a421dbe4067f8`; attacker EOA `0xa7e9b982b0e19a399bc737ca5346ef0ef12046da`, contract `0xa6dc1fc33c03513a762cdf2810f163b9b0fd3a71`; victim `0x83eCCb05386B2d10D05e1BaEa8aC89b5B7EA8290` held 25,587 PT-wstUSR, had approved 20,000 to LeverageUp):
1. calls the GenericRoute with `tokenIn` = `PT-wstUSR-25SEP2025` (`0x23E60d1488525bf4685f53b3aa8E676c30321066`), `router = PT-wstUSR`, `data = transferFrom(victim, attacker, 20,000e18)`;
2. LeverageUp — the approved spender — executes the transfer;
3. steals **20,000 PT-wstUSR (~$19.7K)** — no flash loan, no price manipulation, no capital.

**Loss: ~$19.7K (20,000 PT-wstUSR).** Bug class: **arbitrary external call (unvalidated `address.call`) abusing the contract's standing token approvals**.

| Field | Value |
|---|---|
| Date | Aug 2025 (block **23,145,764**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `LeverageUp` `0xF4a21Ac7e51d17A0e1C8B59f7a98bb7A97806f14` (v0.8.23) |
| Victim | `0x83eCCb05386B2d10D05e1BaEa8aC89b5B7EA8290` |
| Drained asset | PT-wstUSR-25SEP2025 `0x23E60d1488525bf4685f53b3aa8E676c30321066` |
| Attacker | EOA `0xa7e9b982…46da` / contract `0xa6dc1fc3…3a71` |
| Attack tx | `0xc7477d6a5c63b04d37a39038a28b4cbaa06beb167e390d55ad4a421dbe4067f8` |
| Loss | **20,000 PT-wstUSR (~$19.7K)** |
| Bug class | GenericRoute arbitrary call |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-SizeCredit_exp/SizeCredit_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SizeCredit_exp" (rewrite)

GenericRoute router = PT token, data = `transferFrom(victim, attacker, 20,000e18)` → zap runs as approved spender → 20,000 PT-wstUSR.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-SizeCredit_exp` forks Ethereum at block **23,145,764**:

- PoC: **20,000 PT-wstUSR (~$19.7k)** (tx `0xc7477d6a…67f8`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
