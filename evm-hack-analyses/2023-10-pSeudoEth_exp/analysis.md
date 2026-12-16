# 2023-10 — pSeudoEth (pEth): a reflection token that mints a fixed **+10 pEth bonus to the recipient on every transfer** — call `skim(pair)` on the pEth/WETH pair ten times so the pair pays itself the bonus; its balance grows 1.538 → 101.538 pEth while `reserve0` stays frozen at 0.0000433, then sell into the degenerate pool: 1.4375 WETH

**Incident summary:** **`pEth`** (`0x62aBdd605E710Cc80a52062a8cC7c5d659dDDbE7`, unverified) is a reflection token that on certain transfers **mints a fixed bonus directly into the recipient's balance** — including when the recipient is the AMM pair, whose `balanceOf` grows without any liquidity being added. Uniswap V2 `skim(to)` (UniswapV2Pair.sol:485-490) returns surplus (`balanceOf − reserve`) to `to`; calling **`skim(pair)`** makes the pair send its own surplus **to itself**, and because pEth's `transfer` pays the recipient (the pair) a fixed +10 pEth bonus on every transfer regardless of amount, each round leaves the pair holding more pEth while `reserve0` stays frozen.

Attack (Ethereum mainnet, block **18,305,132** (forked at −1), **4 October 2023**, tx `0x4ab68b21799828a57ea99c1288036889b39bf85785240576e697ebff524b3930`; attacker EOA `0xea75aec151f968b8de3789ca201a2a3a7faeefba`, contract `0xf88d1d6d9db9a39dbbfc4b101cecc495bb0636f8`; pEth/WETH pair `0x2033B54B6789a963A02BfCbd40A46816770f1161`, token0 = pEth, token1 = WETH; Balancer flash loan 51,970.86 WETH, zero fee):
1. the honest pool was tiny: `reserve0` **1.538 pEth**, `reserve1` **1.4598 WETH**;
2. repeats `skim(pair)` **ten times** — pair pEth balance **1.538 → 101.538 pEth** while `reserve0` stays **0.0000433 pEth**;
3. sells the ~101.5 pEth surplus against the frozen reserve → constant-product pays out essentially the entire WETH side;
4. repays 51,970.86 WETH → **+1.437545 WETH (~$2.3K)**, the pool's whole WETH side.

**Loss: ~$2.3K (1.44 WETH).** Bug class: **fee/reflection token whose per-transfer bonus is paid to the AMM pair, weaponized through Uniswap V2 `skim()` to inflate the pool balance against a frozen reserve**.

| Field | Value |
|---|---|
| Date | Oct 4, 2023 (block **18,305,132**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `pEth` `0x62aBdd605E710Cc80a52062a8cC7c5d659dDDbE7` (unverified) |
| Victim pool | pEth/WETH Uni V2 `0x2033B54B6789a963A02BfCbd40A46816770f1161` (v0.5.16) |
| Attacker | EOA `0xea75aec1…efba` / contract `0xf88d1d6d…36f8` |
| Flash-loan source | Balancer 51,970.86 WETH (0 fee) |
| Attack tx | `0x4ab68b21799828a57ea99c1288036889b39bf85785240576e697ebff524b3930` |
| Loss | **+1.437545 WETH (~$2.3K)** |
| Bug class | `skim(pair)` self-transfer reflection bonus |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *pSeudoEth_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "pSeudoEth_exp" (rewrite)

10× `skim(pair)` gives pair +10 pEth each → 101.538 pEth vs 0.0000433 reserve → sell → **+1.437545 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-pSeudoEth_exp` forks Ethereum at block **18,305,131**:

- PoC: reserves 1.5380 pEth / 1.4598 WETH → balance 101.538 pEth → net **+1.437545 WETH** (tx `0x4ab68b21…3930`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/spot-price`.
