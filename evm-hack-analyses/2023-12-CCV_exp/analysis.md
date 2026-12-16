# 2023-12 — CCV treasury proxies: proxy A's permissionless function (`0x369baafe`) market-sells **its entire CCV balance**, proxy B's (`0xb7da6a49`) market-sells **its entire BUSD balance** into the same CCV/BUSD pair — force A to dump 9,057 CCV (price down), buy 61,876 CCV cheap, force B to dump 8,652 BUSD (price back up), sell: +3,207.63 BUSD

**Incident summary:** The CCV protocol parks working liquidity in two upgradeable proxies (v0.8.9): **Proxy A** (`0x37177ccC66ef919894CeF37596BBebd76E7A40B2`) holds **CCV** (`0x89c27D81941708dBC9AA4d905443392cb4A8EF73`, v0.8.17, opt 1, fee-on-transfer: 1% + 2% buy and sell fees, lines 160-202) and exposes a **permissionless** function (selector `0x369baafe`) that approves the PancakeRouter and market-sells the proxy's entire CCV balance into the CCV/BUSD pair (`0x4da070F3c4295389ddFF6d4398650001e412cB39`), routing BUSD proceeds to Proxy B; **Proxy B** (`0xE38d7ff85bB801D35382eeF15eB8263F2c75…`) holds **BUSD** and exposes a **permissionless** function (`0xb7da6a49`) that market-sells its entire BUSD balance into the same pair, routing CCV back to Proxy A. Neither has access control — anyone can force these dumps at market (with slippage + 3% fee) and **sandwich** them.

Attack (BSC, block **34,739,874** (fork at 34,739,873), **Dec 28, 2023**, tx `0x6ba4152db9da45f5751f2c083bf77d4b3385373d5660c51fe2e4382718afd9b4`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0xb2f22296661ccc5530ebdbabb8264b82e977504d`; DODO DPP no-fee flash of 100,000 BUSD `0x6098A563…B476`):
1. forces Proxy A to dump **9,057 CCV → 7,756 BUSD** (lands in Proxy B), pushing CCV price **down**;
2. buys CCV with the 100,000 BUSD — gets **61,876 CCV** cheap;
3. forces Proxy B to dump its now-8,652 BUSD → **2,525 CCV** (lands in Proxy A), price **back up**;
4. sells 58,219 CCV (post-fee) for **103,208 BUSD**, repays → **+3,207.63 BUSD**.

**Loss: ~3,207.63 BUSD.** Bug class: **missing access control on a value-moving function (permissionless forced liquidation) + AMM sandwich**.

| Field | Value |
|---|---|
| Date | Dec 28, 2023 (block **34,739,874**) |
| Chain / block | BSC |
| Vulnerable contracts | Treasury proxy A `0x37177ccC…40B2` (`0x369baafe`); proxy B `0xE38d7ff8…` (`0xb7da6a49`) |
| Token | `CCV` `0x89c27D81941708dBC9AA4d905443392cb4A8EF73` (v0.8.17) |
| Victim pool | CCV/BUSD pair `0x4da070F3c4295389ddFF6d4398650001e412cB39` |
| Attacker | EOA `0x835b45d3…c502` / contract `0xb2f22296…504d` |
| Attack tx | `0x6ba4152db9da45f5751f2c083bf77d4b3385373d5660c51fe2e4382718afd9b4` |
| Loss | **+3,207.63 BUSD** |
| Bug class | Permissionless forced dump + sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CCV_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CCV_exp" (rewrite)

Force A dump → buy cheap → force B dump → sell → **+3,207.63 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-CCV_exp` forks BSC at block **34,739,874**:

- PoC: 100,000 BUSD flash; 9,057 CCV → 7,756 BUSD; 8,652 BUSD → 2,525 CCV; 58,219 CCV → 103,208 BUSD; net **+3,207.63** (tx `0x6ba4152d…d9b4`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/sandwich-attack`.
