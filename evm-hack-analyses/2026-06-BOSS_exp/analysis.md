# 2026-06 — BOSS: BOSS Exploit — Helper Mint/Burn Drains the Pair's BOSS Reserve, then a Degenerate-Reserve Swap Loop Empties the USDT Side

**Incident summary:** 1. The attacker borrows 1,250,000 USDT from a Moolah flash loan (output.txt:67) and enters its own onMoolahFlashLoan callback. 2. It calls the privileged BOSS helper's userMint(100,000 USDT) (output.txt:77). The helper mints fresh BOSS, adds BOSS+USDT liquidity to the pair (pushing its reserves to ~110,215 USDT / ~6,623,926 BOSS, output.txt:129), and — critically — its accounting _burns a chunk of BOSS straight out of the pair and sync()s the smaller balance (output.txt:152-159). 3. It then swaps the remaining ~1,150,000 flash-USDT into BOSS with the helper as recipient (output.txt:173). 4. It calls BOSS helper's userBurn(...) (output.txt:213). The helper swaps the attacker's BOSS back out for USDT, then _burns the pair's BOSS down to a literal 10 wei and sync()s — leaving the pair holding ~700,898 USDT against 10 wei of BOSS (output.txt:278). The constant product k has collapsed; BOSS is now priced near-infinitely. 5. It then runs a 155-iteration loop (test/BOSS_exp.sol:129-139): each pass transfers bossReserve / 10 BOSS into the pair and calls the pair's low-level swap() directly,

**Loss: ~10,207.54 USDT (PoC nets 10,210.15 USDT to the attacker EOA) drained from the BOSS/USDT PancakeSwap pair.** Bug class: **vuln/access-control/missing-auth · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / fork block 102,671,877 / June 2026 |
| Chain / block | BSC (chainId 56) / fork block 102,671,877 / June 2026 |
| Vulnerable contract | BOSS token 0x876D4539b7F13ddDea969190c9a231A4B91735Cf + its privileged BOSS helper 0x978118ece639bA4a9Ac3fb8B1d3bF239F0CaDDc1 |
| Victim / pool | BOSS/USDT PancakeV2 pair — 0xe4021651f01a00B89410C64de39996da3974D779 |
| Attacker | 0x618639Fe719987153E0Ec3Fe494Aa9a62ca02C91 |
| Attacker contract | 0x6a37e235f1a9823406C14d377870046419f9803D (historical; the PoC redeploys equivalent logic as BossExploit) |
| Attack tx | 0x96d1a0175eb4a82585db62a374518391f6b575a07c25c0e2874ca82400b830c7 |
| Loss | ~10,207.54 USDT (PoC nets 10,210.15 USDT to the attacker EOA) drained from the BOSS/USDT PancakeSwap pair |
| Bug class | vuln/access-control/missing-auth · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-BOSS_exp/BOSS_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-BOSS_exp" (rewrite)

1. The attacker borrows 1,250,000 USDT from a Moolah flash loan (output.txt:67) and enters its own onMoolahFlashLoan callback. 2. It calls the privileged BOSS helper's userMint(100,000 USDT) (output.txt:77). The helper mints fresh BOSS, adds BOSS+USDT liquidity to the pair (pushing its reserves to ~110,215 USDT / ~6,623,926 BOSS, output.txt:129), and — critically — its accounting _burns a chunk of BOSS straight out of the pair and sync()s the smaller balance (output.txt:152-159). 3. It then swaps the remaining ~1,150,000 flash-USDT into BOSS with the helper as recipient (output.txt:173). 4. It calls BOSS helper's userBurn(...) (output.txt:213). The helper swaps the attacker's BOSS back out for USDT, then _burns the pair's BOSS down to a literal 10 wei and sync()s — leaving the pair holding ~700,898 USDT against 10 wei of BOSS (output.txt:278). The constant product k has collapsed; BOSS is now priced near-infinitely. 5. It then runs a 155-iteration loop (test/BOSS_exp.sol:129-139): each pass transfers bossReserve / 10 BOSS into the pair and calls the pair's low-level swap() directly,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-BOSS_exp`: loss ~10,207.54 USDT (PoC nets 10,210.15 USDT to the attacker EOA) drained from the BOSS/USDT PancakeSwap pair; date BSC (chainId 56) / fork block 102,671,877 / June 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/oracle/price-manipulation`.
