# 2024-09 — Bedrock DeFi uniBTC (ETH): `Vault.mint()` payable mints the 8-decimal BTC-pegged uniBTC against the chain's **native coin at 1 native : 1 uniBTC**, only rescaling decimals (`msg.value / 1e10`) — no oracle, no asset check — an Ethereum-mainnet Vault that still assumes "native coin == BTC": 30.8 ETH → 30.8 uniBTC → 27.84 WBTC → 680.40 WETH: 649.60 WETH (~$1.55M; ~$1.7M total)

**Incident summary:** Bedrock is a liquid-(re)staking protocol whose **uniBTC** (`0x004E9C3EF86bc1ca1f0bB5C7662861Ee93350568`, 8 decimals, BTC-pegged) receipts are minted 1:1 against BTC value via the **`Vault`** implementation `0x702696b2aA47fD1D4feAAF03CE273009Dc47D901` (Solidity v0.8.17, optimizer 200) behind `TransparentUpgradeableProxy` `0x047D41F2544B7F63A8e991aF2068a363d210d6Da`. Its payable **`mint()`** (Vault.sol:2413-2416, versus the ERC20 `mint(token, amount)` at 2421-2424) treats `msg.value` as if it were native **BTC** at a flat **1 native : 1 uniBTC** ratio; the only conversion is a decimal rescale `uniBTCAmt = msg.value / 1e10` (2531-2534) turning 18-decimal native into 8-decimal uniBTC. **There is no price oracle and no asset check** — the code assumes "the native coin of this chain *is* BTC," true only on Bitcoin-L2s where the gas token is BTC. On **Ethereum mainnet** the deployed Vault happily accepts **ETH** and mints the same nominal uniBTC: 1 ETH (~$2,400) buys 1 uniBTC (~$63,000 of BTC).

Attack (Ethereum mainnet, fork at **20,836,583**, attack block **20,836,584**, **Sept 26, 2024**, tx `0x725f0d65340c859e0f64e72ca8260220c526c3e0ccde530004160809f6177940`; attacker EOA `0x2bFB373017349820dda2Da8230E6b66739BE9F96`, contract `0x0C8da4f8B823bEe4D5dAb73367D45B5135B50faB`):
1. flash-loans **30.8 WETH** from Balancer (zero fee), unwraps to 30.8 ETH;
2. `Vault.mint{value: 30.8 ETH}()` → **30.8 uniBTC** (3.08e9 wei);
3. swaps uniBTC → **27.84 WBTC** on the uniBTC/WBTC 0.05% Uni-V3 pool (`0x3a32F5040Bc4d8417e78E236eb2C48c90e003FDa`);
4. swaps WBTC → **680.40 WETH** on WBTC/WETH 0.05% (`0x4585FE77225b41b697C938B018E2Ac67Ac5a20c0`);
5. repays the flash loan; **+649.60 WETH** profit in one tx — permissionless, deterministic, scaling linearly with flash size; **~$1.7M** total incident.

**Loss: ~$1.7M total (649.60 WETH PoC).** Bug class: **mispriced minting — native asset (ETH) assumed to be BTC; wrong-chain / missing-oracle deployment**.

| Field | Value |
|---|---|
| Date | Sept 26, 2024 (block **20,836,584**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Bedrock `Vault` impl `0x702696b2aA47fD1D4feAAF03CE273009Dc47D901` (v0.8.17) |
| Proxy | `0x047D41F2544B7F63A8e991aF2068a363d210d6Da` |
| Minted token | uniBTC `0x004E9C3EF86bc1ca1f0bB5C7662861Ee93350568` |
| Drained via | uniBTC/WBTC pool, WBTC/WETH pool `0x4585FE77…20c0` |
| Attacker | EOA `0x2bFB3730…9F96` / contract `0x0C8da4f8…0faB` |
| Attack tx | `0x725f0d65340c859e0f64e72ca8260220c526c3e0ccde530004160809f6177940` |
| Loss | **649.60 WETH (~$1.55M); ~$1.7M total** |
| Bug class | ETH minted as BTC 1:1 |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bedrock_DeFi_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bedrock_DeFi_exp" (rewrite)

Flash 30.8 ETH → `mint()` gives 30.8 uniBTC (1:1, decimals only) → swap to WBTC → WETH → 649.6 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-Bedrock_DeFi_exp` forks Ethereum at block **20,836,583**:

- PoC: 30.8 ETH → 30.8 uniBTC → 27.84 WBTC → 680.40 WETH; **+649.60 WETH** (tx `0x725f0d65…7940`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/arithmetic/decimal-mismatch`.
