# 2021-09 — DAO Maker claim portals: an unauthenticated `init()` on an unverified vesting implementation hands ownership to anyone

**Incident summary:** DAO Maker runs vesting "claim portals" for token sales it hosted: each portal is a small proxy (`0x2FD602Ed1F8cb6DEaBA9BEDd560ffE772eb85940` for the DERC portal) that `delegatecall`s into a shared implementation (`0xF17CA0E0F24A5FA27944275Fa0ceDec24Fbf8eE2`). The implementation — **not verified on Etherscan** at the time — exposes an initializer, `init(...)`, selector **`0x84304ad7`**, that sets **`owner = msg.sender`** and has **no access control and no one-time guard**. It also exposes an `onlyOwner` function, `emergencyExit(...)` (selector `0xa441d067`), which sweeps the contract's token balance to an address the owner chooses. On **3 September 2021** an attacker called `init(...)` on four claim portals (with `start ≈ 1,640,984,401`, a single release period `5,702,400` s, 10,000 bps = 100% release, and the portal's token), becoming their owner, then called `emergencyExit(attacker)` and took the vested tokens held in escrow. Because the calls were made from an EOA with no exploit contract and a wallet's built-in swap, observers — including Mudit Gupta — suspected insider knowledge of the unverified code. Loss: **~$4M** across four tokens — **DERC** (DeRace, 5,760,000 DERC in the registry tx), **CAPS** (Capsule Coin, ~13.5M), **CPD** (Coinspaid, 2 × 2.5M) and **SHO** (Showcase, ~20.6M). DAO Maker said only the vested public-sale tokens of DeRace, Showcase, Ternoa and Coinspaid were affected, that the tokens themselves and the projects' contracts were secure, and that it was ceasing contract operations involving custody of client assets.

| Field | Value |
|---|---|
| Date | 3 September 2021 (drain tx in block 13,155,350; fork block 13,155,320) |
| Chain / block | Ethereum mainnet; registry PoC forks at **13,155,320** |
| Vulnerable contract | DAO Maker vesting proxy `0x2FD602Ed1F8cb6DEaBA9BEDd560ffE772eb85940` → implementation `0xF17CA0E0F24A5FA27944275Fa0ceDec24Fbf8eE2` (`init` sig `0x84304ad7`, `emergencyExit` sig `0xa441d067`) |
| Drained token | DERC (DeRace) `0x9fa69536d1cda4A04cFB50688294de75B505a9aE` (Solidity v0.8.4, optimizer 1000 runs); also CAPS, CPD, SHO portals |
| Attacker EOA | `0x2708cace7b42302af26f1ab896111d87faeff92f` |
| Attack tx | `0x96bf6bd14a81cf19939c0b966389daed778c3a9528a6c5dd7a4d980dec966388` (drain); first `init` tx `0xd5e2edd6089dcf5dca78c0ccbdf659acedab173a8ab3cb65720e35b640c0af7c` |
| Loss | ~$4M across 4 portals: 5,760,000 DERC (this tx), ~13.5M CAPS, 2×2.5M CPD, ~20.6M SHO; SlowMist: attacker profited nearly $4M |
| Bug class | Unprotected / re-callable initializer (missing `initializer` guard + missing access control) → ownership takeover → owner-gated `emergencyExit` drain |

## Sources (analysis articles)

1. **Coinspect** — *DAO maker* (Learn EVM Attacks case study), 2021 — <https://www.coinspect.com/learn-evm-attacks/cases/dao-maker/>
2. **DAO Maker team** — *What Happened Today* statement thread, 4 September 2021 — <https://x.com/daomaker/status/1433994186446020609>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording is our own). SlowMist's summary of the same incident is also paraphrased (quoted in the initial summary above).

---

## 1. Coinspect — "DAO maker" (rewrite)

**Total losses:** $4.0M+. **Date:** September 3, 2021. **Network:** Ethereum. **Category:** access control.

**Step by step:** (1) call `init` to set yourself as owner; (2) call `emergencyExit` to withdraw the tokens.

