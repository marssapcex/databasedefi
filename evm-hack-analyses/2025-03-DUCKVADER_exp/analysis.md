# 2025-03 — DUCKVADER (Base): `buyTokens(uint256 amount)` checks `require(msg.value >= amount * 1 ether)` — **`amount == 0` makes it a no-op** — and gifts `maxSupply` when `_balances[msg.sender] == 0`; storage shadowing means `_mint` credits the *inherited* `_balances` that `buyTokens` never reads: free mint 1e30 per fresh contract, dump into the pool: 0.9819 ETH

**Incident summary:** **`DUCKVADER`** (`0xaa8f35183478B8EcEd5619521Ac3Eb3886E98c56`, Base, Solidity v0.8.25, optimizer off) is a meme token (OZ ERC20 + Ownable) with a public mint endpoint `buyTokens(uint256 amount)` (Contract.sol:700-712) that is catastrophically broken three ways: (1) **the payment check is a no-op when `amount == 0`** — `require(msg.value >= amount * 1 ether)` becomes `require(msg.value >= 0)`; (2) **every first-time caller is gifted the entire max supply** — when the contract's own shadow mapping `_balances[msg.sender] == 0` it runs `_mint(msg.sender, (maxSupply * LIQUID_RATE) / MAX_PERCENTAGE)` with `LIQUID_RATE = MAX_PERCENTAGE = 100` → `maxSupply = 1e30` tokens for free; (3) **storage-variable shadowing** — `buyTokens` checks `DUCKVADER._balances` (re-declared at line 649) but `_mint` credits the *inherited* `ERC20._balances` (519-528) — different slots, so the gate never closes. The token charges a 99% sell fee to the dead address, so only 1% reaches the pool.

Attack (Base, block **27,445,835**, **2025-03-11**, tx `0x9bb1401233bb9172ede2c3bfb924d5d406961e6c63dee1b11d5f3f79f558cae4`; attacker EOA `0x2383a550e40a61b41a89da6b91d8a4a2452270d0`, contract `0x652f9ac437a870ce273a0be9d7e7ee03043a91ff`; DUCKVADER/WETH pair `0x5858CA3964458c29fD7EaC2c1bADa297b5d122Ab`; TenArmor credit):
1. spins up **10 throwaway `AttackContract2` clones**, each calling `buyTokens(0)` to receive a free `1e30` DUCKVADER forwarded to the main contract, then calls `buyTokens(0)` once more directly — 11 free mints, 1.1e31 DUCKVADER;
2. dumps it into the DUCKVADER/WETH pool — 99% fee to dead leaves `1.1e29` hitting the pool, still vastly more than the WETH side;
3. sweeps **0.9819 WETH** → ETH; PoC with 10 loops nets **+0.9819 ETH**; live attack ~5 ETH total (200 mint loops).

**Loss: ~5 ETH live (0.9819 ETH PoC).** Bug class: **unauthenticated free token mint (broken payment check + storage-variable shadowing)**.

| Field | Value |
|---|---|
| Date | 2025-03-11 (block **27,445,835**) |
| Chain / block | Base |
| Vulnerable contract | `DUCKVADER` `0xaa8f35183478B8EcEd5619521Ac3Eb3886E98c56` (v0.8.25) |
| Victim pool | DUCKVADER/WETH pair `0x5858CA3964458c29fD7EaC2c1bADa297b5d122Ab` |
| Attacker | EOA `0x2383a550…70d0` / contract `0x652f9ac4…91ff` |
| Attack tx | `0x9bb1401233bb9172ede2c3bfb924d5d406961e6c63dee1b11d5f3f79f558cae4` |
| Loss | **+0.9819 ETH PoC (~5 ETH live)** |
| Bug class | `buyTokens(0)` free mint |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-DUCKVADER_exp/DUCKVADER_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "DUCKVADER_exp" (rewrite)

`buyTokens(0)` ×11 fresh contracts → 1.1e31 tokens → dump, 99% fee → 0.9819 WETH out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-DUCKVADER_exp` forks Base at block **27,445,835**:

- PoC: 10 loops → 11 mints; **+0.9819 ETH** (tx `0x9bb14012…cae4`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
