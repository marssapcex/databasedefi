# 2021-07 — Levyathan Finance: a deployer key left on GitHub, a timelock used as intended, and an `emergencyWithdraw()` that pays `rewardDebt`

**Incident summary:** Levyathan was a BSC yield farm/"crypto index" protocol. Its `LEVToken` is an `Ownable` ERC-20 whose owner (the `MasterChef` contract) is the only address that may call `mint()` — unlimited, unbounded. `MasterChef` is itself `Ownable` with an OpenZeppelin `TimelockController` as owner, and that timelock's proposer/executor was the team's **Deployer EOA `0x6DeBA0F8aB4891632fB8d381B27eceC7f7743A14`**. The developers **committed that key's private key to a public GitHub repository**; it sat there for about four months. On **28 July 2021** someone used the key to `schedule()` a `MasterChef.transferOwnership(attacker)` through the timelock (delay 172,800 s = 2 days); after the delay, on **30 July 2021**, the transaction was `execute()`d and the attacker (`0x7507f84610f6D656a70eb8CDEC044674799265D3`) became owner of `MasterChef`, called `recoverLevOwnership()` to take ownership of `LEVToken`, and called `mint(attacker, 1e26)` — **100,000,000 LEV**, about **6.1×** the prior supply of **16,398,829.70 LEV** (reports describe the mint as 10²⁶ and, loosely, "a quintillion"); he sold part of it, swapped to ETH, bridged to Ethereum and routed through Tornado Cash; LEV fell from ~$0.15 to ~$0.00000147. **A second, independent bug compounded the loss:** after `LEVToken` ownership was lost, normal `withdraw()`/`leaveStaking()` calls reverted, so users fell back on `emergencyWithdraw()` — which **transferred `user.rewardDebt` instead of `user.amount`**, paying out more (and sometimes nothing) than staked. The farm's TVL of **~$1.5M** was lost. CertiK, which had audited the code and suggested the change to `emergencyWithdraw()`, later formally accepted responsibility; Levyathan published two recovery addresses and dissolved on 10 August. The registry PoC replays the timelock takeover and the double `emergencyWithdraw()` on a BSC fork at block 9,545,966.

| Field | Value |
|---|---|
| Date | 28 July 2021 (schedule), 30 July 2021 (execute); project dissolution announced 10 August 2021 |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **9,545,966** |
| Vulnerable contracts | `MasterChef` `0xA3fDF7F376F4BFD38D7C4A5cf8AAb4dE68792fd4`; `LEVToken` `0x304c62b5B030176F8d328d3A01FEaB632FC929BA`; OZ `TimelockController` `0x16149999C85c3E3f7d1B9402a4c64d125877d89D` (Solidity v0.8.4, optimizer 200) |
| Compromised key | Deployer EOA `0x6DeBA0F8aB4891632fB8d381B27eceC7f7743A14` (timelock proposer/executor) |
| Attacker EOA | `0x7507f84610f6D656a70eb8CDEC044674799265D3` |
| Attack txs | schedule `0xfd30def124c1345606598ae4817ae184fc1918fc638111c6e71bc9752361fd87`; execute `0xe6e504208ba90d121c3212a4f2547ae28e69790ab541d459c080ec8b1f3efab2` |
| Loss | ~$1.5M TVL; 100,000,000 LEV minted (vs. prior supply 16,398,829.70 LEV); LEV $0.15 → ~$0.00000147; ~$265k recovered and returned via the team's multisig `0xf3381970372fcA75270C0d67956Fd8D6304377D7` |
| Bug class | Operational key compromise + privileged minter via `Ownable`; plus an `emergencyWithdraw()` logic bug (transfers `rewardDebt`, not `amount`) |

## Sources (analysis articles)

1. **Levyathan team** — *Post Mortem: Levyathan*, 30–31 July 2021 — <https://levyathan-index.medium.com/post-mortem-levyathan-c3ff7f9a6f65>
2. **Levyathan team** — *Levyathan: Our past and future. Certik admits their responsibility*, 9 August 2021 — <https://levyathan-index.medium.com/levyathan-our-past-and-future-396b8e6f164b>
3. **CertiK statement** (quoted in the Levyathan post above; audit-firm acknowledgement of the missed `emergencyWithdraw()` bug)

> The sections below are full English rewrites of the two articles and the quoted statement (facts, figures and addresses preserved; wording is our own).

---

## 1. Levyathan team — "Post Mortem: Levyathan" (rewrite)

As you may know, **leyvathan.finance was subject to an attack on July 30th 2021**, resulting in the minting of **100,000,000,000,000,000,000,000,000 $LEV tokens** and a price drop to near 0.

