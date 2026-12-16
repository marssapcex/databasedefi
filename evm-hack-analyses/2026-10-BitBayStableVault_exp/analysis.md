# 2026-10 — BitBayStableVault: BitBay StableVault — withdraw on an empty position pays the caller the whole vault, uncapped by shares

**Incident summary:** UsdcDaiV4Vault keeps its funds as a single Uniswap v4 DAI/USDC position. withdraw(shareAmount, deadline, addDust) is supposed to burn shareAmount and return the caller their pro-rata slice. But its internal _withdraw begins with a fast-path for the case where the vault holds no live position — if (liquidity == 0) — and in that branch it sends the whole DAI and USDC balance to recipient, never multiplying by shareAmount / totalShares. The attacker turns that branch on. They deposit 1 wei to become a shareholder output.txt:1644, then push the pool tick from 276324 up to 276326 with a large DAI→USDC swap output.txt:1545, moving the vault position out of range. That lets a non-minter call reposition(), which removes all liquidity, recomputes a fresh range, and — because the recomputed newLiquidity rounds to 0 — re-adds nothing and sets liquidity = 0 (Repositioned(276324, 276327, 0) output.txt:2069). The whole position, 14,838.466608989135865711 DAI, now sits idle in the vault output.txt:2093. Finally withdraw(1, …, false) hits the empty-position branch and transfers all of it to the 1-we

**Loss: 14,824.576943690080233925 DAI net on the exploit contract (final DAI − working capital) output.txt:1550, output.txt:2228. On-chain the attacker kept 14,813.548248 USDC after repaying both flash loans; the vault's gross l.** Bug class: **vuln/logic/missing-check · vuln/defi/share-accounting · vuln/defi/price-manipulation**.

| Field | Value |
|---|---|
| Date | Polygon (chainId 137) / fork parent 95,204,941, attack block 95,204,942 / block.timestamp 1,791,512,622 = 2026-10-08 23:43:42 UTC |
| Chain / block | Polygon (chainId 137) / fork parent 95,204,941, attack block 95,204,942 / block.timestamp 1,791,512,622 = 2026-10-08 23:43:42 UTC |
| Vulnerable contract | UsdcDaiV4Vault 0x048E88311ca84876aeA086125825492e2AF2e5A0. VERIFIED (StableVault.sol, solc 0.8.30). Source copied to sources/UsdcDaiV4Vault_048E88/. A Uniswap v4 DAI/USDC concentrated-liquidity vault. |
| Victim / pool | 14,838.466608989135865711 DAI — the vault's entire idle balance, sent to the attacker by withdraw(1) through the liquidity == 0 fast-path output.txt:1548, output.txt:2143. Matches the on-chain Withdrawn transfer exactly. Reported figure ~14,838.47 DAI. |
| Attacker | 0x59Ae3c8dd50063429D86BdaEBbC350fB64e9884B |
| Attacker contract | 0xc2C6F4F7E1425bE1DCB996175Cf7852bF53c23E2 (unverified). Reconstructed here as BitBayExploiter. |
| Attack tx | 0x5b795dc5c5e1665b712c7ccf478c1d8c59a162d698f4e0bfb40bd303e04a7ff2 (block 95,204,942) |
| Loss | 14,824.576943690080233925 DAI net on the exploit contract (final DAI − working capital) output.txt:1550, output.txt:2228. On-chain the attacker kept 14,813.548248 USDC after repaying both flash loans; the vault's gross loss is below. |
| Bug class | vuln/logic/missing-check · vuln/defi/share-accounting · vuln/defi/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-BitBayStableVault_exp/BitBayStableVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-BitBayStableVault_exp" (rewrite)

UsdcDaiV4Vault keeps its funds as a single Uniswap v4 DAI/USDC position. withdraw(shareAmount, deadline, addDust) is supposed to burn shareAmount and return the caller their pro-rata slice. But its internal _withdraw begins with a fast-path for the case where the vault holds no live position — if (liquidity == 0) — and in that branch it sends the whole DAI and USDC balance to recipient, never multiplying by shareAmount / totalShares. The attacker turns that branch on. They deposit 1 wei to become a shareholder output.txt:1644, then push the pool tick from 276324 up to 276326 with a large DAI→USDC swap output.txt:1545, moving the vault position out of range. That lets a non-minter call reposition(), which removes all liquidity, recomputes a fresh range, and — because the recomputed newLiquidity rounds to 0 — re-adds nothing and sets liquidity = 0 (Repositioned(276324, 276327, 0) output.txt:2069). The whole position, 14,838.466608989135865711 DAI, now sits idle in the vault output.txt:2093. Finally withdraw(1, …, false) hits the empty-position branch and transfers all of it to the 1-we

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-BitBayStableVault_exp`: loss 14,824.576943690080233925 DAI net on the exploit contract (final DAI − working capital) output.txt:1550, output.txt:2228. On-chain the attacker kept 14,813.548248 USDC after repaying both flash loans; the vault's gross loss is below.; date Polygon (chainId 137) / fork parent 95,204,941, attack block 95,204,942 / block.timestamp 1,791,512,622 = 2026-10-08 23:43:42 UTC.
- Registry classes: `vuln/logic/missing-check · vuln/defi/share-accounting · vuln/defi/price-manipulation`.
