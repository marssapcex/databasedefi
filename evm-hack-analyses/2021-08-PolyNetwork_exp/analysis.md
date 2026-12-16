# 2021-08 — Poly Network: a 4-byte selector collision turns `EthCrossChainManager` into the owner that rotates the keeper key

**Incident summary:** Poly Network is a cross-chain interoperability protocol with three contracts per chain: `EthCrossChainManager` (eccm) verifies block headers and keeper signatures and then executes the cross-chain call; `EthCrossChainData` (eccd) stores bridge state, including the **relayer keeper public keys**, and is **owned by eccm**; `LockProxy` custodies the locked assets. When a user initiates `crossChain(...)` on a source chain, keepers relay the request to the destination chain, where `verifyHeaderAndExecuteTx` verifies keeper signatures and a merkle proof, and then `_executeCrossChainTx` executes `_toContract.call(...)` with the `_method` string the **user chose**. `_executeCrossChainTx` builds the selector as `bytes4(keccak256(abi.encodePacked(_method, "(bytes,bytes,uint64)")))` — treating `_method` as the function *name* only. Any string whose first 4 keccak bytes match `putCurEpochConPubKeyBytes(bytes)` can be brute-forced in minutes. On **10 August 2021** the attacker initiated a normal cross-chain transaction whose target was **eccd** and whose `_method` was the colliding string `f1121318093` — so eccm (the owner) called `putCurEpochConPubKeyBytes(attackerPubKey)`, replacing the keeper with attacker key `0xA87fB85A93Ca072Cd4e5F0D4f178Bc831Df8a00B`. The attacker then signed ordinary unlock requests and drained LockProxy vaults across Ethereum, BSC and Polygon of **~$610M** (SlowMist: "exceeded 610 million USD"). The registry reproduces the Ethereum drain of **2,857.49 ETH** from LockProxy `0x250e76987d838a75310c34bf422ea9f1AC4Cc906` at fork block 12,996,658. It is one of the largest DeFi exploits ever — and most of the funds were later returned by the attacker.

| Field | Value |
|---|---|
| Date | 10 August 2021 |
| Chain / block | Ethereum mainnet (plus BSC, Polygon); registry PoC forks Ethereum at **12,996,658** |
| Vulnerable contracts | `EthCrossChainManager` (logic) `0x838bf9E95CB12Dd76a54C9f9D2E3082EAF928270`; trust anchor `EthCrossChainData` `0xcF2afe102057bA5c16f899271045a0A37fCb10f2`; victim vault `LockProxy`/`AssetProxy` `0x250e76987d838a75310c34bf422ea9f1AC4Cc906` (Solidity v0.5.17, optimizer 200) |
| Attacker EOA | `0xC8a65Fadf0e0dDAf421F28FEAb69Bf6E2E589963` |
| Attacker keeper address | `0xA87fB85A93Ca072Cd4e5F0D4f178Bc831Df8a00B` (replaced the keeper in eccd) |
| Colliding `_method` string | `f1121318093` → selector `0x41973cd9` = `putCurEpochConPubKeyBytes(bytes)` |
| Attack txs (Ethereum) | key-swap `0xb1f70464bd95b774c6ce60fc706eb5f9e35cb5f06e6cfe7c17dcda46ffd59581`; drain `0xad7a2c70c958fcd3effbf374d0acf3774a9257577625ae4c838e24b0de17602a` |
| Loss | ~$610M across Ethereum, BSC and Polygon (SlowMist, MistTrack); the reproduced Ethereum tx alone drains **2,857.49 ETH** (≈ $8.5–9.7M) |
| Bug class | Access-control bypass via **function-selector collision**; cross-chain message authenticity not separating target/owner roles |

## Sources (analysis articles)

1. **SlowMist** — *The Analysis and Q&A Of Poly Network Being Hacked*, 11 August 2021 — <https://slowmist.medium.com/the-analysis-and-q-a-of-poly-network-being-hacked-8112a35beb39>
2. **Kudelski Security Research** — *The Poly Network Hack Explained*, 12 August 2021 — <https://research.kudelskisecurity.com/2021/08/12/the-poly-network-hack-explained/>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. SlowMist — "The Analysis and Q&A Of Poly Network Being Hacked" (rewrite)

