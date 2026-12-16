# 2025-03 — RnsPay (ETH): `pay(Payment calldata)` accepts an arbitrary `dexRouterContractAddress` and arbitrary `dexRouterFeedData` and does a low-level `router.call(feedData)` **from RnsPay** — point the "router" at a token a victim approved to RnsPay and execute `transferFrom(victim, attacker, bal)`: 1,050 USDC

**Incident summary:** **RnsPay** (`0x4c7f92d77b331EA74092e2E347c9FD026FAA1c3f`, Ethereum, solc v0.8.18, optimizer 800,000 runs) is an Ownable2Step payment-routing contract: a `Payment` struct (`orderId`, `payTokenAmountIn`, `receiptTokenAmountOut`, `feeAmount`, `payTokenContractAddress`, **`dexRouterContractAddress`**, …) is passed to the single public `pay(Payment calldata payment)`. **The flaw: `pay()` lets the caller choose an arbitrary `dexRouterContractAddress` plus arbitrary `dexRouterFeedData` and performs a low-level `router.call(feedData)` from RnsPay's own address** — so an attacker can aim that call at any token a victim has approved to RnsPay (an arbitrary target + arbitrary calldata; unsafe external call / missing validation). The exploit supplies a `FakeToken` as both `payToken` and `receiptToken` so RnsPay's own pre/post `balanceOf(address(this))` checks return a constant `1` and pass trivially, while the "router" call does `USDC.transferFrom(victim, attacker, 1_050e6)`.

Attack (Ethereum mainnet, block **21,988,705**, **2025-03-06**, tx `0x69a825ffedeb4461afc95e21475c011b1675a95d318bb1dd63b13307dfe3b9ed`; attacker EOA `0x806D9D1F1B80107A294393c76258b69b441565f0`, contract `0x5198bc63edf0f9d9926c4cd4db4ef18032ac4767`):
1. calls `pay(...)` with a fake token as `payToken`/`receiptToken` and the victim's USDC as the "exchange" target with `transferFrom` calldata;
2. RnsPay's own call pulls the victim's **1,050 USDC**;
3. swaps the USDC through Uniswap V2 (USDC/WETH) for 0.4626 WETH, unwraps, forwards **0.4632 ETH** to the EOA; loss 1,050 USDC (~$1,050).

**Loss: 1,050 USDC (~$1,050).** Bug class: **arbitrary `dexRouterContractAddress` + `dexRouterFeedData` with low-level `router.call(feedData)`**.

| Field | Value |
|---|---|
| Date | 2025-03-06 (block **21,988,705**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | RnsPay `0x4c7f92d77b331EA74092e2E347c9FD026FAA1c3f` (solc 0.8.18) |
| Attacker | EOA `0x806D9D1F…65f0` / contract `0x5198bc63…4767` |
| Attack tx | `0x69a825ffedeb4461afc95e21475c011b1675a95d318bb1dd63b13307dfe3b9ed` |
| Loss | **1,050 USDC (~$1,050)** |
| Bug class | Arbitrary router call in `pay()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-RnsPay_exp/RnsPay_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "RnsPay_exp" (rewrite)

Fake payToken/receiptToken → router = USDC, feed = `transferFrom(victim, attacker)` → RnsPay pulls 1,050 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-RnsPay_exp` forks Ethereum at block **21,988,705**:

- PoC: 1,050 USDC → 0.4626 WETH → **0.4632 ETH** to EOA (tx `0x69a825ff…b9ed`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/logic/missing-check · vuln/dependency/unsafe-external-call`.
