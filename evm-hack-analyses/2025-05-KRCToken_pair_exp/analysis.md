# 2025-05 — KRC Token (BSC): transfers **into** the KRC/USDT pair make its `_transfer` override burn KRC **out of the pair's own balance and `sync()`** — an uncompensated deletion of one side of the pool — 17 transfer/`skim()` cycles ratchet the KRC reserve to 1e-13 while USDT stays at 355,362.93: 7,154.81 USDT

**Incident summary:** `KB` (symbol **KRC**, `0x1814a8443F37dDd7930A9d8BC4b48353FE589b58`, BSC, v0.8.24 optimizer 1 run) is a fee-on-transfer/reflection token with a swap-aware fee/burn engine keyed off a designated `swap` address (the KRC/USDT PancakeSwap-V2 pair `0xdBEAD75d3610209A093AF1D46d5296BBeFFd53f5`), a 10% `hhbTo` sink, and a `destroy = 0xdEaD` burn address. **Fatal flaw:** when tokens are transferred **into** the pair, `_transfer` **burns a slice of KRC out of the pair's own balance** (`super._transfer(swap, destroy, ...)`) and immediately calls `IUniswap(swap).sync()` (KB.sol:4701-4706) — an uncompensated deletion of one side of the pool's reserves; no USDT leaves. Each transfer-into-pool collapses `x·y=k` further in the attacker's favor (broken AMM invariant, slippage).

Attack (BSC, block **49,875,423**, **May 18, 2025**, tx `0x78f242dee5b8e15a43d23d76bce827f39eb3ac54b44edcd327c5d63de3848daf`; attacker EOA `0x9943f26831f9b468a7fe5ac531c352baab8af655`, contract `0xd995edcab2efe3283514ff111cedc9aaff0349c8`):
1. flash-borrows ~248,157 USDT from a DODO private pool and nests a 100,000 USDT PancakeV3 flash loan;
2. buys KRC with ~348,157 USDT across two swaps — pool USDT reserve → **355,362.93**, KRC reserve → ~19.45 KRC;
3. **17 cycles** of `transfer(KRC → pair)` then `skim()`: each inbound transfer burns ~10% of the KRC *from the pair's own balance* and `sync()`s — KRC reserve ratchets 19.45 → **100,000 wei (1e-13 KRC)**, USDT stays at 355,362.93;
4. swaps in just **2.68 KRC** and pulls out **355,361.93 USDT**;
5. repays PancakeV3 (100,050) and DODO (248,157) → attacker USDT 26.54 → 7,181.35; net **+7,154.81 USDT (~$7,155)**.

**Loss: ~$7,155 (7,154.81 USDT).** Bug class: **broken AMM invariant — fee-on-transfer token burns from the pool's own balance and `sync()`s**.

| Field | Value |
|---|---|
| Date | May 18, 2025 (block **49,875,423**) |
| Chain / block | BSC |
| Vulnerable contract | `KB` (KRC) `0x1814a8443F37dDd7930A9d8BC4b48353FE589b58` (v0.8.24) |
| Victim pool | KRC/USDT pair `0xdBEAD75d3610209A093AF1D46d5296BBeFFd53f5` |
| Attacker | EOA `0x9943f268…f655` / contract `0xd995edca…49c8` |
| Attack tx | `0x78f242dee5b8e15a43d23d76bce827f39eb3ac54b44edcd327c5d63de3848daf` |
| Loss | **+7,154.81 USDT** |
| Bug class | Pool-side burn + `sync()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-KRCToken_pair_exp/KRCToken_pair_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "KRCToken_pair_exp" (rewrite)

Flash 248k+100k USDT → buy KRC → 17× transfer-to-pair + `skim()` ratchet reserve to ~0 → pull 355,361.93 USDT → repay → +7,154.81 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-KRCToken_pair_exp` forks BSC at block **49,875,423**:

- PoC: attacker USDT 26.54 → 7,181.35; **+7,154.81 USDT** (tx `0x78f242de…8daf`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
