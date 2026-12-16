# 2025-03 — H2O Token (BSC): when the **sender is the AMM pair**, `_transfer` runs `_calulate()` which mints side-tokens `_h2`/`_o2` and pays bonus H2O **out of the contract's own 100,000,000 reserve** — `pair.skim(to)` calls `transfer` with `msg.sender == pair`, so loop 50× `transfer(pair, balance)` + `skim(attacker)`: 22,470.89 USD

**Incident summary:** **`H2O`** (`Token`, `0xe9c4D4f095C7943a9ef5EC01AfD1385D011855A1`, BSC, Solidity v0.8.29, optimizer 200) is an 18-decimal ERC20 with `_totalSupply = 200,000,000` split 50/50 between owner and the contract itself (Token.sol:414-415) — **the contract holds 100,000,000 H2O**. It hard-codes its H2O/BSC-USD PancakeSwap V2 pair (`0x42717781D93197247907F82482AE1d35D7BC101B`) and side tokens `_h2`/`_o2` (407-408). On every transfer **where the sender is the pair**, it runs `_calulate()` (509-562) that (a) mints side tokens to the recipient and (b), once the recipient has enough of both, **transfers bonus H2O out of the contract's own reserve to that recipient** (547/558). But `pair.skim(to)` calls `H2O.transfer(to, excess)` with **`msg.sender == pair`** (PancakePair.sol:483-488), so the attacker triggers `_calulate()` at will, on themselves, for free.

Attack (BSC, block **47,454,899**, **March 2025**, tx `0x994abe7906a4a955c103071221e5eaa734a30dccdcdaac63496ece2b698a0fc3`; attacker EOA `0x8842dd26fd301c74afc4df12e9cdabd9db107d1e`, contract `0x03ca8b574dd4250576f7bccc5707e6214e8c6e0d`; PancakeSwap V3 flash `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb`):
1. flash-borrows 100,000 BSC-USD and buys ~**66.4M H2O** from the V2 pair;
2. repeats **50 times**: `H2O.transfer(pair, balance)` then `pair.skim(attacker)` — each skim re-sends the H2O back **and fires `_calulate(attacker, amount)`**, minting rewards and dispensing bonus H2O from the contract reserve; balance climbs **66.4M → 149.7M** (+125%);
3. swaps the inflated 149.7M H2O back to BSC-USD, repays the flash loan, keeps **+22,470.89 BSC-USD**;
4. the reward branch only pays when `_h2` outpaces `_o2`, gated by `getRandomOnchain() % 2` (528) = `keccak256(block.timestamp, msg.sender, blockhash(block-1))` — fully predictable; the live attacker's tx 2 & 3 reverted on the wrong flip before tx 4 succeeded.

**Loss: 22,470.89 USD.** Bug class: **fee-on-transfer reward logic triggered on AMM `skim()` → unbounded self-minting / reserve drain (plus weak on-chain randomness)**.

| Field | Value |
|---|---|
| Date | March 2025 (block **47,454,899**) |
| Chain / block | BSC |
| Vulnerable contract | `H2O` `0xe9c4D4f095C7943a9ef5EC01AfD1385D011855A1` (v0.8.29) |
| Victim pool | H2O/BSC-USD pair `0x42717781D93197247907F82482AE1d35D7BC101B` |
| Flash source | PancakeSwap V3 `0x4f31Fa980a675570939B737Ebdde0471a4Be40Eb` |
| Attacker | EOA `0x8842dd26…7d1e` / contract `0x03ca8b57…6e0d` |
| Attack tx | `0x994abe7906a4a955c103071221e5eaa734a30dccdcdaac63496ece2b698a0fc3` |
| Loss | **+22,470.89 BSC-USD** |
| Bug class | `skim()`-triggered self-minting |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-H2O_exp/H2O_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "H2O_exp" (rewrite)

Buy 66.4M H2O → 50× (`transfer(pair, balance)` + `skim`) fires `_calulate` → 149.7M H2O → sell, repay.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-H2O_exp` forks BSC at block **47,454,899**:

- PoC: 66.4M → 149.7M H2O; final 22,770.89 → **+22,470.89** (tx `0x994abe79…0fc3`).
- Registry notes: classes `vuln/logic/state-update · vuln/oracle/price-manipulation`.
