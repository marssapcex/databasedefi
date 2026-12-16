# 2022-09 — BADCODE MEV bot (0xbad…c0de): unauthenticated dYdX SoloMargin `callFunction` callback lets anyone pick the "approve the caller" path, then drain 1,101 WETH

**Incident summary:** On **27 September 2022** (fork block **15,625,424**) the highly profitable MEV bot **0xBA D C0DE** — proxy `0xbaDc0dEfAfCF6d4239BDF0b66da4D7Bd36fCF05A`, logic `0xDd6Bd08c29fF3EF8780bF6A10D8b620A93AC5705` — was drained of **1,101.359974579155257683 WETH (≈$1.45M at ~$1,320/ETH)**. The bot had just made ~800 ETH in a single arbitrage (back-running a botched $1.8M cUSDC→USDC swap that returned only ~$500), and the attacker struck **within the hour**. The root cause: the bot's **`callFunction(address,(address,uint256),bytes)`** handler — the **dYdX SoloMargin `ICallee` callback** (`SoloMargin` proxy `0x1E0447b19BB6EcFdAe1e4AE1694b0C3659614e4e`, impl `OperationImpl` `0x56e7d4520abfecf10b38368b00723d9bd3c21ee1`) — is **callable by anyone**, and the bot's code **approves the caller for spending its funds when the allowance is 0**: "the MEV bot has a smart mechanism that will approve the caller for spending 0xbad's funds if the allowance is 0! Because of that, **0xbad just approved our Attacker contract to spend all its WETH balance**" (Immunefi).

