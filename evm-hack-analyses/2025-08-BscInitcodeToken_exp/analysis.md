# 2025-08 — BSC "DD" initcode-token drain `0x0B0d…c4Da`: public `0xdc0b3665` lets anyone feed **attacker-controlled token addresses and a swap path** into the victim, which swaps **its own WBNB** through the attacker's pairs and back: 0.913 WBNB (~$700)

**Incident summary:** The unverified BSC victim `0x0B0d67049FC34Fd8Ab2559A456a80276E805c4Da` exposes a public function (selector **`0xdc0b3665`**) that decodes two token addresses and an `amountIn`, then performs two PancakeSwap `swapExactTokensForTokensSupportingFeeOnTransferTokens` calls: forward `[WBNB, tokenA, tokenB]` using `amountIn = WBNB.balanceOf(address(this))` (the victim's **own WBNB**), approve `tokenB`, then reverse `[tokenB, tokenA, WBNB]` back to itself. **No access control, attacker-chosen path, `amountIn` always the contract's whole WBNB balance** — missing validation / unchecked return value / missing auth. The attacker deployed two fee-on-transfer ERC20s ("DD" and "Token57"), seeded DD/WBNB and DD/Token57 PancakeSwap pools with dust liquidity, and armed Token57 with a transfer rule so the round trip leaves the value with the attacker.

Attack (BSC, fork block **56,479,285**, **Aug 2025**, tx `0x33fa83ae1029a82ae4b46eb37432847f270a8e3690f2e9ba71a1e5172ff62a59`; attacker EOA `0xEBE15A67e37203563D0d99AafaF06ecF41305FbA`, contract `0xE603826Ac124450522684C763A37d0e181984716`):
1. deploys DD and Token57 (fee-on-transfer, attacker rules) and seeds DD/WBNB + DD/Token57 dust pools;
2. calls `0xdc0b3665` with path WBNB → DD → Token57: the victim pours its whole **912.716e15 WBNB** into the attacker's DD/WBNB pool, pulling ~99.998e15 DD, swapping to ~49.937e15 Token57;
3. the reverse leg routes the Token57 back through attacker-controlled fees/balances so the WBNB ends with the attacker;
4. victim 912.716e15 → 2,486,728 wei WBNB — **~0.913 WBNB** drained (on-chain alert **$700.32**).

**Loss: ~$700.32 (0.913 WBNB).** Bug class: **a public function lets any caller feed attacker-controlled token addresses and a swap path into the victim, which then swaps its own WBNB through them**.

| Field | Value |
|---|---|
| Date | Aug 2025 (fork block **56,479,285**) |
| Chain / block | BSC |
| Vulnerable contract | `0x0B0d67049FC34Fd8Ab2559A456a80276E805c4Da` (unverified) |
| Attacker | EOA `0xEBE15A67…5FbA` / contract `0xE603826A…4716` |
| Attack tx | `0x33fa83ae1029a82ae4b46eb37432847f270a8e3690f2e9ba71a1e5172ff62a59` |
| Loss | **~0.913 WBNB (~$700.32)** |
| Bug class | Public swap-back path injection |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-BscInitcodeToken_exp/BscInitcodeToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BscInitcodeToken_exp" (rewrite)

Deploy DD/Token57 + dust pools → call `0xdc0b3665` with attacker path → victim swaps its 0.913 WBNB out → attacker keeps it.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-BscInitcodeToken_exp` forks BSC at block **56,479,285**:

- PoC: victim 912.716e15 → 2,486,728 wei WBNB; **~0.913 WBNB ($700.32 on-chain)** (tx `0x33fa83ae…2a59`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/dependency/unchecked-return-value · vuln/access-control/missing-auth`.
