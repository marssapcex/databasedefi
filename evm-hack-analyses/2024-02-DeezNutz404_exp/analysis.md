# 2024-02 — DeezNutz (DN404 + reflections): the rewritten `_transfer` caches `from`'s and `to`'s `rOwned` into two **separate locals**, mutates them, then writes **both** back — on a **self-transfer** both alias one slot, so the `to` write clobbers the `from` subtraction and the account is left with `rOwned + rTransferAmount`: 5 self-transfers compound 57.5M → 344.5M DN, dump for 47.14 WETH

**Incident summary:** **`DeezNutz` ($DN)** (`0xb57E874082417b66877429481473CF9FCd8e0b8a`, Solidity v0.8.20, opt 100) is a fork of Vectorized's **DN404** (hybrid ERC-20/ERC-721) with a SafeMoon-style **reflection** layer: balances are stored as reflected units `rOwned` (contracts_DN404Reflect.sol:117) converted on read via `rTotal / tTotal` (`tokenFromReflection`, 384-393). The rewritten `_transfer` (533-684) caches sender's and recipient's `rOwned` into two **separate local copies** (548-549), mutates them as if they were distinct accounts, then writes **both** copies back to storage (609-610). When `from == to`, both copies alias the same slot: `rOwnedFrom` subtracts `rAmount` and `rOwnedTo` adds `rTransferAmount`, but the `toAddressData.rOwned` write **clobbers** the `from` write — the subtraction is discarded and the account keeps `rOwned + rTransferAmount`. **A self-transfer mints the amount out of thin air.**

Attack (Ethereum mainnet, fork block **19,277,802**, ~**Feb 24, 2024**, tx `0xbeefd8faba2aa82704afe821fd41b670319203dd9090f7af8affdf6bcfec2d61`; attacker EOA `0xd215fFAF0F85FB6f93f11E49Bd6175ad58af0DfD`, contract `0xd129D8C12f0E7Aa51157D9E6cC3f7eCe2dc84ECd`; Balancer Vault 2,000 WETH zero-fee flash; DN/WETH pair `0x1fB4904b26DE8C043959201A63b4b23C414251E2`):
1. buys **57,541,488 DN** from the pool;
2. `DeezNutz.transfer(self, fullBalance)` **5 times** — each roughly doubles the reported balance: 57.5M → **344.5M DN** (~6×) for free;
3. sells the inflated DN back (sending a small slice straight to the pair first "to pass the k-value test"), pulling **2,048.14 WETH**;
4. repays 2,000 WETH → **+47.14 WETH (~$170K)** of LPs' liquidity.

**Loss: ~$170K (47.14 WETH).** Bug class: **self-transfer accounting bug — aliased `from`/`to` storage write inflates balance**.

| Field | Value |
|---|---|
| Date | ~Feb 24, 2024 (fork **19,277,802**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `DeezNutz` `0xb57E874082417b66877429481473CF9FCd8e0b8a` (v0.8.20, opt 100) |
| Victim pool | DN/WETH pair `0x1fB4904b26DE8C043959201A63b4b23C414251E2` |
| Flash source | Balancer Vault (2,000 WETH, 0 fee) |
| Attacker | EOA `0xd215fFAF…0DfD` / contract `0xd129D8C1…4ECd` |
| Attack tx | `0xbeefd8faba2aa82704afe821fd41b670319203dd9090f7af8affdf6bcfec2d61` |
| Loss | **+47.14 WETH (~$170K)** |
| Bug class | Self-transfer aliased `rOwned` mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DeezNutz404_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DeezNutz404_exp" (rewrite)

5× self-transfer doubles balance 57.5M → 344.5M DN → sell for 2,048.14 WETH → **+47.14 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-DeezNutz404_exp` forks Ethereum at block **19,277,802**:

- PoC: 2,048.14 WETH out, repay 2,000 → net **+47.14** (tx `0xbeefd8fa…2d61`).
- Registry notes: classes `vuln/logic/state-update · vuln/arithmetic/precision-loss`.
