# 2025-08 — PresaleV5 (ETH): in dynamic-sale mode `getV3Price()` quotes the sale token from the **live Uniswap V3 `slot0()`** — flash-borrow the sale token, dump it into the oracle pool to crash the spot price, `buyWithEth` ~201× cheap, then sell at fair value: 2.3157 ETH

**Incident summary:** PresaleV5 (proxy `0x9a15bB3a8FEc8d0d810691BAFE36f6e5d42360F7`, impl `0x09c135AACd…`, Ethereum, v0.8.9, optimizer 200; OZ `Initializable + OwnableUpgradeable + PausableUpgradeable + ReentrancyGuardUpgradeable`) sells a fixed token inventory with two pricing modes: fixed rounds (`dynamicSaleState == false`, price = `(amountOut * rounds[1][currentStep]) / getLatestPrice()` using Chainlink ETH/USD), and **dynamic sale (`dynamicSaleState == true`)**: price = `getV3Price(amountOut) + percent`, which reads a **Uniswap V3 pool's current `slot0()`** — the token price is taken straight from a manipulable spot price (spot-price oracle / price manipulation / flash loan / price calculation).

Attack (Ethereum mainnet, block **23,172,639**, **2025-08-18**, tx `0x0ef0cde3d8348fdced3adf7d0475ec1364236dd6ab1d8580addad96b004b604a`; attacker EOA `0x3a7E13dACccd3dE56b8186987F348bFd21dc4Ec5`, contract `0xdC781c9714382e9F973E9d687ACae0FB37225F52`):
1. flash-borrows ~502.97e24 sale tokens from a separate (high-liquidity) V3 pool;
2. dumps them into the oracle pool to crash the spot price;
3. calls `buyWithEth` **~201 times**, each buying presale tokens at the crashed price;
4. sells the bought tokens at fair value, repays the flash;
5. attacker 0 ETH → **2.315719834682185727 ETH** profit.

**Loss: 2.3157 ETH.** Bug class: **the presale's `getV3Price()` quotes the sale token from the live `slot0()` of a Uniswap V3 pool**.

| Field | Value |
|---|---|
| Date | 2025-08-18 (block **23,172,639**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | PresaleV5 proxy `0x9a15bB3a8FEc8d0d810691BAFE36f6e5d42360F7` (impl `0x09c135AA…`, v0.8.9) |
| Attacker | EOA `0x3a7E13dA…4Ec5` / contract `0xdC781c97…5F52` |
| Attack tx | `0x0ef0cde3d8348fdced3adf7d0475ec1364236dd6ab1d8580addad96b004b604a` |
| Loss | **+2.3157 ETH** |
| Bug class | slot0 spot-price manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-PresaleV5_exp/PresaleV5_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "PresaleV5_exp" (rewrite)

Flash 502.97e24 sale tokens → crash V3 pool spot → 201× `buyWithEth` cheap → sell at fair → +2.3157 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-PresaleV5_exp` forks Ethereum at block **23,172,639**:

- PoC: **2.315719834682185727 ETH** (tx `0x0ef0cde3…604a`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack · vuln/logic/price-calculation`.
