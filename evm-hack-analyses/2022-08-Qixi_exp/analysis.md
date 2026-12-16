# 2022-08 — QIXI Token: `_basicTransfer` has no balance check (`balanceOf[sender] -= value;`), so a flash-swap from the pair is repaid with underflow-minted QIXI instead of WBNB

**Incident summary:** **QIXI** is a BSC token — `0x65F11B2de17c4af7A8f70858D6CcB63AAC215697` (Solidity v0.4.25, optimizer 200 runs) — traded in the **QIXI/WBNB PancakeSwap pair** `0x88fF4f62A75733C0f5afe58672121568a680DE84`. Its transfer primitive **`_basicTransfer`** is written in the pre-0.8 unchecked style and **never verifies that the sender has enough balance**:

```solidity
function _basicTransfer(address sender, address recipient, uint256 value) internal returns (bool) {
    balanceOf[sender] -= value;      // no require(balanceOf[sender] >= value)
    balanceOf[recipient] += value;
    emit Transfer(sender, recipient, value);
    return true;
}
```

In Solidity 0.4, `balanceOf[sender] -= value` **wraps around** when `value > balanceOf[sender]`: the sender's balance becomes `2^256 − (value − balance)`, and the recipient receives the full `value`. On **~August 2022** (fork block **20,120,884**; tx `0x16be4fe1c8fcab578fcb999cbc40885ba0d4ba9f3782a67bd215fb56dc579062`) the attacker combined this with a **PancakeSwap flash swap from the QIXI/WBNB pair**:
1. flash-borrowed (swapped out) nearly the **pool's whole WBNB** from the QIXI/WBNB pair, triggering the swap callback;
2. in the callback, called **`QIXI._basicTransfer(attacker, pair, amount)`** — since the attacker's QIXI balance was smaller than `amount`, the debit **underflows** and the attacker "mints" a huge QIXI amount, which is **transferred to the pair** to satisfy the `x·y = k` invariant check;
3. **the pool's WBNB never has to be repaid** — the attacker keeps the borrowed **~6.895 WBNB** (≈ the entire WBNB reserve of the pair). The attacker EOA is `0x2723e1f6a9a3cd003fd395cc46882e4573cb249f`, attack contract `0xb7b0fe129fefa222efd4eb1f6bef9de339339bbb`.

The registry's bug class: **"mintable / fee-skimming token used to repay a Uniswap-V2 flash-swap (broken `x·y=k` accounting)"**. The PoC (`2022-08-Qixi_exp`) forks BSC at block 20,120,884 and extracts **~6.895 WBNB**.

| Field | Value |
|---|---|
| Date | August 2022 (fork block **20,120,884**) |
| Chain / block | BSC |
| Vulnerable contract | `QIXI` token `0x65F11B2de17c4af7A8f70858D6CcB63AAC215697` (Solidity v0.4.25+commit.59dbf8f1, optimizer 200 runs) — `_basicTransfer` unchecked subtraction |
| Victim pool | QIXI/WBNB PancakePair `0x88fF4f62A75733C0f5afe58672121568a680DE84` |
| Attacker | EOA `0x2723e1f6a9a3cd003fd395cc46882e4573cb249f`; contract `0xb7b0fe129fefa222efd4eb1f6bef9de339339bbb` |
| Attack tx | `0x16be4fe1c8fcab578fcb999cbc40885ba0d4ba9f3782a67bd215fb56dc579062` |
| Loss | **~6.895 WBNB** (≈ the entire WBNB reserve of the QIXI/WBNB pair) |
| Bug class | Mintable / fee-skimming token used to repay a Uniswap-V2 flash-swap (broken `x·y=k` accounting) |

## Sources (analysis articles)

1. **SunWeb3Sec / DeFiHackLabs** — *QIXI_exp* reproduction (2022-08) — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **Poor4ever** — *Some-defivuln-exp* (QIXI-exp.sol notes) — <https://github.com/Poor4ever/Some-defivuln-exp>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs / Poor4ever — "QIXI_exp" (rewrite)

**Root cause (as documented in the reproduction notes):** "Solidity 0.8 版本以下没有溢出检测，从 QIXI-BNB LP 池子闪电贷借空池子里 BNB，QIXI Token 存在溢出，`_Transfer` 没有对转账的发送钱包余额检查，任意调用转账时在 `_basicTransfer` 里下溢获得大量 QIXI Token，闪电贷回调里转 QIXI Token 到 LP 池子，满足 K 值检查，不用偿还 BNB."

In English: below Solidity 0.8 there is no overflow/underflow check. The QIXI token underflows: `_basicTransfer` **does not check the sender's wallet balance**, so any call to transfer the token can underflow to obtain a huge amount of QIXI. The attacker **flash-loans (swaps out) the BNB from the QIXI–BNB LP pool**, and in the **flash-loan callback** transfers QIXI tokens to the LP pool — satisfying the `k` value check — **without having to repay the BNB**:

```solidity
function _basicTransfer(address sender, address recipient, uint256 value) internal returns (bool) {
    balanceOf[sender] -= value;
    balanceOf[recipient] += value;
    emit Transfer(sender, recipient, value);
    return true;
}
```

Run: `forge test --contracts "./src/QIXI-exp.sol" -vvv`. **Profit: ~6 WBNB.** Attack tx: `0x16be4fe1c8fcab578fcb999cbc40885ba0d4ba9f3782a67bd215fb56dc579062`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-Qixi_exp` forks BSC at block **20,120,884**:

- The PoC calls `pair.swap` to borrow the **WBNB reserve** of the QIXI/WBNB pair `0x88fF4f62A75733C0f5afe58672121568a680DE84`, and in the callback invokes `QIXI`'s `_basicTransfer` with a `value` above the attacker's balance — the unchecked `balanceOf[sender] -= value` wraps to a huge number, the recipient (pair) receives the full amount, `k` is satisfied, and the attacker keeps **~6.895 WBNB**.
- Live: attacker EOA `0x2723e1f6a9a3cd003fd395cc46882e4573cb249f`, contract `0xb7b0fe129fefa222efd4eb1f6bef9de339339bbb`, tx `0x16be4fe1…7062`.
- Registry notes: token `v0.4.25+commit.59dbf8f1` (optimizer 200 runs); pair `v0.5.16`.
