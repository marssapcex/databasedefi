# 2024-05 — GPU (BSC): the base `_transfer` caches **both** `senderAmount` and `recipientAmount` before writing — with `sender == recipient`, write B (`recipientAmount + amount`, from the stale slot) **overwrites** write A (the debit), so a self-transfer of the full balance **doubles** it; 87 doublings and a dump at `type(uint112).max`: 32,598 BUSD

**Incident summary:** **`GPU`** (`0xf51CBf9F8E089Ca48e454EB79731037a405972ce`, BSC, Solidity v0.8.18, optimizer 200; 18 decimals, supply 1,000,000 GPU, base token BUSD-T `0x55d3…7955` — used as "BUSD" in this pair) is a fee-on-transfer token with buy/sell taxes and auto-liquify (`_transfer` GPU.sol:982-1039), but every plain transfer not to/from the AMM pair calls the inherited base **`ERC20._transfer(from, to, amount)`** (GPU.sol:481-494):
it caches `senderAmount = _balances[sender]` and `recipientAmount = _balances[recipient]`, then writes `_balances[sender] = senderAmount.sub(amount)` (write A) and `_balances[recipient] = recipientAmount.add(amount)` (write B, which overwrites A).
When `sender == recipient`, the two cached values are two copies of the same slot: write A debits, but write B (executed last) recomputes from the **stale cached value** and stores `balance + amount`, discarding the debit — with `amount ≈ full balance` the account **doubles** (credit PeckShieldAlert).

Attack (BSC, block **38,539,572**, **May 8, 2024**, tx `0x2c0ada695a507d7a03f4f308f545c7db4847b2b2c82de79e702d655d8c95dadb`; PoC `GPUExploit`; GPU/BUSD pair `0x61373083F4dEef88ba449AD82218059781962D76`; flash 22,600 BUSD from BUSD/WBNB pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`):
1. flash-borrows **22,600 BUSD** via `swap(...)` + `pancakeCall`;
2. buys **12,240.34 GPU** (post-tax) from the GPU/BUSD pool;
3. calls `gpuToken.transfer(address(this), balance)` **87 times** — each call ~doubles: 12,240 → 24,479 → 48,956 → … exponential;
4. sells `type(uint112).max` (≈5.19e33 wei) GPU back into the pool, draining essentially all its BUSD;
5. repays 22,600 BUSD + 0.3% fee: attacker balance 26.54 → **32,624.62 BUSD**, net **+32,598.08 BUSD (~$32K)**.

**Loss: ~$32,598.** Bug class: **ERC20 self-transfer balance inflation (stale cached-balance write-order bug)**.

| Field | Value |
|---|---|
| Date | May 8, 2024 (block **38,539,572**) |
| Chain / block | BSC |
| Vulnerable contract | `GPU` `0xf51CBf9F8E089Ca48e454EB79731037a405972ce` (v0.8.18) |
| Victim pool | GPU/BUSD pair `0x61373083F4dEef88ba449AD82218059781962D76` |
| Flash source | BUSD/WBNB pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` |
| Attack tx | `0x2c0ada695a507d7a03f4f308f545c7db4847b2b2c82de79e702d655d8c95dadb` |
| Loss | **+32,598.08 BUSD** |
| Bug class | Self-transfer balance doubling |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GPU_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (PeckShieldAlert)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GPU_exp" (rewrite)

Flash 22,600 BUSD → buy 12,240 GPU → 87 self-transfers double balance → sell at uint112 max.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-GPU_exp` forks BSC at block **38,539,572**:

- PoC: 87 doublings; ending 32,624.62 BUSD; net **+32,598.08 BUSD** (tx `0x2c0ada69…dadb`).
- Registry notes: classes `vuln/logic/state-update · vuln/arithmetic/overflow`.