As a result, the staking and withdraw functions ceased to work, so users turned toward `emergencyWithdraw()` to recover their funds. It appeared that there was a major logic flaw in this function, which allowed some users to withdraw much more tokens than what the MasterChef contract owed them. On Jul 30th, 2021, the transaction was executed and the owner could then regain ownership of the MasterChef and of the token, mint a large amount of $LEV, sell it and bridge it. Funds were sent to Ethereum and then hidden in Tornado.cash.

Since the MasterChef lost its ownership of the token, it couldn't mint tokens when users withdrew, which triggered errors. Usually, such a problem can be mitigated with the `emergencyWithdraw()` function, which returns the staked tokens without any rewards. An unknown problem was however present in the code: **emergency withdraw returned an amount of tokens equal to `rewardDebt` and not `user.amount`**. `rewardDebt` is an intermediary variable the contract uses to compute final rewards owed to the staker, which is usually higher than the real reward. One can see that the returned amounts when triggering `emergencyWithdraw()` were very wrong, which led some users to withdraw larger amounts, depleting the contract and preventing late stakers from withdrawing.

The team asks: **if you have received a larger amount of tokens than you should have, please contact an administrator of Levyathan's Telegram (https://t.me/levyathanfinance)**. Funds can also be sent anonymously to **`0x6cadA45b257DA674f1169B4e68A59765226Fc9aE`**.

---

## 2. Levyathan team — "Levyathan: Our past and future. Certik admits their responsibility" (rewrite)

As explained in a previous article, the private key that enabled interaction with the timelock was publicly available in the Levyathan project's GitHub, in the governance repository, due to a serious oversight by the developer. That availability led to the events of July 30, 2021: the oversight allowed a malicious hacker to gain control of the LEV contract and mint an infinite number of tokens before dumping them on the market.

Regarding the malfunction of the emergency withdrawal function, CertiK has come forward. **CertiK confirmed its part of responsibility** in the events of July 30 (the year is misstated in the original), with this statement:

> "First of all, please accept my sincere apology. After internal investigation, it appears that you are absolutely correct. We failed to address the actual issues in our report, together with the incorrect suggestion of the fixes, ultimately lead to tremendous loss of your asset. Needless to say, we have a lot of reflections that need to be done on our own part. It was a human error, as much as we don't want to see it happen, we are trying to address it systematically. We have updated our database and automation tools to prevent similar mistakes being made again. […]"

CertiK confirms that the Levyathan project was a victim of external errors: more rigorous work on CertiK's part would have prevented these events. The address of the team's multisig is **`0xf3381970372fcA75270C0d67956Fd8D6304377D7`**. **265,185 BUSD** have already been returned and will be distributed to community members who were victims of the technical flaw in the emergency withdraw function. Funds allocated to Levyathan's development were siphoned off during the hack, and all recovered funds are destined for the community — the project is no longer able to self-finance.

(The team's 2 August update adds: the project was the victim of a hack on Friday July 30th, and the team owned more than **60% of the liquidity** before the hack, so it had no interest in hacking its own funds; it characterises the `emergencyWithdraw()` error as serious negligence by CertiK, who reviewed a developer change made after their first reading and did not notice the error; ~$150K had been recovered at that point.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-07-Levyathan_exp` replays the full chain on a BSC fork at block **9,545,966**:

- `vm.prank(deployer)` → `Timelock.schedule(MasterChef, 0, transferOwnership(attacker), salt, delay=172_800)`; the test asserts `isOperationPending(txHash)`; then rolls to block **9,600,775** and warps `timestamp + 172_800`; `Timelock.execute(...)`.
- As the new `MasterChef` owner, the attacker calls `recoverLevOwnership()` and then `LEV.mint(attacker, 100_000_000_000_000_000_000_000_000)` — **1e26 wei = 100,000,000 LEV**, matching the Transfer event in the trace.
- The test then shows a user's `leaveStaking(10_000)` and `withdraw(3, 272_356e18)` **reverting** (the token's mint path is gone), and `user2`'s `emergencyWithdraw(4)` succeeding twice — the trace of the first emits `EmergencyWithdraw(user, pid 4, amount 1,539.18 …, rewardDebt)` and zeroes the position; the second call emits `amount: 0`, because `rewardDebt` was already cleared. That is the double-spend pattern: the payout equals `rewardDebt`, not `user.amount`.
- Registry notes: `MasterChef`/`Timelock`/`LEVToken` Solidity **v0.8.4** (optimizer 200); `LEVToken` total supply before: **16,398,829.70 LEV**; the leaked deployer key `0x6DeBA0…3A14`; attacker `0x7507f846…65D3`.
