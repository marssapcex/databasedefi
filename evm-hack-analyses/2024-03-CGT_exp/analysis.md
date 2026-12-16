# 2024-03 — Curio Governance Token (CGT): governance reused MakerDAO's `DSChief`/`DSPause` but backed voting power with an **illiquid CGT** — buy ~20 CGT, out-vote every delegate, `lift()` yourself as `hat`, and schedule+execute an arbitrary spell in the same tx (delay `block.timestamp + 0`): `Vat.suck` 1B DAI + `DSToken.mint` 1B CGT, then dump CGT into eight shallow Curio DEX pairs

**Incident summary:** Curio reused MakerDAO's governance primitives (**`DSChief`** `0x579A3244f38112b8AAbefcE0227555C9b6e7aaF0` voting + **`DSPause`** timelock) but backed `DSChief` voting weight with **CGT** (a `DSToken` at `0xF56b…`), **a token that had essentially no liquid market** at the time. With only ~**20 CGT** (`20 ether`; consistent with the on-chain `lock`/`IOU` mint of `2e19`) the attacker could out-vote every existing delegate, `lift()` themselves as the active `hat`, and then schedule + execute an arbitrary `DSPause` spell **in the same transaction** (the delay was set to `block.timestamp + 0`). The spell, executed via `DSPause.exec` → `DSAuthority.canCall == true` (the `hat`/`pause` is `auth`), called two privileged functions: `Vat.suck(self, self, 1e54 RAD)` → `DaiJoin.exit(user, 1e27)` → minted **1,000,000,000 DAI** straight out of MakerDAO's accounting; and `DSToken.mint(user, 1e30)` → minted **1,000,000,000 CGT** into the attacker's wallet (DSToken.sol:175-178 — `mint` correctly requires `auth`, so the bug is governance design, not `DSToken`).

Attack (Ethereum mainnet, block **19,498,910**, **Mar 17, 2024**, tx ts 1711216391, tx `0x4ff4028b03c3df468197358b99f5160e5709e7fce3884cc8ce818856d058e106`; attacker EOA `0xdaaa6294c47b5743bdafe0613d1926ee27ae8cf5`, contract `0x1e791527aea32cddbd7ceb7f04612db536816545`):
1. lock ~20 CGT in `DSChief` → IOU voting weight → `lift()` as `hat`;
2. schedule a `DSPause` spell with zero delay and `exec` it same-tx: `Vat.suck` 1e54 RAD → 1B DAI via `DaiJoin.exit`, and `DSToken.mint` 1e30 → 1B CGT;
3. route slices of CGT through eight shallow Curio DEX pairs (CGT→WETH, CGT→DAI, CGT→XCHF, CGT→1INCH, CGT→UNI, CGT→LINK, CGT→SKL, CSC→WETH) and a Uni V3 CGT→WETH leg plus four V3 hops to DAI, against the Curio router `0xDc6844cED486Ec04803f02F2Ee40BBDBEf615f21`;
4. end state: attacker holds **999,100,000,060 CGT**, **18,669.354 DAI**, **25.959 WETH**; net unauthorized value created **1B DAI + 1B CGT**.

**Loss: 1B CGT + 1B DAI minted; ~16.7K DAI + 26 WETH realized in PoC.** Bug class: **DAO governance takeover — cheap voting-power acquisition into a MakerDAO-style `DSChief`/`DSPause` to pass an arbitrary timelocked spell `auth` on Vat/DSToken**.

| Field | Value |
|---|---|
| Date | Mar 17, 2024 (block **19,498,910**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Curio `DSChief` `0x579A3244f38112b8AAbefcE0227555C9b6e7aaF0` + `DSPause` (DSToken v0.5.12) |
| Victim pool | Curio DEX router `0xDc6844cED486Ec04803f02F2Ee40BBDBEf615f21` + shallow CGT pairs |
| Attacker | EOA `0xdaaa6294…8cf5` / contract `0x1e791527…6545` |
| Attack tx | `0x4ff4028b03c3df468197358b99f5160e5709e7fce3884cc8ce818856d058e106` |
| Loss | **1B DAI + 1B CGT** |
| Bug class | Governance takeover via illiquid voting token |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CGT_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CGT_exp" (rewrite)

20 CGT → `lift()` → zero-delay spell → `Vat.suck` + `DSToken.mint` → 1B DAI + 1B CGT → sell into pairs.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-CGT_exp` forks Ethereum at block **19,498,910**:

- PoC: 20 CGT locked; end state 999,100,000,060 CGT + 18,669.354 DAI + 25.959 WETH (tx `0x4ff4028b…e106`).
- Registry notes: classes `vuln/governance/proposal-manipulation`.
