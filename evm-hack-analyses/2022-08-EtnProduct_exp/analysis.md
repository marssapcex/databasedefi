# 2022-08 — ETN / EtnProduct: `newProduct()` seeds a fresh pool with the protocol's own 700,000 U but sends the LP tokens to `msg.sender` — and the "owner" gate is NFT-ownership the attacker can buy

**Incident summary:** The **ETN** stack on BSC is a chain of NFT-gated roles ending in a token-launch function. **`EtnProduct`** (`0x1292267f726e6F313972ec4e14578735473e1649`, Solidity v0.8.1, optimizer off, runs 200) exposes **`newProduct()`** — the "list a product" function. For every new product it (1) creates a brand-new ERC20 product token and (2) **seeds a fresh Pancake pair with `700,000 U` taken from `EtnProduct`'s own `U` token balance** (`0xaa33085e8Fa2CB903157324603E4601299E5dA06`) plus 700,000 of the worthless new product token. The fatal flaw: the LP tokens minted by `addLiquidity` are sent to **`msg.sender`**, not the protocol owner — at `EtnProduct.sol:133` the commented-out `// owner,` sits right above the argument, "betraying the original intent". So whoever calls `newProduct()` ends up owning a pool the protocol just funded with 700k of real `U`.

The only gate is **`canUploadProduct()`**, but the role check is keyed on NFT ownership the attacker can **buy for themselves in the same transaction**:
- mint ETN-NFT #11 (cheap — `ETN_NFT.mintETN()` is permissionless payable, token id = `totalSupply()`) → become "owner of community 11";
- `EtnShop.invite(self, 11)` then `EtnShop.mint(11, …)` (cost **1,998 BUSDT**) → become "owner of shop 1100";
- which makes `canUploadProduct(self, 11, 0) == true`.

On **~2 August 2022** (block **20,147,974**; tx `0x72321a3b50bb68ac3b46b0ab973b0e87b6c48ab73d23c4ba2cb73527f978d995`) the attacker (`0xde703797fe9219b0485fb31eda627aa182b1601e`, contract `0x178bf96e303fb31aef1b586271a63acd33e4eaf7`) called **`newProduct(11, 0, …)`**, received the freshly minted LP, immediately **`burn()`ed it back**, recovered **~606,091 U + ~593,969 product token**, and dumped the `U` into **`UMarket.saleU()`** (`0xc0e8D30D2ead2C324b3f1A8386992Ba1Be534CbF`) for BUSDT — wrapped in a 0-fee **DODO flash loan** to cover the up-front swap/mint costs. **Net profit: 3,074.53 BUSDT** — the registry's bug class: **"access-controlled-but-self-grantable role + LP minted to `msg.sender` (protocol funds the pool, caller keeps the LP)"**.

| Field | Value |
|---|---|
| Date | ~2 August 2022 (block **20,147,974**) |
| Chain / block | BSC |
| Vulnerable contract | `EtnProduct` `0x1292267f726e6F313972ec4e14578735473e1649` (Solidity v0.8.1, optimizer off, runs 200) — `newProduct()` sends LP to `msg.sender`; gate `canUploadProduct()` self-grantable via NFT purchase |
| Victim asset | `U` token `0xaa33085e8Fa2CB903157324603E4601299E5dA06` (sold for BUSDT via `UMarket` `0xc0e8D30D2ead2C324b3f1A8386992Ba1Be534CbF`) |
| Attacker | EOA `0xde703797fe9219b0485fb31eda627aa182b1601e`; contract `0x178bf96e303fb31aef1b586271a63acd33e4eaf7` |
| Attack tx | `0x72321a3b50bb68ac3b46b0ab973b0e87b6c48ab73d23c4ba2cb73527f978d995` |
| Loss | **~$3,074** — net 3,074.53 BUSDT profit; ~606,091 U tokens of protocol-seeded liquidity drained |
| Bug class | Access-controlled-but-self-grantable role + LP minted to `msg.sender` (protocol funds the pool, caller keeps the LP) |

## Sources (analysis articles)

1. **SunWeb3Sec / DeFiHackLabs** — *EtnProduct_exp* reproduction (2022-08) — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up and reproduction notes (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EtnProduct_exp" (rewrite)

**TL;DR.** `EtnProduct.newProduct()` is the protocol's "list a product" function. For every new product it (1) creates a brand-new ERC20 "product token", and (2) seeds a Uniswap/Pancake pair with **`700,000 U` taken from `EtnProduct`'s own `U` balance** plus 700,000 of the freshly-minted (worthless) product token. The fatal flaw: the LP tokens minted by `addLiquidity` are sent to **`msg.sender`**, not the protocol owner (`EtnProduct.sol:133` — the commented-out `// owner,` directly above it betrays the original intent). So whoever calls `newProduct()` ends up owning a pool the protocol just funded with **700k of real `U`**.

The only thing standing in the way is an authorization check (`canUploadProduct`), but that check is keyed on NFT ownership the attacker can **buy for themselves in the same transaction**:

- mint **ETN-NFT #11** (cheap) → become "owner of community 11";
- `EtnShop.invite(self, 11)` then `EtnShop.mint(11, …)` (cost **1,998 BUSDT**) → become "owner of shop 1100";
- which makes `canUploadProduct(self, 11, 0) == true`.

The attacker then calls **`newProduct(11, 0, …)`**, receives the freshly-minted LP, immediately **`burn()`s it back**, recovers **~606,091 `U` + ~593,969 product token**, and dumps the `U` into `UMarket.saleU()` for BUSDT. Everything is wrapped in a 0-fee **DODO flash loan** to cover the up-front swap/mint costs. **Net profit: 3,074.53 BUSDT.**

**Background — the ETN product/shop stack.** The ETN system is a chain of NFT-gated roles culminating in a token-launch function:
- **`ETN_NFT`** (ERC721, "community" registry) — `mintETN()` is a permissionless payable mint; the token id is just `totalSupply()`, so the next NFT minted gets the next sequential id.
- **`EtnShop`** — registers "shops" under a community; `invite()` lets a community owner whitelist an address; `mint()` then mints a shop NFT (cost **1,998 USDT**) and is the gate for product uploads; `canUploadProduct()` returns true iff the caller owns the shop NFT for `(commId, shopId)`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-EtnProduct_exp` forks BSC at block **20,147,974**:

- The attack contract `0x178bf96e…eaf7` mints ETN-NFT #11, `invite`/`mint`s shop 1100 via `EtnShop`, calls **`EtnProduct.newProduct(11, 0, …)`** — the LP for the 700,000 `U`-seeded pool goes to the caller — then **burns the LP** for ~606,091 `U` + ~593,969 product token and sells `U` through `UMarket.saleU()`: **net 3,074.53 BUSDT** (tx `0x72321a3b…d995`).
- Compilers: `EtnProduct` Solidity v0.8.1, optimizer off (runs 200); wrapper is a 0-fee DODO flash loan.
- Registry notes: `EtnProduct` `0x1292267f726e6F313972ec4e14578735473e1649`; bug class "access-controlled-but-self-grantable role + LP minted to `msg.sender` (protocol funds the pool, caller keeps the LP)".