### Detailed description

On Sept 03, 2021 an attacker stole over **$4MM** in various tokens from DAOMaker. The attacker called `init`, which is not access-controlled, and then called `emergencyExit`, withdrawing the tokens held.

The vulnerability is hard to detect because the contracts were **not verified**, so source code is not readily available. Nevertheless, the first attack transaction (`0xd5e2edd6089dcf5dca78c0ccbdf659acedab173a8ab3cb65720e35b640c0af7c`) calls an `init` method with sighash **`84304ad7`**. The exploited contract is a universal-proxy-like contract that delegates calls to an implementation holding the actual upgrade logic. That implementation contract did not prevent an arbitrary address from calling its `init` method.

The `init` method sets `owner = caller`. In the decompilation of `0xf17ca0e0f24a5fa27944275fa0cedec24fbf8ee2` you can find the `unknown84304ad7` method; at its bottom you see `log OwnershipTransferred(address previousOwner=owner, address newOwner=caller)` and `owner = caller`. We can be sure this transaction triggered because there is an event in the event list: the first one sets it from zero to an OK address, then after a while from the OK address to the attacker's.

This allowed the attacker to call **`emergencyExit` (sighash `a441d067`)**, which is `onlyOwner` protected.

In his Twitter thread, **Mudit Gupta** suggests the attacker was using a browser wallet, as the calls were made separately without a contract and the browser wallet's built-in swap was used. Also, the attacked contract was not verified. The fact that the attacker used only an EOA to attack a non-verified contract suggests they may have had insider knowledge of the vulnerability.

**Possible mitigations:** `initialize` functions should always be protected so they can only be called once. (Related cases: Punk Protocol re-initialize; Wormhole bridge uninitialised implementation; Arbitrum Inbox reinitialization after storage slot wipe.)

*Coinspect's reproduction (PoC sketch):* fork at block 13,155,349; call `daomaker.init(1_640_984_401, [5_702_400], [10_000], DERC)`; assert `owner() == attacker`; call `daomaker.emergencyExit(attacker)`; DERC balance increases.

---

## 2. DAO Maker team — statement thread (rewrite)

"What Happened Today: 1st and foremost, only the vested public sale tokens of (1) DeRace, (2) Showcase, (3) Ternoa, (4) Coinspaid were affected. Other tokens were unaffected. Our claim portal is audited by THREE companies. Not one, but three different auditing companies. Yet — today, the contracts that had a claim portal with a 0% burn experienced an exploit. The tokens vested for SHO participants were stolen. The tokens and smart contracts of all affected projects are secure. The exploit took place in **4 of our claim portals**."

**Next steps:** in the short term, as part of triaging the situation, DAO Maker is "ceasing all smart contract operations that involve the custody of customer and client assets," going forward to operate similar to Polkastarter and most other launchpads. A side result of its ongoing buying to replenish the pending SHO releases of affected tokens is that those token prices have mostly recovered to the pre-hack level. Finally: the affected projects remain fundamentally strong; there was no exploit in their tokens or contracts; and the tokens released were not minted but public-sale tokens that would have entered the market at a later date regardless.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-09-DaoMaker_exp` replays the exploit on a mainnet fork at block **13,155,320** (tx at 13,155,350):

- `init(1_640_984_401, [5_702_400], [10_000], DERC)` is called on the proxy `0x2FD602Ed…5940`, making the caller owner (the implementation is `0xF17CA0E0…8eE2`, selector `0x84304ad7`, `owner = caller`); then `emergencyExit(attacker)` sweeps the vesting escrow.
- Result: **5,760,000 DERC** taken from this single clone; the campaign across four clones netted ≈ **$4M** (13.5M CAPS, 2×2.5M CPD, 5.76M DERC, ~20.6M SHO).
- Registry notes: DERC token Solidity v0.8.4+commit.c7e474f2, optimizer on, 1000 runs; attacker EOA `0x2708cace7b42302af26f1ab896111d87faeff92f`; the implementation was unverified on Etherscan at the time.
