# 2025-08 — HEXOTC (ETH): permissionless `take(id)` fills an OTC offer at **the maker's stored price with no oracle/slippage/sanity check** — two live offers quoted HEX at 1e-6 and 4e-6 ETH/HEX vs ~4.0e-7 spot: buy cheap HEX on Uniswap V3, fill the stale orders: +0.12242 ETH

**Incident summary:** `HEXOTC` (`0x204B937FEaEc333E9e6d72D35f1D131f187ECeA1`, Ethereum, Solidity **v0.4.26**, optimizer 1 run) is a tiny peer-to-peer OTC escrow for ETH ⇄ HEX using `DSMath`: makers lock ETH (`escrowType == 1`) in `mapping(uint => OfferInfo) public offers { pay_amt, buy_amt, owner, timestamp, … }`, declaring how much HEX (8 dec, `0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39`) they want. **Anyone can fill via the permissionless `take(id)`**: the contract hands the escrowed ETH to the filler and pulls the maker's requested HEX from the filler's wallet. **No validation that the offer's ETH↔HEX rate is anywhere near market** — it blindly executes whatever the maker stored. Two live offers quoted HEX at **1e-6 and 4e-6 ETH/HEX** while the Uniswap-V3 spot was **~4.0e-7 ETH/HEX** (2.5×–10× cheaper) — missing oracle validation / stale-order slippage.

Attack (Ethereum mainnet, fork at **23,260,640**, **Aug 2025**, tx `0x23b69bef57656f493548a5373300f7557777f352ade8131353ff87a1b27e2bb3`; attacker EOA `0x07185a9e74f8dceb7d6487400e4009ff76d1af46`, contract `0x6e0113c4f1de65b98381baa6443b20834b70d4c5`):
1. buys **92,365.6 HEX** with 0.037 WETH on Uniswap V3 (`0x9e0905249CeEFfFB9605E034b534544684A58BE6`);
2. fills the two mispriced offers via `take(0x43)` and `take(0x2b)` with `msg.value == 0` (routing into `buyETH`), paying the makers 69,420 HEX and 22,500 HEX and receiving **0.06942 ETH** and **0.09 ETH** escrowed;
3. pays 91,920 HEX (bought for ~0.037 ETH), walks with 0.15942 ETH → net **+0.12242 ETH (~$500)** of over-paid escrow.

**Loss: ~$500 (+0.12242 ETH).** Bug class: **permissionless OTC order fill with no price/oracle/slippage validation → stale-order arbitrage**.

| Field | Value |
|---|---|
| Date | Aug 2025 (fork block **23,260,640**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `HEXOTC` `0x204B937FEaEc333E9e6d72D35f1D131f187ECeA1` (v0.4.26) |
| Token | HEX `0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39` (8 dec) |
| Liquidity | Uni V3 HEX/WETH `0x9e0905249CeEFfFB9605E034b534544684A58BE6` |
| Attacker | EOA `0x07185a9e…af46` / contract `0x6e0113c4…d4c5` |
| Attack tx | `0x23b69bef57656f493548a5373300f7557777f352ade8131353ff87a1b27e2bb3` |
| Loss | **+0.12242 ETH (~$500)** |
| Bug class | Mispriced OTC order arbitrage |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-Hexotic_exp/Hexotic_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Hexotic_exp" (rewrite)

Buy 92,365.6 HEX (0.037 WETH) → `take(0x43)` + `take(0x2b)` at stale price → 0.15942 ETH out → +0.12242 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-Hexotic_exp` forks Ethereum at block **23,260,640**:

- PoC: offers 1e-6 / 4e-6 vs spot 4.0e-7; **+0.12242 ETH** (tx `0x23b69bef…2bb3`).
- Registry notes: classes `vuln/oracle/missing-validation · vuln/defi/slippage`.
