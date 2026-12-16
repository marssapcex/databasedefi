# 2022-01 — Qubit Finance QBridge: `deposit()` for an unregistered `resourceID` resolves to `address(0)`, which is whitelisted, so `safeTransferFrom` no-ops and 77,162 qXETH is minted on BSC for free

**Incident summary:** Qubit Finance — a BSC lending protocol from the team behind PancakeBunny — allows **cross-chain collateral**: lock ETH/tokens on Ethereum via `QBridge.deposit`, and borrow against the minted `qXETH`/`qToken` on BSC. On **27 January 2022** (≈21:30 UTC) an attacker funded from Tornado Cash called **`QBridge.deposit()` on the Ethereum bridge proxy `0x20E5E35ba29dC3B540a1aee781D0814D5c77Bce6`** with `amount` and crafted calldata but **zero ETH/WETH attached**. `QBridge` delegates to `QBridgeHandler` (`0x17B716…f9526` → impl `0x80D148…a629b`), which looks up `tokenAddress = resourceIDToTokenContractAddress[resourceID]`. For an **unregistered resourceID this returns `address(0)`**, and two further defects let the deposit "succeed": **`contractWhitelist[address(0)] == true`** (a default-value/sentinel bug), and `tokenAddress.safeTransferFrom(depositer, this, amount)` on a non-contract **returns success with no data** — so OpenZeppelin's `SafeERC20` accepts it although **no token moved at all**. The handler emitted `Deposit` and incremented the nonce; the BSC side — which treats `Deposit` identically whether it came from `deposit()` (ERC-20) or `depositETH()` (native) — then **minted 77,162 qXETH (~$185M) to the attacker** without any ETH locked on Ethereum. The attacker used the free collateral to borrow **15,688 wETH (~$37.6M), 767 BTC-B (~$28.5M), ~$9.5M in stablecoins, and ~$5M in CAKE, BUNNY, MDX**, swapped everything into **~200,000 BNB (~$80M)**, and kept it in the same `0xD01Ae1A7…25c7` address. The cross-chain collateral feature had been audited by Theori in December 2021; Qubit's max Immunefi bounty was $250k and the team offered to negotiate. The registry PoC replays the deposit at block **14,090,169**; the attacker tx is `0xc6f4dde7…2f8a`.

| Field | Value |
|---|---|
| Date | 27 January 2022, ~21:30 UTC (fork block **14,090,169**) |
| Chain / block | Ethereum mainnet (Ethereum→BSC bridge; drain converted on BSC) |
| Vulnerable contract | `QBridgeHandler` impl `0x80D148…a629b` behind proxy `0x17B716…f9526`; `QBridge` impl `0x99309d…7cc3` behind proxy `0x20E5E35ba29dC3B540a1aee781D0814D5c77Bce6` |
| Attacker EOA | `0xD01Ae1A708614948B2B5e0B7AB5be6AFA01325c7` |
| Attack tx | `0xc6f4dde74fdbf9f907ca7ba5f4f5e83a2ad45d3e1f9f76e5c8e2a16a4c8b2f8a` (Ethereum); BSC mint `0x50946e3e4ccb7d39f3512b7ecb75df66e6868b9af0eee8a7e4b61ef8a459518e` |
| Loss | **~$80M** — attacker minted **77,162 qXETH (~$185M)** as collateral and borrowed 15,688 wETH (~$37.6M), 767 BTC-B (~$28.5M), ~$9.5M stables, ~$5M CAKE/BUNNY/MDX; converted to **~200k BNB (~$80M)** |
| Bug class | Uninitialized/default mapping abuse — unknown `resourceID` → `address(0)`, which is wrongly whitelisted, so a deposit records success without moving any token, letting the bridge mint unbacked funds on the destination chain |

## Sources (analysis articles)

1. **CertiK** — *Qubit Bridge Collapse Exploited to the Tune of $80 Million*, 28 January 2022 — <https://certik.medium.com/qubit-bridge-collapse-exploited-to-the-tune-of-80-million-a7ab9068e1a0>
2. **Rekt** — *Qubit Finance — REKT*, 28 January 2022 — <https://rekt.news/qubit-rekt>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own), plus source-level detail from the registry's extracted `QBridgeHandler` code.

---

## 1. CertiK — "Qubit Bridge Collapse Exploited to the Tune of $80 Million" (rewrite)

