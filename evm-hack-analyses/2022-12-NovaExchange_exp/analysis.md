# 2022-12 — Nova Exchange: `rewardHolders(uint256 amount)` is `onlyOwner` and simply credits `amount` to the owner and `_totalSupply` — `rewardHolders(1e28)` mints 10,000,000,000 NOVA to the deployer (rug-pull backdoor)

**Incident summary:** **Nova Exchange's token `Nova`** (`0xB5B27564D05Db32CF4F25813D35b6E6de9210941`, Solidity v0.8.9+commit.e5eed63a, optimizer off, 200 runs) ships a function literally named **`rewardHolders(uint256 amount)`** that is gated only by **`onlyOwner`** and does exactly two things: **credits `amount` straight to the owner's balance and adds `amount` to `_totalSupply`** — with no cap, no source of funds, and no relation to any actual reward distribution. It is an **unlimited mint backdoor**. The deployer/owner (`0xCBF184b8156e1271449CFb42A7D0556A8DCFEf72`) called **`rewardHolders(1e28)`** to mint **10,000,000,000 NOVA** to itself in one transaction, doubling its already-inflated holdings (the token's *initial* supply per the source is only 100,000,000 NOVA, yet by the fork block the supply had been pumped to ~10 billion via prior `rewardHolders` calls). The freshly minted NOVA is then meant to be dumped into the **NOVA/WBNB pool** (created in the constructor; WBNB `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c`) for real WBNB — a classic mint-and-dump rug. There is no flaw exploited by an outside party: the contract works as written, and as written it is a honeypot.

The token is an ERC20 with 9 decimals that bolts a transfer-restriction / anti-sell mechanism onto a standard token: the **constructor creates a PancakeSwap NOVA/WBNB pair, mints the entire initial supply (`_totalSupply = 10^8 * 10^9` = 100,000,000 NOVA) to the deployer, and sets `master = owner`**.

**Loss: the token's value was rugged via unlimited owner minting — PoC shows the owner doubling its own balance by +10,000,000,000 NOVA in a single call; realized profit is whatever the inflated NOVA dumps for in the WBNB/NOVA pool.** Bug class: **privileged backdoor — `onlyOwner` unlimited mint disguised as a "reward holders" feature (rug-pull infrastructure)**.

| Field | Value |
|---|---|
| Date | ~Dec 9, 2022 (fork block **23,749,678**) |
| Chain / block | BSC |
| Vulnerable contract | `Nova` `0xB5B27564D05Db32CF4F25813D35b6E6de9210941` (v0.8.9, optimizer off) — `rewardHolders()` |
| Victim / pool | NOVA/WBNB PancakeSwap pair (created in constructor) |
| Attacker = contract owner | EOA `0xCBF184b8156e1271449CFb42A7D0556A8DCFEf72` (`onlyOwner`) |
| Attack tx | `0xf743dba906255cf6f75f8243ef8192f2a211aacf03df99322584686b5c445c23` |
| Loss | **+10,000,000,000 NOVA minted to owner (rug)** |
| Bug class | Privileged backdoor — `onlyOwner` unlimited mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NovaExchange_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **Beosin Alert** — Nova Exchange mint alert (2022-12) — <https://twitter.com/BeosinAlert/status/1601168659585454081>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NovaExchange_exp" (rewrite)

`Nova` ships `rewardHolders(uint256 amount)`, `onlyOwner`, that credits `amount` to the owner's balance and `_totalSupply` — no cap, no funding source, no real distribution. The owner called `rewardHolders(1e28)` to mint **10,000,000,000 NOVA** (initial supply 100,000,000) to itself, doubling holdings. The minted NOVA is intended for dumping into the NOVA/WBNB pair for WBNB. Not an external exploit — a mint-and-dump rug built into the contract.

---

## 2. Beosin Alert — Nova Exchange mint alert (rewrite)

Beosin flagged the `rewardHolders` owner-mint as a rug-pull backdoor.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-NovaExchange_exp` forks BSC at block **23,749,678**:

- PoC: owner calls `rewardHolders(1e28)` → +10,000,000,000 NOVA to owner (tx `0xf743dba9…5c23`).
- Registry notes: Solidity v0.8.9 optimizer off; bug class "privileged backdoor — `onlyOwner` unlimited mint disguised as a 'reward holders' feature".
