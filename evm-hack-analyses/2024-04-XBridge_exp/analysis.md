# 2024-04 — XBridge: `listToken()` is **public** and, as a side effect, runs `_tokenOwner[_baseToken] = msg.sender` — the first caller to "list" an already-deposited token **becomes its owner**, and `withdrawTokens()` only checks `user == _tokenOwner[token]`: pay the 0.15 ETH fee, take the bridge's entire STC reserve: ~$1.6M across tokens

**Incident summary:** **`XBridge`** (proxy `0x47Ddb6…68e31` → impl `0x354cca2f55dde182d36fe34d673430e226a3cb8c`, Ethereum mainnet, Solidity v0.8.20, optimizer 1/200; proxy v0.8.18) is an `OwnableUpgradeable` + `ReentrancyGuardUpgradeable` cross-chain bridge that locks tokens on a source chain and releases them against a 3-of-N signer quorum. Ownership of each token — who may call `withdrawTokens()` — is a flat map `_tokenOwner[token]` (contracts_XBridge4.sol:58). **`listToken()` is publicly callable by anyone** who pays the `listingFee`, and as a side effect runs `if (_baseToken.code.length > 0) _tokenOwner[_baseToken] = msg.sender;` (line 445): **the first external caller to "list" an already-deposited token becomes its owner**, overwriting the real lister's entry. `withdrawTokens()` then only checks `require(user == _tokenOwner[token], "ONLY_TOKEN_LISTER_CAN_WITHDRAW")` (line 635) and a balance ceiling — so the freshly self-appointed owner can withdraw **every token of that address the bridge holds**.

Attack (Ethereum mainnet, block **19,723,700**, **Apr 24, 2024**, txs `0xe09d350d8574ac1728ab5797e3aa46841f6c97239940db010943f23ad4acf7ae` (list) and `0x903d88a92cbc0165a7f662305ac1bff97430dbcccaa0fe71e101e18aa9109c92` (withdraw); attacker EOA `0x0cfc28d16d07219249c6d6d6ae24e7132ee4caa7`):
1. pays 0.15 ETH listing fee to register itself as `_tokenOwner[STC]`;
2. calls `withdrawTokens(STC, attacker, balanceOf(bridge))` and takes the bridge's entire STC reserve of **482.59 STC** (482,589,886.903032631 at 9 decimals; net +482.59 STC − 0.15 ETH);
3. repeats the same two-call recipe on the other tokens the vault held — ETH, SRLTY, Mazi — totalling **~$1.6M**.

**Loss: ~$1.6M total (STC leg PoC +482.59 STC).** Bug class: **broken access control / ownership hijack — public listing function self-assigns token ownership, then `withdrawTokens` trusts that ownership**.

| Field | Value |
|---|---|
| Date | Apr 24, 2024 (block **19,723,700**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `XBridge` impl `0x354cca2f55dde182d36fe34d673430e226a3cb8c` (v0.8.20) |
| Victim | bridge vault balances |
| Attacker | EOA `0x0cfc28d1…caa7` |
| Attack tx | `0xe09d350d…f7ae` (list), `0x903d88a9…9c92` (drain) |
| Loss | **~$1.6M (STC leg +482.59 STC)** |
| Bug class | Public `listToken` ownership hijack |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *XBridge_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "XBridge_exp" (rewrite)

Public `listToken(STC)` → `_tokenOwner[STC] = attacker` → `withdrawTokens` drains the vault.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-XBridge_exp` forks Ethereum at block **19,723,700**:

- PoC: 0.15 ETH fee; 482.59 STC withdrawn (txs `0xe09d350d…`, `0x903d88a9…`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check`.
