# 2025-07 — WhereIsMyDragonTreasure (ETH): the treasure pays a **fixed per-card reward computed at funding time**, while a "legendary" card is mintable by burning cheap ingredients through an unrelated open recipe-combiner — craft the card, redeem for the fixed ETH: 12.776 ETH (~$47,461)

**Incident summary:** **WhereIsMyDragon** (`0x87AD9009C4Fd0AAa7bFE74f7E00845B3f09aD0CE`, EthItem-based ERC-1155 card game, v0.7.4 optimizer 200) lets the owner register **recipes** — triples of `(cardId, amount)` ingredient slots mapping to an output card id `cik[mat]`. After the owner renounces control (`_san = address(0)`), it enters **open-combine mode**: anyone can batch-transfer three ingredient cards to the contract and the combiner mints the output card — **so the "legendary" card is reproducible by anyone who can assemble the right ingredients**. **WhereIsMyDragonTreasure** (`0x32c87193C2cC9961F2283FcA3ca11A483d8E426B`) is an `IERC1155Receiver` side contract: during its funding phase (`block.number < _startBlock`) any ETH via `receive()` fixes the reward: `_singleReward = address(this).balance / _legendaryCardAmount` — a **fixed per-card ETH reward computed once at funding time**. The treasure accepts the legendary card and pays `_singleReward` — with no check that the card cost anywhere near that amount (logic/price-calculation, wrong condition).

Attack (Ethereum mainnet, block **23,000,243**, **2025-07**, tx `0x2154dd30d2bdd53b233d862ecd665c3a69c7a849cb498b724f622d9cb42771fc`; attacker EOA `0x8b88A3b92433638324E5f429bEe52b1fd84E7c5a`, contract `0xd73c37d235b6032b21ADAF7F6dE73BDbc31667B2`):
1. holds a stock of ingredient cards (some pre-acquired, some via the open recipe path);
2. runs the `_sendRecipe` combiner **23 times across three recipes** in a single tx to mint the legendary card cheaply;
3. sends the legendary card to the treasure and claims the fixed reward: **≈12.776 ETH / $47,461.35** (the full `singleReward`).

**Loss: $47,461.35 (≈12.776 ETH).** Bug class: **the treasure paid a fixed per-card ETH reward computed once at funding time, while the legendary card was obtainable by burning cheap ingredients through an unrelated recipe contract**.

| Field | Value |
|---|---|
| Date | 2025-07 (block **23,000,243**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WhereIsMyDragonTreasure` `0x32c87193C2cC9961F2283FcA3ca11A483d8E426B` (v0.7.4) |
| Recipe contract | `WhereIsMyDragon` `0x87AD9009C4Fd0AAa7bFE74f7E00845B3f09aD0CE` |
| Attacker | EOA `0x8b88A3b9…7c5a` / contract `0xd73c37d2…67B2` |
| Attack tx | `0x2154dd30d2bdd53b233d862ecd665c3a69c7a849cb498b724f622d9cb42771fc` |
| Loss | **≈$47,461.35 (12.776 ETH)** |
| Bug class | Fixed reward vs cheap recipe mint |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-WhereIsMyDragonTreasure_exp/WhereIsMyDragonTreasure_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "WhereIsMyDragonTreasure_exp" (rewrite)

Combine cheap ingredients 23× → legendary card → send to treasure → claim fixed 12.776 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-WhereIsMyDragonTreasure_exp` forks Ethereum at block **23,000,243**:

- PoC: **12.776 ETH ($47,461.35)** (tx `0x2154dd30…71fc`).
- Registry notes: classes `vuln/logic/price-calculation · vuln/logic/wrong-condition · vuln/oracle/price-manipulation`.
