# 2025-08 — `0xf340` VRF wrapper (ETH): **unguarded `initVRF(address, address)`** (selector `0xd73f349b`) overwrites storage slot 41 — the LINK payment recipient — with no initializer/onlyOwner latch — point it at yourself, then call the request function 80× to siphon 2 LINK each: 160 LINK (~$4,000)

**Incident summary:** `0xF340bd3eB3E82994CfF5B8C3493245EDbcE63436` (Ethereum, an OpenZeppelin `TransparentUpgradeableProxy` → impl `0xd92A9110Be…`) is a thin **Chainlink VRF wrapper**: it holds LINK (`0x514910771AF9Ca656af840dff83E8264EcF986CA`, **162.593046738967252304 LINK** at fork) and on each randomness request calls `LINK.transferAndCall(<recipient>, 2e18, vrfRequestPayload)` where `<recipient>` lives in **storage slot 41** (legitimately the VRF coordinator `0xf0d54349addcf704f77ae15b96510dea15cb7952`). **The fatal flaw: the wrapper exposes an unguarded `initVRF(address arg0, address arg1)` (selector `0xd73f349b`) that anyone can call at any time** — it simply overwrites slot 41 with `arg0`: no `initializer` modifier, no `onlyOwner`, no already-initialized latch (missing auth / uninitialized-owner).

Attack (Ethereum mainnet, block **23,232,613** (fork 23,232,612), **2025-08-27**, tx `0x103b4550a1a2bdb73e3cb5ea484880cd8bed7e4842ecdd18ed81bf67ed19e03c`; attacker EOA `0xda97a086fc74b20c88bd71e12e365027e9ec2d24`, contract `0xd76c5305d0672ce5a2cdd1e8419b900410ea1d36`):
1. calls `victim.initVRF(attacker, LINK)` — slot 41 now points at the attacker's contract;
2. calls the request-randomness function `0x607d60e6(uint256)` **80 times**; each call fires `LINK.transferAndCall(attacker, 2 LINK, …)`, siphoning exactly 2 LINK per call;
3. wrapper's LINK 162.59 → 2.59; attacker holds **160 LINK**, swapped on Uniswap V2 for **0.837736523415338256 ETH (~$4,000)**;
4. every request still emits a valid `RequestRandomness` event — the contract believes it is paying VRF normally.

**Loss: ~$4,000 (160 LINK).** Bug class: **missing access control / re-initialization on `initVRF()` → attacker controls the LINK transfer recipient**.

| Field | Value |
|---|---|
| Date | 2025-08-27 (block **23,232,613**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | VRF wrapper proxy `0xF340bd3eB3E82994CfF5B8C3493245EDbcE63436` (impl `0xd92A9110…`) |
| Stolen asset | LINK `0x514910771AF9Ca656af840dff83E8264EcF986CA` (162.59 LINK held) |
| Attacker | EOA `0xda97a086…2d24` / contract `0xd76c5305…1d36` |
| Attack tx | `0x103b4550a1a2bdb73e3cb5ea484880cd8bed7e4842ecdd18ed81bf67ed19e03c` |
| Loss | **160 LINK ≈ 0.8377 ETH (~$4,000)** |
| Bug class | Re-initializable `initVRF` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-0xf340_exp/0xf340_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "0xf340_exp" (rewrite)

`initVRF(attacker, LINK)` → slot 41 = attacker → 80× request → 2 LINK each → 160 LINK → 0.8377 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-0xf340_exp` forks Ethereum at block **23,232,612**:

- PoC: 162.593046738967252304 LINK held → 2.59 left; **160 LINK → 0.837736523415338256 ETH** (tx `0x103b4550…e03c`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/uninitialized-owner`.
