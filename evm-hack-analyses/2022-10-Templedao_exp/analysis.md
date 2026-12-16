# 2022-10 — TempleDAO StaxLPStaking: `migrateStake()` has no access control and trusts the caller-supplied `oldStaking` contract, so 321,154 xFraxTempleLP are "migrated" straight to the attacker — ~$2.3M

**Incident summary:** On **11 October 2022** (block **15,725,066**, tx `0x8c3f442fc6d640a6ff3ea0b12be64f1d4609ea94edd2966f42c01cd9bdcf04b5`), TempleDAO's **STAX** liquidity-staking product lost **321,154.865 xFraxTempleLP** tokens (**~$2.3M**, ~1,831 ETH) from **`StaxLPStaking`** `0xd2869042E12a3506100af1D192b5b04D65137941` (Solidity `^0.8.4`). The contract exposed **`migrateStake()`** — meant to be callable only by a designated migrator during a planned upgrade — with **no access-control modifier** and **no validation of the `oldStaking` address passed to it**. Per BlockSec: "insufficient access control to the `migrateStake` function"; STAX: "a missing `onlyMigrator` check"; Rekt: "The `StaxLPStaking` contract's `migrateStake()` function did not contain any checks that the `oldStaking` parameter was valid. This meant that anyone could create a contract with the same `oldStaking` parameter, specifying an arbitrary deposit amount and address to which the funds could be sent."

Attack: the attacker (EOA `0x9c9fB3100a2a521985f0c47de3b4598dafD25b01`, contract `0x2df9C154fE24d081Cfe568645fB4075D725431e0`) **deployed a fake `oldStaking` contract** they controlled, called `migrateStake(fakeOldStaking, …, attacker, amount)` — and the vault released the corresponding staked position **to the caller** (repeated across multiple staker accounts) — then **swapped the ~320k xFraxTempleLP for TEMPLE and FRAX**: "321,154 xLP tokens were taken from the xLP Staking contract at 13:08 UTC. These tokens were swapped for precisely **1,418,303 $TEMPLE and 1,262,438 $FRAX**. 1,418,303 $TEMPLE were sold for FRAX." The proceeds were forwarded to `0x2b63d4a3…d5a0` and remained there; the exploiter was funded via Binance (PeckShield put the loss at **1,831 ETH ≈ $2.34M**; SolidityScan $2.4M). STAX disabled its front end, said the attacker could do no further harm and promised remediation; TempleDAO said its core vaults shared no code with STAX. **Loss: ~$2.3M (321,154.865 xFraxTempleLP).** Bug class: **missing access control / broken trust assumption on an attacker-supplied address (`oldStaking`)**.

