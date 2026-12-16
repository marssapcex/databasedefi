# 2024-11 — NFTG Presale (BSC): `PresaleWithUSDT(amount, recipient)` credits the deposit at a **BNB/USD-chainlink-denominated unit price while only charging flat USDT** — 76.5 USDT in, a *constant* 989.64 USDT out of the contract's own treasury (~12.94× return) on every call: DODO flash 825.56 USDT, call 11×: 10,044.49 USDT

**Incident summary:** The NFTG presale contract `0x5fbBb391d54f4FB1d1CF18310c93d400BC80042E` (BSC, **unverified**, 8,260 bytes; owner `0x76eBdad3F69695dBD60cb64411562325cCfbEceD`; held **10,055.198 USDT** at fork) exposes a public **`PresaleWithUSDT(uint256 amount, address recipient)`** (selector `0x85d07203`). Intended: deposit USDT, receive presale tokens valued via the Chainlink **BNB/USD** feed (`latestAnswer() = 61,840,939,882` → $618.41, 8 decimals). But its accounting is broken: for a fixed deposit of **76.5 USDT** it pays the recipient a *constant* **989.64 USDT** back out of its own treasury — a **~12.94× return** — on every single call. The over-payout is keyed off the BNB/USD oracle: the presale multiplies the deposit by a BNB-denominated unit price while only *charging* a flat USDT amount, so the buyer pays in cheap USDT but is credited as if paying BNB-equivalent value — a risk-free arbitrage against the presale's USDT balance. (On each call it reads the oracle three times then settles.)

Attack (BSC, block **44,348,366**, **Nov 26, 2024**, tx `0xbd330fd17d0f825042474843a223547132a49abb0746a7e762a0b15cf4bd28f6`; attacker EOA `0x5af00B07a55F55775e4d99249DC7d81F5bc14c22`, contract `0x6deF9e4a6bb9C3bfE0648A11D3FfF14447079e78`; DODO DPP flash 825.56 USDT, zero fee):
1. approves the presale to spend its USDT;
2. calls `PresaleWithUSDT(76.5e18, self)` **11 times** inside the flash-loan callback — each call nets `989.64 − 76.5 = 913.14 USDT`;
3. repays the 825.56 USDT flash loan and sweeps **10,044.490615 USDT** to the EOA; the presale's USDT falls **10,055.20 → 10.71** (emptied to the wei).

**Loss: ~$10,044.** Bug class: **oracle/denomination mismatch in presale pricing → fixed ~12.94× over-payout per deposit**.

| Field | Value |
|---|---|
| Date | Nov 26, 2024 (block **44,348,366**) |
| Chain / block | BSC |
| Vulnerable contract | NFTG Presale `0x5fbBb391d54f4FB1d1CF18310c93d400BC80042E` (unverified) |
| Victim | The same presale contract (held 10,055.198 USDT) |
| Funding | DODO DPP flash 825.56 USDT |
| Attacker | EOA `0x5af00B07…4c22` / contract `0x6deF9e4a…9e78` |
| Attack tx | `0xbd330fd17d0f825042474843a223547132a49abb0746a7e762a0b15cf4bd28f6` |
| Loss | **+10,044.49 USDT** |
| Bug class | BNB/USD oracle mispriced USDT deposit |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NFTG_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NFTG_exp" (rewrite)

`PresaleWithUSDT(76.5e18, self)` × 11 → each pays 989.64 USDT → drains presale treasury.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-NFTG_exp` forks BSC at block **44,348,366**:

- PoC: 11 calls × (989.64 − 76.5) USDT; net **+10,044.490615 USDT** (tx `0xbd330fd1…28f6`).
- Registry notes: classes `vuln/oracle/wrong-feed · vuln/arithmetic/decimal-mismatch`.