Attack (CertiK + Immunefi):
1. EOA `0xb9f78307ded12112c1f09c16009e03ef4ef16612` (PoC test EOA `0x4A130A95fB6EAdDFBaBB718D263cA0E4732d491E`) calls `execute()` on the exploit contract;
2. the exploit contract calls **`SoloMargin.operate`** with `actionType = 8` (the `Call` action → **`ICallee(args.callee).callFunction()`**), setting `callee = 0xbad…c0de`, so dYdX delegates into the bot's `callFunction`;
3. `SoloMargin.operate` → `delegatecall` into `OperationImpl.operate` → **`MEVBot.callFunction(byte4)`** where the attacker controls the calldata: a `WETH9.approve(exploitContract, wad)` path (the bot's other paths include a Balancer Vault swap, `wstETH.unwrap`, `stETH.allowance`, a Curve exchange and `WETH.transfer`);
4. the bot's allowance branch sees `WETH.allowance(bot, caller) == 0` and **approves the attacker for its entire WETH balance**;
5. the exploit contract returns the expected return values so the bot thinks all is well, then `transferFrom`s **1,101 WETH** out to the exploiter.

The attacker then messaged the bot owner (who offered a 20% white-hat bounty via transaction input data: "Return the funds to … before September 28 at 23:59 GMT and we will consider this a whitehat, we will give you 20% of the retrieved amount as a bug bounty") — the funds were not returned. Bug class: **unauthenticated callback / missing `msg.sender` & account-owner validation on an `ICallee.callFunction` handler → arbitrary `approve`**. Lesson: the callback must verify `msg.sender == SoloMargin` **and** that the `account` being operated is one the bot itself owns (`account.owner == address(this)`).

| Field | Value |
|---|---|
| Date | 27 September 2022 (fork block **15,625,424**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | BADCODE MEV bot — proxy `0xbaDc0dEfAfCF6d4239BDF0b66da4D7Bd36fCF05A` → logic `0xDd6Bd08c29fF3EF8780bF6A10D8b620A93AC5705` (`callFunction` handler) |
| Callback router | dYdX SoloMargin proxy `0x1E0447b19BB6EcFdAe1e4AE1694b0C3659614e4e` → impl `OperationImpl` `0x56e7d4520abfecf10b38368b00723d9bd3c21ee1` |
| Victim asset | WETH9 `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Attacker | EOA `0xb9f78307ded12112c1f09c16009e03ef4ef16612` (PoC EOA `0x4A130A95fB6EAdDFBaBB718D263cA0E4732d491E` = `vm.addr(31337)`) |
| Attack tx | 27 September 2022, Ethereum mainnet |
| Loss | **1,101.359974579155257683 WETH** (≈$1.45M at ~$1,320/ETH) |
| Bug class | Unauthenticated callback / missing `msg.sender` & account-owner validation on an `ICallee.callFunction` handler → arbitrary `approve` |

## Sources (analysis articles)

1. **Immunefi** — *Hack Analysis: 0xbaDc0dE MEV Bot, September 2022* — <https://medium.com/immunefi/0xbadc0de-mev-bot-hack-analysis-30b9031ff0ba>
2. **CertiK** — *MEV Bot 0xBAD… Incident Analysis* — <https://www.certik.com/resources/blog/5W7zRcavBHvMZW5OYPuOtm-mev-bot-oxbad-incident-analysis>
3. **Rekt** — *RIP MEV BOT* — <https://rekt.news/ripmevbot>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Immunefi — "Hack Analysis: 0xbaDc0dE MEV Bot" (rewrite)

On **September 27th, 2022**, a smart-contract MEV bot was hacked on Ethereum, losing around **1,101 WETH (~$1.46M)** on the day of the exploit — just **30 minutes after** the bot pulled off a notoriously profitable arbitrage that earned it **804 WETH** (≈$1M for one transaction). Of the bot's many function signatures, the known ones are **callbacks from DeFi protocols**: among the public methods there is **`callFunction(address,(address,uint256),bytes)`**, the **dYdX SoloMargin callback**. dYdX's `SoloMargin` calls `0xbad`, and that call is delegated to `0xDd6B`'s `callFunction`. Inside `0xDd6B`'s `callFunction` logic several paths exist — `WETH.allowance`, a **Balancer Vault swap**, **`wstETH.unwrap`**, **`stETH.allowance`**, an exchange on a **Curve Finance** contract, **`WETH.transfer`** — so the callback can call different protocols depending on what is wanted. It turns out **the MEV bot has a mechanism that approves the caller for spending `0xbad`'s funds if the allowance is 0**. Because of that, **`0xbad` approved the attacker's contract to spend all its WETH balance**; the attacker only had to implement the called functions and return values that make `0xbad` believe the transaction is fine.

---

## 2. CertiK — "MEV Bot 0xBAD… Incident Analysis" (rewrite)

Attack flow:
1. The exploiter EOA calls `contract.execute` on the exploit contract.
2. The exploit contract calls **`dydx.SoloMargin.operate`** with `params actionType = 8`, corresponding to **`ICallee(args.callee).callFunction()`**.
3. `dydx.SoloMargin.operate` triggers a **`delegatecall` to `dydx.OperationImpl.operate`**.
4. The delegatecall reaches **`MEVBot.callFunction(byte4)`**, where `byte4` is **`WETH9.approve(exploitContract, wad)`**. **The attack contract obtained approval and 1,101 ETH was sent to the exploiter's wallet.**
5. A couple of hours later, a WETH transfer worth **$1,463,112.71** went to `0xB9F7…` via an unknown function — the exploit transaction.

The bot owner sent the exploiter a message congratulating them and offered **20%** as a white-hat bounty before 23:59 UTC on 28 September 2022; the initial victim ($1.8M cUSDC→USDC swap that returned just ~$500) pleaded for the return of funds, saying they had only meant to unwrap tokens.

---

## 3. Rekt — "RIP MEV BOT" (rewrite)

After an unlucky user tried to swap **$1.85M of Compound cUSDC for USDC** on Uniswap v2 and, due to lack of liquidity, received only **~$500**, **0xbad** back-ran the trade with an elaborate arbitrage across many DeFi dApps to net **~800 ETH (~$1.02M)**. An anonymous attacker then noticed a flaw in the bot's contract and stole not only the freshly acquired 800 ETH but the **entire 1,101 ETH** in 0xbad's wallet — attacker `0xb9f78307ded12112c1f09c16009e03ef4ef16612`, bot `0xbadc0defafcf6d4239bdf0b66da4d7bd36fcf05a`. **0xbad did not properly protect the function that executed their dYdX flashloans**: `callFunction`, invoked by the dYdX router as part of the flash-loan execution, **allowed arbitrary execution**, which the attacker used to make 0xbad **approve all of their WETH** and then transfer it out. Adding drama, 0xbad threatened the attacker via transaction input data: "Return the funds … before September 28 at 23:59 GMT and we will consider this a whitehat, we will give you 20% of the retrieved amount as a bug bounty."

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-MEVbadc0de_exp` forks Ethereum at block **15,625,424**:

- The PoC has the attacker EOA `0x4A130A95…491E` call the exploit contract, which calls **`SoloMargin.operate`** (`0x1E0447b1…4e4e`) with `actionType = 8` and `callee = 0xbaDc0dEf…05A`, entering the bot's logic `0xDd6Bd08c…5705` **`callFunction`**; supplying the `WETH9.approve(exploit, wad)` calldata path makes the bot approve the caller (allowance was 0), and the attacker moves **1,101.36 WETH** (`0xC02aaA…6Cc2`) out.
- Live: attacker `0xb9f78307…6612`; drain ≈$1.45–1.46M at the Sept-2022 ETH price; the bot had earned ~804 WETH minutes before.
- Registry notes: SoloMargin v0.5.7+commit.6da8b019 (opt 10000), WETH9 v0.4.19, PoC 0.8.10; bug class "unauthenticated callback / missing `msg.sender` & account-owner validation on an `ICallee.callFunction` handler → arbitrary `approve`".