On **August 10, 2021**, the cross-chain interoperability protocol Poly Network was attacked. SlowMist's security team immediately analysed it.

### The object of attack

Users can initiate cross-chain transactions on the source chain; after confirmation, the source-chain relayer synchronises the block-header information to Poly Chain, Poly Chain synchronises it to the target-chain relayer, the target-chain relayer passes the verification information to the target chain, and the target chain verifies the block header and executes the user's intended transaction.

### The root cause

1. The source chain did not check the initiated cross-chain operation.
2. The target chain did not check the parsed target contract and call parameters.
3. The owner of `EthCrossChainData` is `EthCrossChainManager`.
4. `bytes4(keccak256(abi.encodePacked(_method, "(bytes,bytes,uint64)")))` can be collided.

### The details

Poly Network's Ethereum contracts include `EthCrossChainManager` (eccm), which verifies the header synchronised from Poly Chain, `EthCrossChainData` (eccd), which stores cross-chain data including the **keeper public key**, and `LockProxy`, for asset management.

First, the attacker initiated a cross-chain transaction by calling `crossChain` on another chain to build data. `EthCrossChainManager.crossChain` is only used to help users construct `makeTxParam` and store the hash for later verification — it places **no restriction on the cross-chain parameters passed by the user**, so the attacker can build whatever it wants and have the relayer synchronise it to Poly Chain and then to the Ethereum relayer.

The Ethereum relayer then calls `verifyHeaderAndExecuteTx` in eccm. That function deserialises the header, calls `getCurEpochConPubKeyBytes` to fetch the keeper public key from eccd, resolves the keeper addresses via `deserializeKeepers`, and uses `ECCUtils.verifySig` to verify whether the signature is from a keeper: it cuts out the signer's `v r s`, recovers the signer via `ecrecover`, and calls `containMAddresses` to compare the signer against the keepers — enough keeper signatures (the threshold `n − (n−1)/3`) passes the check. Then merkle proof verification (which a normal cross-chain op passes), a replay check, and finally `_executeCrossChainTx`.

`_executeCrossChainTx` **does not check `_toContract`, `_method` or the other parameters** and directly executes the transaction `_toContract.call(...)`. The owner of `EthCrossChainData` is `EthCrossChainManager`, and eccd contains `putCurEpochConPubKeyBytes`, which directly modifies the keeper public key. So the attacker only needs to initiate a normal cross-chain transaction through `crossChain` whose purpose is to call `putCurEpochConPubKeyBytes` on eccd. It is essentially a normal cross-chain operation, so it passes keeper checking and merkle-proof checking — and the keeper change executes.

But `putCurEpochConPubKeyBytes` is defined as:

> `function putCurEpochConPubKeyBytes(bytes calldata curEpochPkBytes) external returns (bool);`

while `_executeCrossChainTx` computes the selector as:

> `abi.encodePacked(bytes4(keccak256(abi.encodePacked(_method, "(bytes,bytes,uint64)")))`

Normally `_method` passed for a call would be `putCurEpochConPubKeyBytes`, so the signature differs and the call cannot hit `putCurEpochConPubKeyBytes`. But **`_method` is attacker-controlled** — one can enumerate character combinations until the first 4 bytes of the hash match `putCurEpochConPubKeyBytes`'s selector. SlowMist tried the collision itself and confirmed: the first four bytes match.

On-chain data shows the attacker replaced the Keeper with **`0xA87fB85A93Ca072Cd4e5F0D4f178Bc831Df8a00B`**. Then the attacker only needs to sign with the replaced keeper address to transfer assets managed by the `LockProxy` contract through all the checks and executions.

**The process:** (1) the attacker carefully constructs an operation on the source chain to modify the keeper of the target chain; (2) submits the data on the target chain normally using the official relayer and replaces the keeper; (3) signs the operation with the replaced keeper address and submits it to eccm for verification; (4) verification sees the attacker's keeper and transfers the asset to the attacker's chosen address; (5) profit and leave.

### MistTrack AML analysis

The total loss exceeded **$610 million**. MistTrack found the attacker's initial funds came from **Monero (XMR)**, then changed to BNB/ETH/MATIC and withdrawn to 3 addresses, after which attacks launched on 3 chains. As of 05:00 UTC August 11:

- **On BSC:** Hacker address 1 added nearly **$120 million** of liquidity (≈ 32.1M BUSD and 87.6M USDC) to the Curve fork **Ellipsis Finance**; no further transactions since.
- **On Polygon:** Hacker address 2 held funds with no more transactions.
- **On Ethereum:** hacker address 3 transferred 13.37 ETH to `0xf8b5c45c6388c9ee12546061786026aaeaa4b682`; after adding more than **$97.06M** liquidity (670,000 DAI + 96.38M USDC) to Curve, the liquidity was removed and exchanged for **96.94M DAI**. That remained at address 3; **33.43M USDT had been frozen by Tether**.

### Q&A

**Why could the keeper be replaced, and is the contract not authenticated?** eccd is authenticated; only its owner may call `putCurEpochConPubKeyBytes`. Because eccd's owner is eccm, the keeper value can be changed through eccm.

**Why is it possible to replace a keeper via a signed transaction?** The keeper is a chain relayer that signs all normal cross-chain requests; when a user initiates a transaction on BSC, the keepers parse the target contract and call parameters, construct a new transaction and submit it to Ethereum, using eccm to call the target contract. The keeper-replacement transaction is essentially a normal cross-chain transaction except the target is eccd with the keeper-replacement parameter — so it is signed normally.

**Summary.** The attack is mainly because the keeper of the EthCrossChainData contract can be modified by the EthCrossChainManager contract, and `verifyHeaderAndExecuteTx` executes user-supplied data through `_executeCrossChainTx`.

---

## 2. Kudelski Security Research — "The Poly Network Hack Explained" (rewrite)

On **August 10th**, Poly Network reported that an undisclosed attacker hacked a smart contract of the network, transferring ~**$610 million** (mainly Ether, Binance Coin and USDC) to external wallets. According to SlowMist and security researcher Kelvin Fichter, the hack stemmed from mismanagement of access rights between two contracts: `EthCrossChainManager` and `EthCrossChainData`.

`EthCrossChainManager` has the right to trigger messages from another chain to Poly — anybody can call a cross-chain event by issuing a transaction on the source chain that invokes `verifyHeaderAndExecuteTx` and specifying a target Poly contract to execute. Two facts combined:

1. **`EthCrossChainManager` is the owner of `EthCrossChainData`** and can execute privileged functions inside it.
2. The **`_method`** field is user-defined and freely set, so an attacker can brute-force a `_method` value hashing to the same 32-bit selector as `putCurEpochConPubKeyBytes`.

The attacker brute-forced a string that, as `_method`, gives the same 32-bit value — the string **`f1121318093`**: `ethers.utils.id('f1121318093(bytes,bytes,uint64)').slice(0,10)` = **`0x41973cd9`**. This triggered `EthCrossChainManager` into calling `putCurEpochConPubKeyBytes` inside `EthCrossChainData`, registering the attacker's public key as a keeper's. eccd executed the command because eccm is its owner.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-08-PolyNetwork_exp` replays the Ethereum key-swap + drain on a mainnet fork at block **12,996,658**:

- Key-swap tx `0xb1f70464bd95b774c6ce60fc706eb5f9e35cb5f06e6cfe7c17dcda46ffd59581` (eccm `0x838bf9E9…8270` calls eccd `0xcF2afe10…0f2` via the colliding method selector, installing `0xA87fB85A…a00B` as keeper); drain tx `0xad7a2c70c958fcd3effbf374d0acf3774a9257577625ae4c838e24b0de17602a` (keeper-signed `verifyHeaderAndExecuteTx` → LockProxy `0x250e76987d838a75310c34bf422ea9f1AC4Cc906` unlocks assets).
- Net gain in the reproduced tx: **≈ 2,857.486 ETH**; attacker EOA `0xC8a65Fadf0e0dDAf421F28FEAb69Bf6E2E589963`; total cross-chain loss reported by SlowMist >$610M, of which much was returned weeks later.
- Registry notes: victim contracts are Solidity **v0.5.17** (optimizer 200 runs); the PoC harness compiles under 0.8.10.