At **9:34 PM UTC on January 27th, 2022**, an attacker began their exploit of **Qubit Finance's Ethereum–BSC bridge**. The exploit netted them **77,162 qXETH ($185 million)**, which they used to borrow and convert **15,688 wETH ($37.6 million)**, **767 BTC-B ($28.5 million)**, approximately **$9.5 million in various stablecoins**, and **~$5 million in CAKE, BUNNY and MDX**. At **$80 million** in losses, this was by far the largest exploit of 2022 to date.

1. The attacker called the `deposit()` function in the `QBridge` contract **without any ETH attached**. In the call, the attacker input malicious data; the `data` parameter should specify how much ETH has been deposited and then emit an event reflecting that amount. On BSC, a certain amount of Qubit xETH is minted according to how much ETH was deposited into the Ethereum bridge.
2. According to the deposit logic of the `QBridge` contract, it invokes `IQBridgeHandler(handler).deposit()`, which further verifies the data injected in the `QBridge.deposit()` call.
3. Finally, the attacker successfully invoked `deposit()` with malicious input data yet **actually deposited 0 ETH**.

One root cause of the vulnerability was that **`tokenAddress.safeTransferFrom()` does not revert when `tokenAddress` is the zero (null) address (`0x0…000`)**. CertiK's analysts also found two further code-logic errors: depositing ETH and depositing ERC-20 tokens **use the same `Deposit` event**; and `safeTransferFrom` does not revert when the token address is an **externally owned account (EOA)**. At publication, the attacker's address still held approximately $80 million of stolen assets.

---

## 2. Rekt — "Qubit Finance — REKT" (rewrite)

Qubit Finance, a BSC-based lending protocol launched by the team behind repeat offenders **PancakeBunny**, fell victim to an **$80M** exploit — number seven on the leaderboard. Qubit allows **cross-chain collateralisation**: locking assets on Ethereum to borrow against them on BSC via the `QBridge` deposit function. The attacker took advantage of a **logic bug** which made `xETH` available for use on BSC **without having deposited ETH on Ethereum**. The attacker's Ethereum address `0xd01ae1a7…25c7` was funded from **Tornado Cash** shortly before the exploit commenced at about **21:30 UTC on January 27th, 2022**.

From the Qubit team's post-mortem:
1. The attacker called the QBridge `deposit` function on Ethereum, which calls the `deposit` function of `QBridgeHandler`.
2. `QBridgeHandler` should receive the **WETH** token, which is the original `tokenAddress`; if the caller has no WETH, the transfer should not occur.
3. `tokenAddress.safeTransferFrom(depositer, address(this), amount);`
4. In the code above, **`tokenAddress` is 0**, so `safeTransferFrom` didn't fail and the deposit ended normally regardless of the amount.
5. `tokenAddress` was the WETH address before `depositETH` was added; with `depositETH`, it was replaced with the **zero address** as ETH's token address.
6. In summary, `deposit` was a function that should no longer be used after `depositETH` was developed, but it **remained in the contract**.

Despite not locking any ETH in the Ethereum contract, the attacker's BSC address now had access to **77,162 qXETH ($185 million)** as collateral against loans on Qubit. They borrowed WETH, BTC-B, USD stablecoins, and CAKE, BUNNY and MDX, then swapped everything for **200k BNB (~$80M)**, which remained in `0xd01ae1a708614948b2b5e0b7ab5be6afa01325c7`. According to Qubit's docs, the cross-chain collateral feature was **audited in Dec 2021 by Theori**. The project has a max bounty of $250k on Immunefi, but the Qubit team seemed prepared to negotiate.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-01-Qubit_exp` replays the deposit at Ethereum block **14,090,169**:

- `QBridgeHandler.deposit` resolves an unregistered `resourceID` to `address(0)`: the whitelist gate passes (`contractWhitelist[0] == true` — the PoC logs `is 0 address whitelisted = 1`), and `address(0).safeTransferFrom(...)` is a no-op low-level call that returns success — the bridge still emits `Deposit` and bumps its nonce.
- The destination-chain mint then credits **77,162 qXETH** (~$185M of fake collateral); the attacker borrowed **~$80M** across wETH (15,688), BTC-B (767), stablecoins (~$9.5M), CAKE/BUNNY/MDX (~$5M) and converted to ~200k BNB.
- Registry source notes: `QBridgeHandler` proxy `0x17B716…f9526`, impl `0x80D148…a629b`; `QBridge` proxy `0x20E5E35b…Bce6`, impl `0x99309d…7cc3`; attacker EOA `0xD01Ae1A708614948B2B5e0B7AB5be6AFA01325c7`; Ethereum attack tx `0xc6f4dde74fdbf9f907ca7ba5f4f5e83a2ad45d3e1f9f76e5c8e2a16a4c8b2f8a`.