| Field | Value |
|---|---|
| Date | 11 October 2022 (block **15,725,066**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `StaxLPStaking` `0xd2869042E12a3506100af1D192b5b04D65137941` (Solidity `^0.8.4`) — `migrateStake()` without modifier, unvalidated `oldStaking` |
| Victim asset | xFraxTempleLP `0xBcB8b7FC9197fEDa75C101fA69d3211b5a30dCD9` held inside `StaxLPStaking` |
| Attacker | EOA `0x9c9fB3100a2a521985f0c47de3b4598dafD25b01`; contract `0x2df9C154fE24d081Cfe568645fB4075D725431e0` |
| Attack tx | `0x8c3f442fc6d640a6ff3ea0b12be64f1d4609ea94edd2966f42c01cd9bdcf04b5` |
| Loss | **~$2.3M** — 321,154.865 xFraxTempleLP → 1,418,303 TEMPLE + 1,262,438 FRAX (~1,831 ETH) |
| Bug class | Missing access control / broken trust assumption on an attacker-supplied address (`oldStaking`) |

## Sources (analysis articles)

1. **Rekt** — *TempleDAO — REKT* — <https://rekt.news/templedao-rekt>
2. **Cointelegraph** — *TempleDAO exploit results in $2M loss* — <https://cointelegraph.com/news/templedao-exploit-results-in-2m-loss>
3. **iTokenly** — *TempleDAO (STAX Liquidity Vault) hack — October 2022* — <https://itokenly.com/hacks/templedao>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Rekt — "TempleDAO — REKT" (rewrite)

TempleDAO's **STAX** was hacked for approximately **$2.3M** worth of LP tokens; the vulnerable contract had been live for four months. The alarm was raised by Spreek about an hour after the exploit, later confirmed by STAX (credit: FrankResearcher, BlockSec). **The `StaxLPStaking` contract's `migrateStake()` function did not contain any checks that the `oldStaking` parameter was valid.** This meant that **anyone could create a contract with the same `oldStaking` parameter, specifying an arbitrary deposit amount and address to which the funds could be sent.** The resulting **~320k Stax Frax/Temple LP tokens** were then swapped for ETH inside the attacker's contract. Attacker's address: `0x9c9fb3100a2a521985f0c47de3b4598dafd25b01`; attack tx `0x8c3f442f…`. The exploiter's address was funded via Binance shortly before the attack and the stolen funds were forwarded to `0x2b63d4a3b2db8acbb2671ea7b16993077f1db5a0`. STAX said "Remediations will be made for all affected users"; TempleDAO pointed out that its Temple Core Vaults are secure and share no code with STAX.

---

## 2. Cointelegraph — "TempleDAO exploit results in $2M loss" (rewrite)

TempleDAO, a yield-farming DeFi protocol, lost over **$2.34 million** to a hack on Oct. 11. BlockSec and PeckShield confirmed the exploit; BlockSec said the root cause was **"insufficient access control to the `migrateStake` function"**, while PeckShield said the exploiter was funded via Simpleswap and transferred **1,831 ETH ($2.34 million)** to a new address. STAX tweeted: "A total of **321,154 xLP tokens** were taken from the xLP Staking contract at 13:08 UTC. These tokens were swapped for precisely **1,418,303 $TEMPLE and 1,262,438 $FRAX**. 1,418,303 $TEMPLE were sold for FRAX." STAX attributed the hack to a **missing `onlyMigrator` check**. STAX said the dApp had been taken down and the exploiter could do no further harm; TempleDAO said it was working with Binance, since the exploiter's address was linked to a Binance account, and would initialize a white-hat bounty.

---

## 3. iTokenly — "TempleDAO (STAX Liquidity Vault) hack" (rewrite)

On 11 October 2022 an attacker emptied the **STAX Liquidity Vault**, a liquidity-staking product associated with TempleDAO, by calling a function on its staking contract that had been left open to the public. The `StaxLPStaking` contract exposed **`migrateStake()`**, intended to be callable only by a designated migrator during a planned upgrade; it carried **no access-control modifier** and **did not validate the `oldStaking` address** passed to it. Any caller could supply a contract they controlled as `oldStaking` together with an arbitrary amount, and the vault would release the corresponding staked position to the caller; the call was repeated across multiple staker accounts. The loss is put at **1,831 ETH (~$2.3 million)** — 321,154 xLP tokens swapped for roughly 1.3M FRAX and 1.4M TEMPLE. STAX disabled its front end; no funds were returned.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-Templedao_exp` forks Ethereum at block **15,725,066**:

- The PoC deploys a fake `oldStaking` contract, calls **`StaxLPStaking.migrateStake()`** `0xd286…7941` with attacker-controlled `oldStaking` and staker accounts, and receives the **321,154.865 xFraxTempleLP** held by the contract; swaps them for TEMPLE + FRAX (**1,418,303 TEMPLE + 1,262,438 FRAX**, ~1,831 ETH / ~$2.3M) (tx `0x8c3f442f…04b5`).
- Registry notes: Solidity `^0.8.4`; bug class "missing access control / broken trust assumption on an attacker-supplied address (`oldStaking`)".
