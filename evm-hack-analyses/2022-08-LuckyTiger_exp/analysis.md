# 2022-08 — LuckyTiger NFT: `_getRandom()` is `keccak256(block.difficulty, block.timestamp) % 2`, so the "lucky" mint refund of 1.9× the price is predictable and profitable every time

**Incident summary:** **LuckyTiger** is an Ethereum NFT contract — `luckytiger` at `0x9c87A5726e98F2f404cdd8ac8968E9b2C80C0967` (Solidity v0.8.16, optimizer disabled, 200 runs) — with a **pay-to-win mint**: in `publicMint()` the buyer pays `price`, mints 1 NFT, and a "lucky" outcome **refunds `(price * 190) / 100` — 1.9× the mint price** — to `msg.sender` (with 10% to `withdrawAddress`). The lucky check is **`_getRandom()`**, built from public on-chain values:

```solidity
function _getRandom() private returns(bool) {
    uint256 random = uint256(keccak256(abi.encodePacked(block.difficulty, block.timestamp)));
    uint256 rand = random % 2;
    if (rand == 0) { return lucky = false; }
    else { return lucky = true; }
}
```

Since `block.difficulty` and `block.timestamp` are **public and predictable within the same block**, an attacker contract can compute the outcome in advance and **only execute the mint when the outcome is "lucky"** — "Due to bad randomness we can predict it and mint the NFT infinite times" (QuillAudits). On **~August 2022** (fork block **15,403,430**, attacker `0x3392c91403f09ad3b7e7243dbd4441436c7f443c`, tx `0x804ff3801542bff435a5d733f4d8a93a535d73d0de0f843fd979756a7eab26af`) the attacker repeatedly minted and was **refunded 1.9× the mint price each time**, netting **+0.009 ETH per mint at zero risk** and draining the contract's **bonus pool** (funded via `addBonusPool()` plus accumulated mint fees — the ETH the LPs of the prize fund expected to keep). The registry's loss line notes the net is small and the amount drained depends on the contract's pool; the PoC (`2022-08-LuckyTiger_exp`) reproduces the guaranteed-win loop (reported profit "negligible" per the reproduction notes, but per-mint edge is strictly positive). Mitigation: Chainlink VRF or commit-reveal — never `block.difficulty`/`block.timestamp` gating value.

| Field | Value |
|---|---|
| Date | ~August 2022 (fork block **15,403,430**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `luckytiger` (NFT) `0x9c87A5726e98F2f404cdd8ac8968E9b2C80C0967` (Solidity v0.8.16+commit.07a7930e, optimizer off, 200 runs) — `_getRandom()` using `block.difficulty` + `block.timestamp` |
| Victim / pool | The NFT contract's own ETH balance — prize/bonus pool funded via `addBonusPool()` + mint fees (refund `(price*190)/100` per lucky mint) |
| Attacker | EOA `0x3392c91403f09ad3b7e7243dbd4441436c7f443c` |
| Attack tx | `0x804ff3801542bff435a5d733f4d8a93a535d73d0de0f843fd979756a7eab26af` |
| Loss | Bonus pool / `addBonusPool()` ETH drained; **+0.009 ETH net per mint at zero risk** (reproduction notes: small / negligible headline figure) |
| Bug class | Insecure / predictable on-chain randomness (`block.difficulty` + `block.timestamp`) gating a value transfer |

## Sources (analysis articles)

1. **Poor4ever** — *Some-defivuln-exp* (luckytiger-exp.sol) — <https://github.com/Poor4ever/Some-defivuln-exp>
2. **Samrat Gupta (QuillAudits) — Audit-365 Daily Swig #26**: *Exploit Finding: Bad Source of Randomness — LuckeyTiger NFT* — <https://ni.linkedin.com/posts/sm4rty_awesome-project-by-anugrah-sr-tons-of-resources-activity-7012008784940154880-qaeu>
3. **Salus** — NFT case study: weak randomness in `luckyMint` — <https://docs.salusec.io/untitled/audit/cases-study/nft>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Poor4ever / DeFiHackLabs — "luckytiger-exp" (rewrite)

```solidity
function publicMint() public payable {
    uint256 supply = totalSupply();
    require(!pauseMint, "Pause mint");
    require(msg.value >= price, "Ether sent is not correct");
    require(supply + 1 <= maxTotal, "Exceeds maximum supply");
    _safeMint(msg.sender, 1);
    bool randLucky = _getRandom();
    uint256 tokenId = _totalMinted();
    emit NEWLucky(tokenId, randLucky);
    tokenId_luckys[tokenId] = lucky;
    if (tokenId_luckys[tokenId] == true) {
        require(payable(msg.sender).send((price * 190) / 100));
        require(payable(withdrawAddress).send((price * 10) / 100));
    }
}
function _getRandom() private returns(bool) {
    uint256 random = uint256(keccak256(abi.encodePacked(block.difficulty, block.timestamp)));
    uint256 rand = random % 2;
    if (rand == 0) { return lucky = false; }
    else { return lucky = true; }
}
```

The "randomness" depends only on `block.difficulty` and `block.timestamp`, both known before the transaction executes; a contract can compute the outcome and choose when to call `publicMint`. Test: `luckytiger-exp.sol`. Attack tx: `0x804ff3801542bff435a5d733f4d8a93a535d73d0de0f843fd979756a7eab26af`.

---

## 2. Samrat Gupta (QuillAudits) — "Exploit Finding: Bad Source of Randomness" (rewrite)

**Project Name: LuckeyTiger NFT. Severity: Critical.** In LuckyTigerNFT's contract, **`_getRandom`** is used to generate random numbers, which is called in the mint function while minting an NFT. The `_getRandom` function is using **`block.difficulty` and `block.timestamp`** for generating random numbers. **Due to bad randomness we can predict it and mint the NFT infinite times.** Recommended mitigation: use **Chainlink VRF** to generate random numbers.

---

## 3. Salus — NFT case study (rewrite)

To ensure no one can obtain more valuable NFTs through unfair means, NFTs are typically minted based on random numbers; if pseudo-random numbers are used it can lead to predictability attacks. In the NFT minting function **`luckyMint`**, users input a number called `luckyNumber`, and if it matches the pseudo-random number `randomNumber` generated on-chain, they can mint an NFT. The pseudo-random number is generated based on **`blockhash` and `block.timestamp`**. However, since blockchain properties are public, for transactions within the same block the obtained blockhash and timestamp will be the same. Malicious users can exploit smart contracts to deterministically obtain the `randomNumber`, thereby fulfilling the condition for minting an NFT. Suggested fix: Chainlink VRF.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-LuckyTiger_exp` forks Ethereum at block **15,403,430**:

- The PoC computes `keccak256(block.difficulty, block.timestamp) % 2` off-chain/in-contract and calls **`publicMint()`** only when the outcome is lucky; the contract returns **`(price * 190) / 100`** to the caller, so each mint nets **+0.009 ETH** (per the registry's figures) with zero risk, draining the **bonus pool** that `addBonusPool()` and mint fees feed.
- Live: attacker `0x3392c91403f09ad3b7e7243dbd4441436c7f443c`, tx `0x804ff380…26af`; the exploit was flagged by QuillAudits as a critical bad-randomness finding (recommendation: Chainlink VRF).
- Registry notes: on-chain victim Solidity v0.8.16+commit.07a7930e, optimizer off, runs 200; bug class "insecure / predictable on-chain randomness (`block.difficulty` + `block.timestamp`) gating a value transfer".
