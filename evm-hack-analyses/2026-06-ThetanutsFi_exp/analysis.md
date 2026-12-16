# 2026-06 — ThetanutsFi: Thetanuts Finance Exploit — Integer-Division Truncation in mint() After the Vault Is Drained to ~0 totalSupply

**Incident summary:** 1. The vault is a basket-share token: holding one share entitles you to a pro-rata slice of five underlying option tokens. mint(amount) is supposed to pull a deposit of basket tokens proportional to the shares requested: depositRequired = vaultBasketBalance * amount / totalSupply (root-cause formula from the PoC header, test/ThetanutsFi_exp.sol:18-21). 2. claim(amount) is the inverse: it burns the caller's shares and hands them the pro-rata basket. There is no first-deposit lock and no minimum on totalSupply, so the share supply can be driven all the way down to a handful of wei. 3. The attacker flash-loans every share except 3 wei (totalSupply − 3 = 153,054,600,569) from the Aave-style pool that custodies them (output.txt:43), then claim()s them (output.txt:56). The burn drains the entire basket of five option tokens to the attacker and leaves totalSupply == 3 (output.txt:90,125). 4. With totalSupply == 3 and the residual basket backing reduced to ~1 wei per leg, the division vaultBasketBalance * amount / totalSupply floors to 0 for any amount < totalSupply. So every mint(amt) with

**Loss: ~$2.1M real-world (≈$2M rescued by a whitehat per the post-mortem). The reproduced PoC realises 105,471.499078 USDC (105471499078 wei, output.txt:1425) from the two USDC-redeemable basket legs alone, plus three further i.** Bug class: **vuln/arithmetic/rounding · vuln/arithmetic/precision-loss**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,323,329 (PoC forks 25,323,328) / June 15, 2026 |
| Chain / block | Ethereum mainnet / 25,323,329 (PoC forks 25,323,328) / June 15, 2026 |
| Vulnerable contract | TN-IDX-USDC-PUT legacy index vault — 0xC2C3AE0a7b405058558C9b4a63b373486CB86Ac7 |
| Victim / pool | the same vault's option-token basket: OPT0 0x3BA337F3167eA35910E6979D5BC3b0AeE60E7d59, OPT1 0xE1c93dE547cc85CBD568295f6CC322B1dbBCf8Ae, OPT2 0x248038fDb6F00f4B636812CA6A7F06b81a195AB8, OPT3 0xE5e8caA04C4b9E1C9bd944A2a78a48b05c3ef3AF, OPT4 0xAD57221ae9897DA08656aaaBd5B1D4673d4eDE71 |
| Attacker | 0x30498e4466789E534c72e03B52A16c978655b41e |
| Attacker contract | 0xa589c5342068B0C1fEFd44d3c95354427502AC91 |
| Attack tx | 0xbba9f138fe39503bfd1aa62932dbd6ab35d37d23d48e4b7bf2988a9d5dc39fec |
| Loss | ~$2.1M real-world (≈$2M rescued by a whitehat per the post-mortem). The reproduced PoC realises 105,471.499078 USDC (105471499078 wei, output.txt:1425) from the two USDC-redeemable basket legs alone, plus three further illiquid option-token legs swept to the test (output.txt:1437-1454). USDC drained: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 |
| Bug class | vuln/arithmetic/rounding · vuln/arithmetic/precision-loss |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-ThetanutsFi_exp/ThetanutsFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-ThetanutsFi_exp" (rewrite)

1. The vault is a basket-share token: holding one share entitles you to a pro-rata slice of five underlying option tokens. mint(amount) is supposed to pull a deposit of basket tokens proportional to the shares requested: depositRequired = vaultBasketBalance * amount / totalSupply (root-cause formula from the PoC header, test/ThetanutsFi_exp.sol:18-21). 2. claim(amount) is the inverse: it burns the caller's shares and hands them the pro-rata basket. There is no first-deposit lock and no minimum on totalSupply, so the share supply can be driven all the way down to a handful of wei. 3. The attacker flash-loans every share except 3 wei (totalSupply − 3 = 153,054,600,569) from the Aave-style pool that custodies them (output.txt:43), then claim()s them (output.txt:56). The burn drains the entire basket of five option tokens to the attacker and leaves totalSupply == 3 (output.txt:90,125). 4. With totalSupply == 3 and the residual basket backing reduced to ~1 wei per leg, the division vaultBasketBalance * amount / totalSupply floors to 0 for any amount < totalSupply. So every mint(amt) with

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-ThetanutsFi_exp`: loss ~$2.1M real-world (≈$2M rescued by a whitehat per the post-mortem). The reproduced PoC realises 105,471.499078 USDC (105471499078 wei, output.txt:1425) from the two USDC-redeemable basket legs alone, plus three further illiquid option-token legs swept to the test (output.txt:1437-1454). USDC drained: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48; date Ethereum mainnet / 25,323,329 (PoC forks 25,323,328) / June 15, 2026.
- Registry classes: `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
