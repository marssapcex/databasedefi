# 2026-11 — TENDRIL: the 30% sell tax calls sellToken, which burns the pair before the seller's input arrives

**Incident summary:** TENDRIL taxes a non-privileged sell into its pair 30%. The tax is not only a fee. On every such transfer the token calls the pool controller's sellToken, and sellToken sells the controller's own TENDRIL into the pair and then burns about twice that amount out of the pair's TENDRIL reserve. There is no price guard. It trusts the spot reserves. The attacker flash-takes 30.64M USDT, buys TENDRIL through the unrestricted USDT-FLAP-TENDRIL route (the main pair blocks a direct buy), and skews the main pair with a 4.10M USDT buy that the token routes to the controller. The following taxed sell makes sellToken burn the pair down. The untaxed 70% of that same sell swaps against the burned reserve and takes the USDT. The pre-held TENDRIL (about 3.306e28 wei) is a real balance on the attacker's contract at the fork block, moved with transfer. It is not minted. The secondary pool that produced it is already empty at this block, so the test cannot re-buy it atomically. From the verified token, as recovered in the PoC header: The playground marks the sell that triggers this hook: 1. Remove the ext

**Loss: 308,959.367543173232679069 USDT left on the exploit after repaying a 30,641,402 USDT flash take. The pair's USDT reserve ends under 1 USDT. Headline figures were about $555K drained from the pair.** Bug class: **vuln/defi/fee-manipulation · vuln/oracle/spot-price · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork block 131,653,426 / 2026-11-04 |
| Chain / block | BNB Chain / fork block 131,653,426 / 2026-11-04 |
| Vulnerable contract | TENDRIL 0xb1afdfd850da168f2cc9f742e11cdda5273973d2 |
| Victim / pool | 0x5de082471f2a9f01a61e467a32837dee830d99e0 |
| Attacker | 0xb81e4aafa347b27112b7f6f5de6cf7cd516021ff |
| Attacker contract | 0xc8cb6a2aa825a576e1470479046056fe414ee0f8, held the pre-bought TENDRIL |
| Attack tx | 0xfdff4fba4327821c204af07944076ecaaee163a994398fdf4063d08712e40059 |
| Loss | 308,959.367543173232679069 USDT left on the exploit after repaying a 30,641,402 USDT flash take. The pair's USDT reserve ends under 1 USDT. Headline figures were about $555K drained from the pair |
| Bug class | vuln/defi/fee-manipulation · vuln/oracle/spot-price · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-TENDRIL_exp/TENDRIL_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-TENDRIL_exp" (rewrite)

TENDRIL taxes a non-privileged sell into its pair 30%. The tax is not only a fee. On every such transfer the token calls the pool controller's sellToken, and sellToken sells the controller's own TENDRIL into the pair and then burns about twice that amount out of the pair's TENDRIL reserve. There is no price guard. It trusts the spot reserves. The attacker flash-takes 30.64M USDT, buys TENDRIL through the unrestricted USDT-FLAP-TENDRIL route (the main pair blocks a direct buy), and skews the main pair with a 4.10M USDT buy that the token routes to the controller. The following taxed sell makes sellToken burn the pair down. The untaxed 70% of that same sell swaps against the burned reserve and takes the USDT. The pre-held TENDRIL (about 3.306e28 wei) is a real balance on the attacker's contract at the fork block, moved with transfer. It is not minted. The secondary pool that produced it is already empty at this block, so the test cannot re-buy it atomically. From the verified token, as recovered in the PoC header: The playground marks the sell that triggers this hook: 1. Remove the ext

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-TENDRIL_exp`: loss 308,959.367543173232679069 USDT left on the exploit after repaying a 30,641,402 USDT flash take. The pair's USDT reserve ends under 1 USDT. Headline figures were about $555K drained from the pair; date BNB Chain / fork block 131,653,426 / 2026-11-04.
- Registry classes: `vuln/defi/fee-manipulation · vuln/oracle/spot-price · vuln/logic/missing-check`.
