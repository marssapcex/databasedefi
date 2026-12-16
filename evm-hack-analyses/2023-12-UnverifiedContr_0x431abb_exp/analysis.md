# 2023-12 — FCN-TRUST staking: an unverified staking contract pays unbounded, unbacked FCN rewards (`0xd9574d4c`) for burning dust of four tokens — pre-inflate FCN/BUSDT by pushing the pool to ~512,963 BUSDT vs ~0.50 FCN, then claim **inside a Pancake flash swap** and repay with a trivial 10,000 BUSDT + 100 FCN: ~502,288 BUSDT

**Incident summary:** The unverified FCN-TRUST staking contract at `0x431Abb27dAB05f4E7cDeAA18390fE39364197500` lets users "stake" by burning tiny amounts of four project tokens (KLEN, TRUST, MDAO, FCN) and then **claim FCN rewards** through selector `0xd9574d4c`. The payout is computed from the contract's own parameters and the staker's referral/binding chain — **not from any backing of FCN**. Access to staking requires a `BUSDT_MetaWin` NFT (mintable for ~170 BUSDT via `buy()`) and a `bindParent()` referral link. Because the FCN/BUSDT pool is thin, the attacker **pre-inflated the pair to ~512,963 BUSDT against only ~0.50 FCN** — making FCN nominally extremely "expensive" — then claims inside a flash swap.

Attack (BSC, fork **33,972,111**, **2023-12-01**, stake tx `0xb650e9f4b9eb023ea65b55ca4d088323e3d5bda377880dedb149a7fd3fd5c15f`, claim tx `0xbeea4ff215b15870e22ed0e4d36ccd595974ffd55c3d75dad2230196cc379a52`; attacker EOA `0xa9edec4496bd013dac805fb221edefc53cbfaf05`, contract `0x791626eb05e60fac973646ac8d67b008b939fe88`; FCN token `0x0fEA057dB0e6b45fa1A0065Cd512150987F2AF08`, v0.8.17, opt 200; pair `0xACB496dd4A8b6B9D1B99D422b8700F6EF932Bc10`):
1. **flash-borrows essentially the entire BUSDT reserve** (`512,963.34` BUSDT) out of the FCN/BUSDT pair;
2. in the `pancakeCall` callback calls the claim (`0xd9574d4c`), receiving freshly transferred FCN (225.89 FCN + 25.10 FCN referrer cut for an essentially free stake);
3. **repays** with a trivial **10,000 BUSDT + 100 FCN** — the pair only needs FCN back, and FCN is worthless relative to the inflated reserve;
4. walks with ~**502,288 BUSDT** net (attacker ends with 503,468.35 BUSDT; ~**$500K**).

**Loss: ~$500K (512,963 BUSDT pool reserve).** Bug class: **unbounded/unbacked reward minting in an unaudited staking contract, monetised via a flash-loan against a pre-inflated AMM pool**.

| Field | Value |
|---|---|
| Date | 2023-12-01 (fork **33,972,111**) |
| Chain / block | BSC |
| Vulnerable contract | Unverified staking `0x431Abb27dAB05f4E7cDeAA18390fE39364197500` — `0xd9574d4c` |
| Reward token | FCN `0x0fEA057dB0e6b45fa1A0065Cd512150987F2AF08` (v0.8.17, opt 200) |
| Victim pool | FCN/BUSDT pair `0xACB496dd4A8b6B9D1B99D422b8700F6EF932Bc10` |
| Attacker | EOA `0xa9edec44…af05` / contract `0x791626eb…fe88` |
| Attack txs | stake `0xb650e9f4…c15f`; claim `0xbeea4ff2…9a52` |
| Loss | **~502,288 BUSDT (~$500K)** |
| Bug class | Unbacked FCN rewards + pre-inflated pool |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UnverifiedContr_0x431abb_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UnverifiedContr_0x431abb_exp" (rewrite)

Pre-inflate FCN/BUSDT (512,963 BUSDT vs 0.50 FCN) → flash out BUSDT → claim FCN → repay 10,000 BUSDT + 100 FCN → ~502,288 BUSDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-UnverifiedContr_0x431abb_exp` forks BSC at block **33,972,111**:

- PoC: 512,963.34 BUSDT flash; claim pays 225.89 FCN (+25.10 referrer); attacker ends 503,468.35 BUSDT, net **≈ +502,288** (txs `0xb650e9f4…c15f`, `0xbeea4ff2…9a52`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/oracle/spot-price`.
