# EVM hack analyses — 2017–2026 incidents

Archive of security-analysis write-ups for EVM hacks, seeded from the
[`sanbir/evm-hack-registry`](https://github.com/sanbir/evm-hack-registry) entries (the registry's
Foundry PoCs were used only as a source of incident metadata: dates, block numbers, addresses and
transaction hashes).

Each folder corresponds to one hack. Inside each `analysis.md` you will find:

- incident summary and a table of key facts (date, chain/block, vulnerable contract, attacker,
  transaction hashes, loss);
- the links to the selected analysis articles — at most 3 per incident, chosen from established
  audit / blockchain-security firms and the affected protocol's own post-mortem (OpenZeppelin,
  PeckShield, SlowMist, ConsenSys Diligence, Halborn, ImmuneBytes, banteg/samczsun, Chengdu LianAn,
  Secureum, arXiv, …);
- a full English rewrite of the content of each article (facts, numbers and addresses kept, wording
  re-written), so the material can be read without following the links.

Companion corpus: [`../audit-findings`](../audit-findings/README.md) vendors the pre-patch source of
individual vulnerable implementations next to their fixes.

Batches: **2017–2018** (5 incidents), **2020** (9 incidents), **2021** (37 incidents — complete), **2022** (129 incidents — complete; 133 registry entries, 4 duplicate-entry merges), **2023** (219 incidents — complete), **2024** (193 incidents — complete), **2025** (166 incidents — complete) and **2026** (224 incidents — complete). Total: **982 incidents**.

## 2017–2018

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2017-07-Parity_first_hack_exp`](2017-07-Parity_first_hack_exp/analysis.md) | Parity multisig wallet, first hack (19 Jul 2017, 153,037 ETH) | Unprotected `initWallet` reachable through fallback `delegatecall` | OpenZeppelin; IC3 / Hacking Distributed |
| [`2017-11-Parity_kill_exp`](2017-11-Parity_kill_exp/analysis.md) | Parity `WalletLibrary` self-destruct (6 Nov 2017, 513,774.16 ETH frozen) | Uninitialised shared library let anyone become owner and `kill` it | OpenZeppelin; Trail of Bits (Bernhard Mueller); Solidified |
| [`2018-04-BEC_exp`](2018-04-BEC_exp/analysis.md) | BeautyChain (BEC) `batchTransfer` overflow (22 Apr 2018, CVE-2018-10299) | Unchecked `cnt * _value` multiplication overflow ("batchOverflow") | PeckShield; SlowMist; SECBIT |
| [`2018-04-SmartMesh_exp`](2018-04-SmartMesh_exp/analysis.md) | SmartMesh (SMT) `transferProxy` overflow (24 Apr 2018, CVE-2018-10376) | Unchecked `_feeSmt + _value` addition overflow ("proxyOverflow") | PeckShield; Verichains; Div0 |
| [`2018-10-SpankChain_exp`](2018-10-SpankChain_exp/analysis.md) | SpankChain LedgerChannel reentrancy (6 Oct 2018, 166.97 ETH) | Reentrancy via caller-supplied malicious ERC20 token; state deleted after external calls | Connext; Trail of Bits (crytic); SpankChain |

## 2020

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2020-04-LendfMe_exp`](2020-04-LendfMe_exp/analysis.md) | Lendf.Me (dForce) drained via imBTC ERC777 reentrancy (19 Apr 2020, ~$25M) | CEI violation in `supply()`/`withdraw()` (transfer before `principal` write) exploited through the ERC777 `tokensToSend` hook | PeckShield; SlowMist; dForce |
| [`2020-04-uniswap-erc777`](2020-04-uniswap-erc777/analysis.md) | Uniswap V1 imBTC exchange reentrancy (18 Apr 2020, ~1,278 ETH) | Vyper `tokenToEthInput` pays ETH before `transferFrom`; ERC777 hook re-enters with a stale reserve | SlowMist; OpenZeppelin; Consensys Diligence |
| [`2020-06-Balancer_20200628_exp`](2020-06-Balancer_20200628_exp/analysis.md) | Balancer STA pool drained via deflationary token (28 Jun 2020, ~$523.6k across pools) | Cached `_records` balance vs. 1%-burn STA; public `gulp()` resets the record to 1 wei | PeckShield; SlowMist; Balancer |
| [`2020-06-Bancor_exp`](2020-06-Bancor_exp/analysis.md) | Bancor Network v0.6 public `safeTransferFrom` (18 Jun 2020, ~$545k) | Unprotected `public` ERC20 helper let anyone spend users' allowances to Bancor | Bancor; 1inch; Chengdu LianAn |
| [`2020-08-Opyn_exp`](2020-08-Opyn_exp/analysis.md) | Opyn ETH put `exercise()` reused `msg.value` (4 Aug 2020, $371,260 lost) | `msg.value == amtUnderlyingToPay` checked per loop iteration → one ETH payment exercises multiple vaults | Opyn; PeckShield; SlowMist |
| [`2020-09-bzx_exp`](2020-09-bzx_exp/analysis.md) | bZx iToken self-transfer duplication (13–14 Sep 2020, ~$8M) | `_internalTransferFrom` writes `balances[_to]` from a pre-debit cache; no `_from != _to` guard | bZx; ImmuneBytes; arXiv (ConCert) |
| [`2020-10-HarvestFinance_exp`](2020-10-HarvestFinance_exp/analysis.md) | Harvest Finance fUSDC/fUSDT share-price manipulation (26 Oct 2020, ~$33.8M) | Vault valuation via Curve y-pool `calc_withdraw_one_coin` spot quote, moved by flash-loan swaps | Harvest Finance; SlowMist; Harvest docs |
| [`2020-11-Pickle_exp`](2020-11-Pickle_exp/analysis.md) | Pickle Finance "Evil Jar" (21 Nov 2020, ~$19.7M) | Unvalidated jars + `delegatecall` into `CurveProxyLogic.add_liquidity` → Controller calls `Strategy.withdraw(cDAI)` | banteg/samczsun et al.; PeckShield; Halborn |
| [`2020-12-Cover_exp`](2020-12-Cover_exp/analysis.md) | Cover Protocol `Blacksmith` unlimited COVER mint (28 Dec 2020, ~$9.4M) | `Pool memory pool` snapshot read before `updatePool()`; writeoff from stale `accRewardsPerToken`; 1-wei pool amplifies | Cover Protocol; PeckShield; Mudit Gupta |

## 2021

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2021-01-Sushi_Badger_Digg_exp`](2021-01-Sushi_Badger_Digg_exp/analysis.md) | SushiMaker fee conversion of the WBTC/DIGG pair (24–25 Jan 2021, >200 ETH across the series; 81.68 ETH in the registry tx) | `bridgeFor()` defaults a missing bridge to WETH; attacker creates the DIGG/WETH pair with dust liquidity and `convert()` swaps into it with no min-out | SlowMist; cmichel; ethereumvex |
| [`2021-02-Yearn_ydai_exp`](2021-02-Yearn_ydai_exp/analysis.md) | Yearn v1 yDAI vault (4 Feb 2021, ~$11M lost; 24M DAI saved) | Public v1 `earn()` forced investment into `StrategyDAI3pool` against an imbalanced Curve 3pool; 1% slippage and 0% withdrawal fee | Yearn; PeckShield; Halborn |
| [`2021-03-PAID_exp`](2021-03-PAID_exp/analysis.md) | PAID Network token (5 Mar 2021, 59,471,745.571 PAID minted; ~$3M realised) | Compromised single deployer/owner key used to upgrade the proxy and call uncapped `mint()` | PAID Network; SlowMist; Halborn |
| [`2021-03-dodo_flashloan_exp`](2021-03-dodo_flashloan_exp/analysis.md) | DODO v2 crowdpools (8–9 Mar 2021, $3.8M taken, $3.1M recovered, ~$200k net loss) | Unauthenticated re-callable `init()` swaps token roles while stored reserves stay stale; flash loan repaid with fake tokens | DODO (post-mortem); SlowMist; DODO (update) |
| [`2021-04-Uranium_exp`](2021-04-Uranium_exp/analysis.md) | Uranium Finance v2 pairs on BSC (28 Apr 2021, ~$50M–$57.2M across 26 pairs) | `swap()` K-check constant mismatch: fee terms scaled by 10000 but RHS still `1000**2` → 100× slack in the invariant | SlowMist; Immunefi; Uranium Finance |
| [`2021-05-BurgerSwap_exp`](2021-05-BurgerSwap_exp/analysis.md) | BurgerSwap / Demax router on BSC (28 May 2021, $7.2M in 14 txs) | Multi-hop swap caches a quote before the first hop updates reserves; fake BEP-20 `transfer` re-enters the router | PeckShield; BurgerSwap (Go Forward Plan) |
| [`2021-05-JulSwap_exp`](2021-05-JulSwap_exp/analysis.md) | JulSwap `JulProtocolV2.addBNB()` on BSC (27 May 2021, ~522 WBNB in one tx) | Liquidity provisioning sized from flash-manipulated JULb/WBNB spot reserves | Knownsec; PeckShield |
| [`2021-05-PancakeBunny_exp`](2021-05-PancakeBunny_exp/analysis.md) | PancakeBunny `BunnyMinterV2`/`PriceCalculatorBSCV1` (19–20 May 2021, ~$45M; 6.97M BUNNY) | `valueOfAsset()` prices an LP as `2 × WBNB reserve / totalSupply` (spot); flash loan pumps reserve, mints 6.97M BUNNY | PeckShield; SlowMist; cmichel |
| [`2021-05-RariCapital_exp`](2021-05-RariCapital_exp/analysis.md) | Rari Capital Ethereum Pool via Alpha Homora `ibETH` (8 May 2021, ~2,600 ETH / ~$10M) | Integrator reads `ibETH.totalETH()/totalSupply` mid-`Bank.work()` while debt is not updated; re-entrant withdraw | Rari (David Lucid); Nipun (Alpha) |
| [`2021-05-Spartan_exp`](2021-05-Spartan_exp/analysis.md) | Spartan Protocol `Pool` (1–2 May 2021, ~$30.5M; Spartan: $40M+) | `calcLiquidityShare()` uses spot `balanceOf(pool)` instead of cached `baseAmountPooled`; donation inflates LP share | PeckShield; SpartanProtocol |
| [`2021-05-ValueDefi_exp`](2021-05-ValueDefi_exp/analysis.md) | Value DeFi `VSafeVaultWBNB` + Alpaca ibBNB (7 May 2021, 5,345.314 WBNB over 9 rounds) | Vault `balance()` reads Alpaca strategy mid-`work()` (understated), over-minting shares on deposit | Inspex |
| [`2021-05-bEarn_exp`](2021-05-bEarn_exp/analysis.md) | bEarn bVaults BUSD-Alpaca strategy (16 May 2021, 10.86M BUSD / 11.77M BUSD) | `withdraw()` passes a BUSD amount where ibBUSD is expected; leftover BUSD swept by `_farm()` inflates `wantLockedTotal` | BEARNDAO; Inspex |
| [`2021-06-88mph_exp`](2021-06-88mph_exp/analysis.md) | 88mph deposit-NFT contract (disclosed 7 Jun 2021; whitehacked 8 Jun; >$6.5M at risk, $0 lost) | Missing `onlyOwner`/initializer on `NFT.init()` → anyone takes ownership, burn/re-mint deposit NFTs | iosiro; Immunefi |
| [`2021-06-Eleven_exp`](2021-06-Eleven_exp/analysis.md) | Eleven Finance `ElevenNeverSellVault` NRV vaults (22 Jun 2021, ~$4.5M / ~$4.6M) | `emergencyBurn()` returns underlying without burning shares → `withdrawAll()` pays the same shares twice | PeckShield; Eleven Finance |
| [`2021-06-PancakeHunny_exp`](2021-06-PancakeHunny_exp/analysis.md) | PancakeHunny `HunnyMinter.mintFor()` (3 Jun 2021, 216 BNB; 100 txs) | Reward minted from `balanceOf(this)` (donation-poisonable) at a fixed 1 BNB : 3,200 HUNNY ratio | Hunny Finance; Beosin |
| [`2021-06-SafeDollar_exp`](2021-06-SafeDollar_exp/analysis.md) | SafeDollar `SdoRewardPool` on Polygon (28 Jun 2021, ~$248k) | Fee-on-transfer PLX stake shrinks `lpSupply = balanceOf(pool)` to 2 → `accSdoPerShare` explodes, minting 831 quadrillion SDO | SlowMist |
| [`2021-06-xWin_exp`](2021-06-xWin_exp/analysis.md) | xWin Finance PCLP-XWIN vault on BSC (25 Jun 2021, ~842 BNB net) | `_swapBNBToTokens()` slippage `priceImpactTolerance = 10000` ⇒ `minOut = 0`; 76,000 BNB flash subscription 20× earns 304k XWIN referral rewards | PeckShield; xWIN.Finance |
| [`2021-07-Chainswap_exp1`](2021-07-Chainswap_exp1/analysis.md) | ChainSwap bridge, Ethereum side (10–11 Jul 2021, ~$4–8M across 16–20 tokens) | `receive()` checks `signatory == signatures[i].signatory` (self-supplied), and `authQuotaOf` auto-grants fresh signers 1% of supply | ChainSwap; Composable Security; Lossless |
| [`2021-07-Chainswap_exp2`](2021-07-Chainswap_exp2/analysis.md) | ChainSwap bridge, BSC side (11 Jul 2021, same incident) | Same self-signed `receive()`; `MappingToken` mints 500,000 units per call | ChainSwap; Composable Security; Lossless |
| [`2021-07-Levyathan_exp`](2021-07-Levyathan_exp/analysis.md) | Levyathan Finance on BSC (28–30 Jul 2021, ~$1.5M TVL; 100M LEV minted) | Deployer key left in public GitHub → timelock schedules `transferOwnership`, `recoverLevOwnership`, unbounded `mint()`; plus `emergencyWithdraw()` pays `rewardDebt` | Levyathan; CertiK |
| [`2021-08-Cream_exp`](2021-08-Cream_exp/analysis.md) | Cream Finance crAMP/crETH (30 Aug 2021, 462,079,976 AMP + 2,804.96 ETH, ~$18.8M) | `borrowFresh()` transfers before updating debt; AMP ERC-777 `tokensReceived` hook re-enters crETH borrow | Cream; Rekt |
| [`2021-08-PolyNetwork_exp`](2021-08-PolyNetwork_exp/analysis.md) | Poly Network `EthCrossChainManager` (10 Aug 2021, ~$610M across 3 chains) | 4-byte selector collision (`f1121318093`) lets eccm (owner) call `putCurEpochConPubKeyBytes` on eccd and rotate the keeper key | SlowMist; Kudelski Security |
| [`2021-08-Popsicle_exp`](2021-08-Popsicle_exp/analysis.md) | Popsicle Finance Sorbetto Fragola (3–4 Aug 2021, ~$20.7M across 8 vaults) | PLP `transfer` does not migrate `tokenPerSharePaid` → `collectFees()` double-claims rewards without holding shares | BlockSec; Popsicle Finance |
| [`2021-08-WaultFinance_exp`](2021-08-WaultFinance_exp/analysis.md) | Wault Finance `WUSDMaster` on BSC (4 Aug 2021, ~$816k) | `stake()` forces 10% USDT→WEX swap at spot; repeated staking with flash loans pumps WEX, `redeem()` pays pro-rata at inflated price | Inspex; Wault.Finance |
| [`2021-08-XSURGE_exp`](2021-08-XSURGE_exp/analysis.md) | XSURGE SurgeBNB on BSC (16–17 Aug 2021, ~13,111 BNB / ~$5–5.6M) | `sell()` sends BNB via `call.value` before updating `_totalSupply`; reentrant `buy()` re-mints at falling price | Beosin; XSURGE team |
| [`2021-09-DaoMaker_exp`](2021-09-DaoMaker_exp/analysis.md) | DAO Maker claim portals (3 Sep 2021, ~$4M across 4 tokens/portals) | Unauthenticated, re-callable `init()` on unverified vesting implementation sets `owner = msg.sender`; `emergencyExit()` drains escrow | Coinspect; DAO Maker |
| [`2021-09-Nimbus_exp`](2021-09-Nimbus_exp/analysis.md) | Nimbus `NimbusPair` USDT/NBU on Ethereum (Sep 2021, 73.60 USDT in PoC tx; ~1.45 ETH total) | `K`-check scaling mismatch: balances ×10000, reserves ×1000² → invariant 100× too loose, repay ~10% | BlockSec; PeckShield |
| [`2021-09-NowSwap_exp`](2021-09-NowSwap_exp/analysis.md) | NowSwap NWETH/NBU pair (15 Sep 2021, 535,706 USDT + 158.28 WETH ≈ $1.07M) | Same 100× `K`-check scaling bug (Uranium-family); 1 wei swap for ~98% of pool | Halborn; BlockSec; PeckShield |
| [`2021-09-Sushimiso_exp`](2021-09-Sushimiso_exp/analysis.md) | SushiSwap MISO Dutch Auction (found 16–17 Aug 2021 by samczsun; $0 lost, ~109k ETH at risk) | `BoringBatchable.batch()` `delegatecall` reuses `msg.value` across `commitEth()` calls; over-cap refunds amplify | samczsun (Paradigm); SushiSwap/Omakase |
| [`2021-09-ZABU_exp`](2021-09-ZABU_exp/analysis.md) | ZABU Finance farm on Avalanche (12 Sep 2021, ~$3.2M TVL; 4.5B ZABU dumped) | Fee-on-transfer SPORE credited at nominal amount; deposit/withdraw loop collapses `lpSupply`, reward-per-share explodes | SlowMist; Halborn |
| [`2021-10-Cream_2_exp`](2021-10-Cream_2_exp/analysis.md) | Cream Finance yUSD exploit (27 Oct 2021, ~$130M; Cream's 2nd 2021 hack) | Donating yCrv to the Yearn yUSD vault doubles `pricePerShare` (1.001→2.002); crYUSD collateral overvalued | C.R.E.A.M.; Rekt |
| [`2021-10-IndexedFinance_exp`](2021-10-IndexedFinance_exp/analysis.md) | Indexed Finance DEFI5/CC10 pools (14–15 Oct 2021, ~$16–36M) | `updateMinimumBalance` prices the pool off one drained token (UNI) → cheap DEFI5 mints, redeem full basket | Indexed Finance; BlockSec |
| [`2021-11-Mono_exp`](2021-11-Mono_exp/analysis.md) | MonoX Finance (30 Nov 2021, ~$31M across ETH + Polygon) | `swapExactTokenForToken(MONO, MONO)` allowed; BUY price update overwrites SELL, ratcheting MONO price | SlowMist; Beosin |
| [`2021-11-Ploutoz_exp`](2021-11-Ploutoz_exp/analysis.md) | Ploutoz Finance on BSC (23 Nov 2021, ~$365K / 330,710 BUSD PoC) | Twindex DOP/BUSD spot reserves pump DOP ~1,700× → under-collateralized borrow from bZx-fork pools | PeckShield; CoinCodeCap |
| [`2021-12-Grim_exp`](2021-12-Grim_exp/analysis.md) | Grim Finance on Fantom (18 Dec 2021, >$30M; PoC 362,770 WFTM + 11.78 anyBTC) | `depositFor()` trusts caller-supplied token; `safeTransferFrom` re-enters 5× → shares minted 5× | SlowMist; Rekt |
| [`2021-12-NerveBridge_exp`](2021-12-NerveBridge_exp/analysis.md) | Nerve Bridge on BSC (15 Nov 2021, 900 BNB ≈ $537K; PoC +39,052 BUSD) | Saddle `MetaSwap` fork: `swap` ignores LP virtual price vs `swapUnderlying` → round-trip mints fUSD | BlockSec; Halborn |
| [`2021-12-Visor_exp`](2021-12-Visor_exp/analysis.md) | Visor Finance `RewardsHypervisor` (21 Dec 2021, ~$8.2M / 8.81M VISR) | `deposit()` calls attacker `IVisor.delegateTransferERC20` → re-entrant double-mint of vVISR for 0 VISR | Optimaginating; Visor Finance |

## 2022

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2022-01-Anyswap_exp`](2022-01-Anyswap_exp/analysis.md) | Multichain/Anyswap V4 Router permit attack (19 Jan 2022, 976.86 WETH stolen / 1,889.66 WETH + 833.42 AVAX exploited) | `anySwapOutUnderlyingWithPermit` trusts caller-supplied `token`; WETH fallback makes `permit` succeed unsiged → drains user allowances | Multichain; Coinspect |
| [`2022-01-Qubit_exp`](2022-01-Qubit_exp/analysis.md) | Qubit Finance QBridge (27 Jan 2022, ~$80M; 77,162 qXETH minted free) | Unregistered `resourceID` → `tokenAddress = address(0)` whitelisted; `safeTransferFrom(0x0)` no-op → Deposit event → mint on BSC | CertiK; Rekt |
| [`2022-02-BuildF_exp`](2022-02-BuildF_exp/analysis.md) | Build Finance DAO governance takeover (10–14 Feb 2022, 1.1M BUILD + 130k METRIC + 1B BUILD minted) | Low quorum/threshold GovernorAlpha proposal replaces governance → mint keys & treasury | Build Finance; Knownsec |
| [`2022-02-Meter_exp`](2022-02-Meter_exp/analysis.md) | Meter Passport bridge (5 Feb 2022, ~$4.25M across ETH/BSC/Moonriver/Meter) | ERC-20 handler assumed wrapped-native token already transferred (no burn/lock check) → minted unbacked BNB/WETH | Meter.io; PeckShield |
| [`2022-02-Sandbox_exp`](2022-02-Sandbox_exp/analysis.md) | The Sandbox LAND burn (reported 25 Dec 2021; migrated 28 Jan 2022; griefing only) | Public `_burn(from, …)` with caller-chosen `from` — anyone can burn any owner's LAND | SlowMist |
| [`2022-02-TecraSpace_exp`](2022-02-TecraSpace_exp/analysis.md) | TecraSpace TCR burnFrom (5 Feb 2022, 639,222 USDT) | `burnFrom` allowance keys swapped (`_allowances[msg.sender][from]`) — approve the pool, burn its TCR, drain USDT | PeckShield; REKT write-up |
| [`2022-03-Agave_exp`](2022-03-Agave_exp/analysis.md) | Agave Finance on Gnosis (15 Mar 2022, ~$1.5M; $11M+ with Hundred) | Aave-v2 fork `liquidationCall` burns debtor aToken after collateral transfer; xDAI `callAfterTransfer` re-enters borrow | Knownsec; The Block |
| [`2022-03-Auctus_exp`](2022-03-Auctus_exp/analysis.md) | Auctus ACOWriter beta (28–29 Mar 2022, ~$682K USDC) | `write()` trusts attacker-supplied `acoToken` + arbitrary `exchangeAddress`/`exchangeData` low-level call | Auctus notice |
| [`2022-03-Bacon_exp`](2022-03-Bacon_exp/analysis.md) | Bacon Protocol (5 Mar 2022, ~957K USDC) | `lend()` mints bHOME before `poolLent` update; ERC-777 `tokensReceived` re-enters → bHOME at stale price | CertiK; homecoinfinance |
| [`2022-03-CompoundTusd_exp`](2022-03-CompoundTusd_exp/analysis.md) | Compound cTUSD / TrueUSD (fixed 23 Feb 2022; PoC $40M raw) | Legacy TUSD forwards to modern TUSD; `sweepToken(legacyTUSD)` passes `!= underlying` and sweeps real balance | OpenZeppelin; Coinspect |
| [`2022-03-Fantasm_exp`](2022-03-Fantasm_exp/analysis.md) | Fantasm Finance (9 Mar 2022, ~$2.62M / 1,008.5 ETH) | `mint` missing minimum-FTM check + decimal error in `calcMint` → FSM-only mint of xFTM, `collect()` drain | Fantasm Finance; CertiK |
| [`2022-03-HundredFinance_exp`](2022-03-HundredFinance_exp/analysis.md) | Hundred Finance on Gnosis (15 Mar 2022, same $11M+ day) | Compound-fork cToken calls `transfer` on hook-bearing token before state update → ERC-677 re-entry in borrow/redeem | Knownsec; The Block |
| [`2022-03-LiFi_exp`](2022-03-LiFi_exp/analysis.md) | LI.FI pre-bridge swap facet (20 Mar 2022, ~$600K / 205 ETH, 29 wallets) | Unwhitelisted `callTo`/`callData` + `approveTo` → facet calls `transferFrom` in diamond context on infinite approvals | LI.FI |
| [`2022-03-OneRing_exp`](2022-03-OneRing_exp/analysis.md) | OneRing Finance on Fantom (21 Mar 2022, 1,454,672 USDC / ~$2M total) | OShare `getSharePrice` reads live AMM reserves; 80M USDC flash loan moves price in one block | Knownsec; OneRing |
| [`2022-03-Paraluni_exp`](2022-03-Paraluni_exp/analysis.md) | Paraluni MasterChef on BSC (13 Mar 2022, ~$1.7M) | `depositByAddLiquidity` doesn't check `_tokens` match `_pid`; malicious token `transferFrom` re-enters → LP double-counted | SlowMist; Coinspect |
| [`2022-03-Revest_exp`](2022-03-Revest_exp/analysis.md) | Revest Finance FNFTs (27 Mar 2022, ~$2M: BLOCKS/ECO/RENA) | `onERC1155Received` re-enters `depositAdditionalToFNFT` before `fnftId` increments → 360k×1e18 claim for 1 token | Rekt; Revest |
| [`2022-03-Ronin_exp`](2022-03-Ronin_exp/analysis.md) | Ronin Bridge / Axie Infinity (23 Mar 2022, ~$625M: 173,600 WETH + 25.5M USDC) | 4 Sky Mavis + 1 stale Axie DAO validator key (gas-free RPC allowlist) → 5/9 forged withdrawals | Ronin/Sky Mavis; SlowMist |
| [`2022-03-TreasureDAO_exp`](2022-03-TreasureDAO_exp/analysis.md) | TreasureDAO Marketplace on Arbitrum (2–3 Mar 2022, 17 Smol Brains ≈ $1.4M) | `buyItem` prices ERC-721 as `_pricePerItem * _quantity` with `_quantity = 0` → free NFTs | SlowMist; PeckShield |
| [`2022-03-Umbrella_exp`](2022-03-Umbrella_exp/analysis.md) | Umbrella Network Polar Stream (20–21 Mar 2022, ~$700K; 9,011 + 8,727 LP) | `_withdraw` unchecked `_totalSupply - amount` / `_balances[user] - amount` underflow drains LP tokens | Umbrella; Knownsec |
| [`2022-03-RedactedCartel_exp`](2022-03-RedactedCartel_exp/analysis.md) | Redacted Cartel wxBTRFLY (disclosed 11 Jan 2022, $560k bounty; ~$6M at risk) | `transferFrom` reads sender→recipient allowance, writes sender→operator → `transferFrom(Alice, X, 0)` hijacks approval | Immunefi |
| [`2022-04-AkutarNFT_exp`](2022-04-AkutarNFT_exp/analysis.md) | Akutar NFT auction (April 2022, 11,539.5 ETH ~$34M locked) | push-refund loop DoS by reverting bidder + `refundProgress >= totalBids` unit mix-up locks `claimProjectFunds` forever | BlockSec; Halborn |
| [`2022-04-Beanstalk_exp`](2022-04-Beanstalk_exp/analysis.md) | Beanstalk Farms (17 Apr 2022, ~$182M) | $1B Aave flash loan → >67% Stalk → `emergencyCommit` self-passes malicious BIP-18 drain | Merkle Science; PeckShield |
| [`2022-04-Elephant_Money_exp`](2022-04-Elephant_Money_exp/analysis.md) | Elephant Money BSC (12 Apr 2022, $11.2M official / $22.2M incl. ELEPHANT) | Trunk `mint()` buys back ELEPHANT while `redeem()` doesn't; flash price push → mint/redeem loop | Rekt; Elephant Money; DEFIYIELD |
| [`2022-04-Gym_1_exp`](2022-04-Gym_1_exp/analysis.md) | Gym Network `LiquidityMigrationV2` (10 Apr 2022, ~1,327 WBNB ≈ $2.1M) | `migrate()` burns caller LP, mints GYMNET LP from contract's own GYMNET treasury without price check | Beosin |
| [`2022-04-Rari_exp`](2022-04-Rari_exp/analysis.md) | Rari/Fei Fuse pools (30 Apr 2022, ~$80M; 7 pools) | `CEther` `.call.value()` → `receive()` re-enters unprotected `exitMarket()` before debt booked (PoC: Pool 127 oracle mis-pricing) | Fuse; Rekt; Swivel |
| [`2022-04-Rikkei_exp`](2022-04-Rikkei_exp/analysis.md) | Rikkei Finance BSC (15 Apr 2022, ~$1.1M / 2,571–2,671 BNB) | `SimplePriceOracle.setOracleData()` has no access control → malicious feed → borrow rUSDC/rBTC/DAI/USDT/BUSD | CertiK; Knownsec; SlowMist |
| [`2022-04-Saddle_exp`](2022-04-Saddle_exp/analysis.md) | Saddle Finance sUSD metapool (30 Apr 2022, ~$11M + $3.8M whitehat) | `MetaSwapUtils` line 424 omits base virtual price → flash round-trip LP-token swap mispricing | Immunefi; Rekt |
| [`2022-04-Zeed_exp`](2022-04-Zeed_exp/analysis.md) | Zeed Finance YEED BSC (21 Apr 2022, ~$1.04M; PoC 112.4K USDT) | reward-fee handler credits full `rewardFee` to every pair → `skim` loop drains USDT | Beosin; BlockSec; ZEED |
| [`2022-04-cftoken_exp`](2022-04-cftoken_exp/analysis.md) | Creat Future CFToken BSC (11 Apr 2022, ~$1.9M / 4.2M CF) | `_transfer` helper declared `public` with no caller check → anyone moves any wallet's CF out of pair | Fairyproof; SlowMist; W3IGG |
| [`2022-04-deus_exp`](2022-04-deus_exp/analysis.md) | DEUS Finance DEI Fantom (28 Apr 2022, ~$13.4M; 2nd hack) | flash 143.2M USDC swap skews DEI/USDC pool → Muon VWAP oracle inflated → borrow 17.2M DEI on 71k collateral | Rekt; CoinDesk |
| [`2022-04-Wdoge_exp`](2022-04-Wdoge_exp/analysis.md) | Wiener DOGE Wdoge BSC (24–25 Apr 2022, ~78.6 BNB ≈ $30K) | deflationary fee burns pair's own balance on `skim()` → `sync()` → swap drains 2,978 WBNB | CertiK; Beosin |
| [`2022-05-Bayc_apecoin_exp`](2022-05-Bayc_apecoin_exp/analysis.md) | BAYC / ApeCoin airdrop (17 Mar 2022, block 14,403,948; 60,564 APE) | ERC-3156 flash loan of 5.2 vTokens from NFTX vault → redeem 5 BAYC → claim APE on transient balance | Amber Group; CryptoPotato |
| [`2022-05-FortressLoans_exp`](2022-05-FortressLoans_exp/analysis.md) | Fortress Loans BSC (8 May 2022, ~$3M: 1,048 ETH + 400K DAI) | 400k FTS quorum bought for ~$18K → Proposal 11 sets FTS CF 0→0.7 + Umbrella `Chain` oracle bypass → 100 FTS borrows pool | CertiK; Fairyproof; CryptoPotato |
| [`2022-05-HackDao_exp`](2022-05-HackDao_exp/analysis.md) | HackDao BSC (24–26 May 2022, ~$65K / 163.7 WBNB) | fee-on-transfer token extra-fee when recipient is its USDT pair → `skim` depletes WBNB pair + `sync` → drain | CertiK; jusonalien |
| [`2022-05-Novo_exp`](2022-05-Novo_exp/analysis.md) | NOVO BSC (29 May 2022, ~$83K / 278 BNB) | `transferFrom` allowance check commented out → drain 113.95M NOVO from pair → sell on distorted price | CertiK; Smart Contract Hacking |
| [`2022-06-Discover_exp`](2022-06-Discover_exp/analysis.md) | Discover / ETHpledge BSC (6 Jun 2022, ~$20–55K; 62,536 Discover) | `getprice()` reads pair's live USDT balance; flash loan shrinks it → `_swapprice` tiny → 62,536 Discover for 2,000 USD pledge | 零时科技 |
| [`2022-06-Gym_2_exp`](2022-06-Gym_2_exp/analysis.md) | Gym Network SinglePool (8 Jun 2022, 8,000,000 GYMNET ≈ $2.1M) | `depositFromOtherContract()` credits stake without `transferFrom` → fake deposit withdraws pool's GYMNET | Rekt; PeckShield |
| [`2022-06-Harmony_multisig_exp`](2022-06-Harmony_multisig_exp/analysis.md) | Harmony Horizon Bridge (23 Jun 2022, ~$100M) | 2-of-5 multisig keys compromised (submitter + confirmer) → 11 txs drain ERC20EthManager | Harmony; Rekt |
| [`2022-06-InverseFinance_exp`](2022-06-InverseFinance_exp/analysis.md) | Inverse Finance Frontier (16 Jun 2022, ~$1.26M; DOLA $5.83M) | 27,000 WBTC flash loan skews Curve tricrypto → balance-based yvCurve-3Crypto oracle 979→2,831 → borrow DOLA | BlockSec; Rekt |
| [`2022-06-Optimism_exp`](2022-06-Optimism_exp/analysis.md) | Optimism / Wintermute (5 Jun 2022, 20M OP) | Gnosis Safe proxy uninitialized on L2 → attacker `createProxy` + `setup()` front-runs recovery | Fairyproof; Rekt; The Block |
| [`2022-06-Snood_exp`](2022-06-Snood_exp/analysis.md) | Schnoodle SNOOD (18 Jun 2022, ~104 ETH) | `_getStandardAmount` truncation → `_spendAllowance` spends 0 → `transferFrom` pair balance → `sync` → swap WETH | Stryd3r; unhackedctf; Ethereum SE |
| [`2022-06-XCarnival_exp`](2022-06-XCarnival_exp/analysis.md) | XCarnival NFT lending (23 Jun 2022, 3,087 ETH ≈ $3.87M) | `pledgeAndBorrow` accepts caller-supplied xToken + order not cleared after withdraw → repeated borrow on same NFT | The Block; CoinYuppie; s3cunda |
| [`2022-07-Audius_exp`](2022-07-Audius_exp/analysis.md) | Audius Governance (23 Jul 2022, 18.56M AUDIO → 704 ETH) | proxyAdmin in slot 0 collides with `Initializable` flags → re-call `initialize()` on Governance/Staking/DelegateManager → drain treasury | Frontal; CryptoSlate; DEV |
| [`2022-07-FlippazOne_exp`](2022-07-FlippazOne_exp/analysis.md) | FlippazOne auction (5–6 Jul 2022, 5.15 ETH ≈ $7K) | `ownerWithdrawAllTo(address)` missing `onlyOwner` + auction-end check | Smart Contract Hacking; zzzuhaibmohd; bertcmiller |
| [`2022-07-LPC_exp`](2022-07-LPC_exp/analysis.md) | LPC token BSC (24 Jul 2022, ~178 BNB ≈ $45.7K) | self-transfer `_balances[sender]` debit overwritten by credit → mint 0.92× self-transfers | DeFiHackLabs |
| [`2022-07-Omni_exp`](2022-07-Omni_exp/analysis.md) | Omni Protocol NFT lending (10 Jul 2022, ~1,300 ETH ≈ $1.4M) | `onERC721Received` reentrancy in `withdrawERC721`/`liquidationERC721` → debt cleared as bad debt | BlockSec; DailyCoin |
| [`2022-07-Quixotic_exp`](2022-07-Quixotic_exp/analysis.md) | Quixotic (Optimism, 1 Jul 2022, ~$100K; refunded $145K) | `fillSellOrder` verifies seller signature only → attacker lists junk NFT and drains buyer's OP allowance | Block Magnates; CoinYuppie; Crypto Times |
| [`2022-07-SpaceGodzilla_exp`](2022-07-SpaceGodzilla_exp/analysis.md) | SpaceGodzilla BSC (2 Jul 2022, ~$25.4K) | public `swapTokensForOther()` / `swapAndLiquifyStepv1()` add contract funds to skewed pair | Numen; Smart Contract Hacking |
| [`2022-08-ANCH_exp`](2022-08-ANCH_exp/analysis.md) | ANCH Token BSC (9–11 Aug 2022, ~$10K–$20K; PoC 526 USDT) | transfer hook rewards pair 0.05% → 60× `skim(pair→pair)` compounds ANCH → drain USDT | Ancilia; CPMM-Exploiter; SlowMist |
| [`2022-08-Circle_exp1`](2022-08-Circle_exp1/analysis.md) | MakerDAO UNIV2DAIUSDC CDP 28311 (Aug 2022, ~$50.5K) | `frob` frees CDP by repaying DAI `dart` while LP `dink` collateral is worth more | DeFiHackLabs |
| [`2022-08-Circle_exp2`](2022-08-Circle_exp2/analysis.md) | MakerDAO PSM / CDP 28311 (17 Aug 2022, ~$151.67K) | pre-authorized vault authority closes CDP for free via flash loan → LP redeemed through USDC PSM | DeFiHackLabs |
| [`2022-08-DDC_exp`](2022-08-DDC_exp/analysis.md) | DDC / BananaSwapToken BSC (28 Aug 2022, ~$104.6K) | permissionless `handleDeductFee(from, feeAmount)` burns pair's DDC → `sync` → 23 DDC → 104,600 USDT | ImmuneBytes; Sayfer; QuillAudits |
| [`2022-08-EGD_Finance_exp`](2022-08-EGD_Finance_exp/analysis.md) | EGD Finance BSC (7 Aug 2022, ~$36K) | `getEGDPrice()` spot price from EGD/USDT pair → flash loan skew → `claimAllReward()` pays 36,149 USDT of EGD | BlockSec; DeFiHackLabs |
| [`2022-08-EtnProduct_exp`](2022-08-EtnProduct_exp/analysis.md) | ETN / EtnProduct BSC (2 Aug 2022, ~$3,074) | `newProduct()` seeds pool with protocol's 700k U, LP to `msg.sender`; gate self-grantable via NFT shop | DeFiHackLabs |
| [`2022-08-LuckyTiger_exp`](2022-08-LuckyTiger_exp/analysis.md) | LuckyTiger NFT (Aug 2022, +0.009 ETH/mint) | `_getRandom()` = `keccak(block.difficulty, block.timestamp) % 2` → predictable lucky refund 1.9× | Poor4ever; QuillAudits; Salus |
| [`2022-08-NomadBridge_exp`](2022-08-NomadBridge_exp/analysis.md) | Nomad Bridge (1–2 Aug 2022, ~$190M) | `committedRoot = 0x00` → `acceptableRoot(0)` true → forged `process()` claims, copycats | Coinbase; Veridise; Ancilar |
| [`2022-08-Qixi_exp`](2022-08-Qixi_exp/analysis.md) | QIXI token BSC (Aug 2022, ~6.895 WBNB) | `_basicTransfer` unchecked subtraction (v0.4) → underflow mint repays flash swap from pair | DeFiHackLabs; Poor4ever |
| [`2022-08-ReaperFarm_exp`](2022-08-ReaperFarm_exp/analysis.md) | Reaper Farm Fantom (1–2 Aug 2022, ~$1.7M) | ERC-4626 `redeem`/`withdraw` missing `msg.sender != owner` check → burn victim shares | unhackedctf; SlowMist; Reaper |
| [`2022-08-XST_exp`](2022-08-XST_exp/analysis.md) | XSTABLE XST (8 Aug 2022, ~27 WETH) | rebase "buy" hook counts `skim()` as a buy → pool-side XST inflation → 27 WETH out | DeFiHackLabs; CPMM-Exploiter; SlowMist |
| [`2022-09-BNB48MEVBot_exp`](2022-09-BNB48MEVBot_exp/analysis.md) | BNB48 MEV bot BSC (Sep 2022, ~$144K) | unauthenticated `pancakeCall` reads `token0()`/`token1()` from caller, sends `amount0`/`amount1` to attacker-chosen recipient | DeFiHackLabs |
| [`2022-09-BXH_exp`](2022-09-BXH_exp/analysis.md) | BXH staking pool BSC (Sep 2022, ~31.6K USDT net) | `getITokenBonusAmount()` reads instant `getReserves()` price → flash-loan skew → inflated USDT bonus | Supremacy; Odaily; SlowMist |
| [`2022-09-BadGuysbyRPF_exp`](2022-09-BadGuysbyRPF_exp/analysis.md) | Bad Guys by RPF NFT (Sep 2022, 400 NFTs) | `WhiteListMint(proof, chosenAmount)` has no per-wallet cap → 400 minted in one tx | DeFiHackLabs |
| [`2022-09-DPC_exp`](2022-09-DPC_exp/analysis.md) | DPC / DARK_POOL BSC (9 Sep 2022, +9.87 WBNB) | `claimStakeLp()` checkpoints `oldClaimQuota += elapsed·rate + oldClaimQuota` → doubles per call | DeFiHackLabs |
| [`2022-09-MEVbadc0de_exp`](2022-09-MEVbadc0de_exp/analysis.md) | BADCODE MEV bot ETH (27 Sep 2022, 1,101 WETH) | dYdX SoloMargin `callFunction` callback unauthenticated → approves caller → deny | Immunefi; CertiK; Rekt |
| [`2022-09-NXUSD_exp`](2022-09-NXUSD_exp/analysis.md) | NXUSD / Nereus Avalanche (6 Sep 2022, ~$371K) | naive reserve-sum LP oracle on JLP collateral → $51M flash loan inflates to $1.33B → borrow 998K NXUSD | Nereus; ImmuneBytes |
| [`2022-09-NewFreeDAO_exp`](2022-09-NewFreeDAO_exp/analysis.md) | NewFreeDAO NFD BSC (8 Sep 2022, 4,481 BNB / ~$1.25M) | reward fn pays ~8.32% of current balance, fresh contract always passes "collection time" → 50× loop | CertiK; Numen |
| [`2022-09-RADT_exp`](2022-09-RADT_exp/analysis.md) | RADT / TWN BSC (Sep 2022, ~89K USDT) | permissionless `WRAP.withdraw(from,to,amount)` empties pair's RADT → `sync()` → 78 RADT → 90K USDT | DeFiHackLabs |
| [`2022-09-ROI_exp`](2022-09-ROI_exp/analysis.md) | ROI / Ragnarok Online Invasion BSC (8 Sep 2022, ~158 BNB) | `transferOwnership()` missing `onlyOwner`; `includeInReward` leaves `_rOwned` → counterfeit 3.99M ROI | QuillAudits; ImmuneBytes |
| [`2022-09-Shadowfi_exp`](2022-09-Shadowfi_exp/analysis.md) | ShadowFi SDF BSC (2 Sep 2022, 1,078 WBNB) | public `burn()` on pair's SDF → `sync()` → 8.4 SDF buys 1,078 WBNB | CertiK; PeckShield; W3IGG |
| [`2022-09-THB_exp`](2022-09-THB_exp/analysis.md) | Thunder Brawl THB BSC (Sep 2022, ~$2K) | `claimReward()` mints NFT (`_safeMint`) before clearing win record → reenter 5× | SlowMist; DeFiHackLabs |
| [`2022-09-Yyds_exp`](2022-09-Yyds_exp/analysis.md) | YYDS consumptionReturnPool BSC (Sep 2022, ~$397,942) | `getPriceOfUSDT()` reads live pair balances → flash-swap 1.186M USDT → price 1.18M× low | SlowMist; DeFiHackLabs |
| [`2022-09-ZoomproFinance_exp`](2022-09-ZoomproFinance_exp/analysis.md) | Zoompro Finance ZOOM BSC (5 Sep 2022, ~61,160 USDT) | freely-mintable FakeUSDT quote asset donated via `batchToken()` + `sync()` inflates price | BlockSec; d1rrick |
| [`2022-10-ATK_exp`](2022-10-ATK_exp/analysis.md) | ATK (Journey of Awakening) BSC (12 Oct 2022, ~$127K) | `getPrice()` divides ATK reserve by BUSDT reserve → flash-swap leaves 3 BUSDT → 43,000× price → claim 44.1M ATK | DeFiHackLabs |
| [`2022-10-BEGO_exp`](2022-10-BEGO_exp/analysis.md) | BEGO / BGeoToken BSC (18 Oct 2022, 12.04 WBNB) | `isSigned` satisfied by empty `_r/_s/_v` → public `mint()` of 1e30 BEGO drains BEGO/WBNB pair | DeFiHackLabs |
| [`2022-10-BabySwap_exp`](2022-10-BabySwap_exp/analysis.md) | BabySwap `SwapMining` BSC (1 Oct 2022, 24,245 USDT) | `BabySmartRouter` accepts attacker-controlled factory → forged swap volume → 1.02M BABY mining rewards | BlockSec; DeFiHackLabs |
| [`2022-10-Carrot_exp`](2022-10-Carrot_exp/analysis.md) | Carrot token BSC (10 Oct 2022, ~$31,318) | `transReward(bytes)` arbitrary call → attacker owns Pool → `_isExcludedFromFee` skips allowance check in `transferFrom` | DeFiHackLabs |
| [`2022-10-EFLeverVault_exp`](2022-10-EFLeverVault_exp/analysis.md) | EFLeverVault / Earning.farm ETH (14 Oct 2022, ~480–750 ETH) | unauthenticated Balancer `receiveFlashLoan` callback deleverages vault → balance-based withdraw takes all ETH | Supremacy; SlowMist; Smart Contract Hacking |
| [`2022-10-HEALTH_exp`](2022-10-HEALTH_exp/analysis.md) | HEALTH token BSC (20 Oct 2022, 16.64 WBNB) | `_transfer` drip-burns 0.1% of pair balance per non-pair transfer + `sync()` → 1,000 self-transfers crush reserve | DeFiHackLabs; Poor4ever |
| [`2022-10-HPAY_exp`](2022-10-HPAY_exp/analysis.md) | HPAY (Hedge Pay) BSC (~17 Oct 2022, ~114.43 WBNB) | public `setToken(address)` → stake worthless SHIT, switch token to HPAY, withdraw 29.4M HPAY | DeFiHackLabs; ACai |
| [`2022-10-INUKO_exp`](2022-10-INUKO_exp/analysis.md) | INUKO / SIG Bond BSC (Oct 2022, ~$18.4K) | LP valued via live `balanceOf(pair)` → 4.46M USDT donation (skimmed back) → 50,108 INUKO bond | DeFiHackLabs |
| [`2022-10-MEVa47b_exp`](2022-10-MEVa47b_exp/analysis.md) | 0x0000…a47b1 MEV bot ETH (13 Oct 2022, 187.56 WETH) | Balancer flash loan with bot as `recipient` → unauthenticated `receiveFlashLoan` → 187.56 WETH out | Etherscan; DeFiHackLabs |
| [`2022-10-Market_exp`](2022-10-Market_exp/analysis.md) | Market.xyz / QuickSwap Lend Polygon (24 Oct 2022, ~$180–220K) | Curve LP read-only reentrancy: stale `D` / fresh `totalSupply` inflates `get_virtual_price()` collateral | QuillAudits; BlockSec; Rekt |
| [`2022-10-MulticallWithoutCheck_exp`](2022-10-MulticallWithoutCheck_exp/analysis.md) | Multicall Polygon (Oct 2022, 619.75 USDT) | public `multicallWithoutCheck()` executes arbitrary `target.call` → `USDT.transfer(attacker, …)` | DeFiHackLabs |
| [`2022-10-N00d_exp`](2022-10-N00d_exp/analysis.md) | n00d SushiBar ETH (25 Oct 2022, 20.67 WETH) | ERC-777 `tokensToSend` hook re-enters `SushiBar.enter()` before `bar` mint settles → share inflation | learnblockchain.cn; DeFiHackLabs |
| [`2022-10-OlympusDao_exp`](2022-10-OlympusDao_exp/analysis.md) | OlympusDAO BondFixedExpiryTeller ETH (21 Oct 2022, 30,437 OHM) | `redeem()` trusts caller-supplied bond token (`underlying()` → OHM, no-op `burn`) → 30,437 OHM (returned) | Tokenist; Crypto Briefing; Poor4ever |
| [`2022-10-PLTD_exp`](2022-10-PLTD_exp/analysis.md) | PLTD (Plantworld) BSC (17 Oct 2022, 24,497.86 USDT) | `_bron` = 50% of sale burned **from the pair** + `sync()` → pool RES reserve → 1 wei → drain USDT | DeFiHackLabs; Beosin |
| [`2022-10-RES_exp`](2022-10-RES_exp/analysis.md) | RES token BSC (6 Oct 2022, ~$290,671) | permissionless `thisAToB()` swaps parked RES out, burns that RES from pair + `sync()` → drains USDT (registry: RES_exp + RES_exp2) | DeFiHackLabs |
| [`2022-10-RL_exp`](2022-10-RL_exp/analysis.md) | RL (RealLand) RLLpIncentive BSC (~1–2 Oct 2022, 9,078.61 USDT) | `distributeAirdrop(user)` reads live LP balanceOf — same 26,551 LP claimed by 100 CREATE2 helpers (905K RL) | DeFiHackLabs |
| [`2022-10-RabbyWallet_SwapRouter_exp`](2022-10-RabbyWallet_SwapRouter_exp/analysis.md) | Rabby SwapRouter ETH (11 Oct 2022, ~$200K) | arbitrary external call with caller-chosen target/calldata → `transferFrom` on users' router approvals | Neptune Mutual; Revoke.cash |
| [`2022-10-TeamFinance_exp`](2022-10-TeamFinance_exp/analysis.md) | Team Finance ETH (27 Oct 2022, ~$15.8M) | `migrate()` with attacker-chosen `pair` + skewed V3 price burns others' locked V2 LP; leftover = profit | SlowMist; PeckShield; Lossless |
| [`2022-10-Templedao_exp`](2022-10-Templedao_exp/analysis.md) | TempleDAO StaxLPStaking ETH (11 Oct 2022, ~$2.3M) | `migrateStake()` has no access control and trusts attacker `oldStaking` → 321,154 xLP drained | Rekt; Cointelegraph; iTokenly |
| [`2022-10-TransitSwap_exp`](2022-10-TransitSwap_exp/analysis.md) | Transit Swap BSC/ETH (1–2 Oct 2022, ~$21M) | router forwards user calldata to `ClaimTokens.claimTokens()` → arbitrary `transferFrom` on approvals | SlowMist; Rekt |
| [`2022-10-ULME_exp`](2022-10-ULME_exp/analysis.md) | ULME (UniverseGoldMountain) BSC (24–25 Oct 2022, 250,818 USDT) | permissionless `buyMiner()` spends anyone's pre-approved USDT via `transferFrom(user, …)` (registry: ULME_exp + ULME_exp2) | DeFiHackLabs |
| [`2022-10-Uerii_exp`](2022-10-Uerii_exp/analysis.md) | UERII token ETH (17 Oct 2022, ~$2,500) | public `mint()` mints 1e17 raw (100B tokens, 6 dec) → 1.8552 WETH | DeFiHackLabs |
| [`2022-10-VTF_exp`](2022-10-VTF_exp/analysis.md) | VTF (Victor the Fortune) BSC (27 Oct 2022, 58,419 USDT) | permissionless `updateUserBalance()` 1%/day accrual hopped through 400 CREATE2 helpers → 2,800× mint | DeFiHackLabs |
| [`2022-10-XaveFinance_exp`](2022-10-XaveFinance_exp/analysis.md) | Xave Finance ETH (8 Oct 2022, 100T RNBW minted; $635 realized) | SafeSnap Reality `DaoModule` at insecure defaults (1 s timeout, 0 bond) → instant self-answered proposal → `mint()` | SlowMist; BlockUnderFire |
| [`2022-11-AUR_exp`](2022-11-AUR_exp/analysis.md) | Aurum Finance AUR BSC (22 Nov 2022, 49.85 BNB) | unprotected `changeRewardPerNode()` sets node reward to pool balance → claim → swap 49.85 BNB | DeFiHackLabs; Ancilia |
| [`2022-11-Annex_exp`](2022-11-Annex_exp/analysis.md) | Annex Finance `Liquidator` BSC (~18 Nov 2022, 7.2224 WBNB) | unauthenticated flash-swap callback, untrusted `sender` + attacker pair → self-approve/transfer | DeFiHackLabs; Ancilia |
| [`2022-11-BDEX_exp`](2022-11-BDEX_exp/analysis.md) | BDEX / Bvaults BSC (4 Nov 2022, 16.22 WBNB) | public slippage-free `convertDustToEarned()` sandwiched in BDEX/WBNB weighted pair | DeFiHackLabs |
| [`2022-11-BrahTOPG_exp`](2022-11-BrahTOPG_exp/analysis.md) | Brahma Finance Zapper ETH (Nov 2022, 79,679.66 USDC) | `swapTarget.call(callData)` arbitrary call drains approver's max USDC allowance | DeFiHackLabs |
| [`2022-11-DFX_exp`](2022-11-DFX_exp/analysis.md) | DFX Finance ETH (10 Nov 2022, ~170,669.64 USDC; ~$4M total) | `flash()` missing `nonReentrant` → re-enter `deposit()` on deflated balances → 1.285× LP mint | DeFiHackLabs; SlowMist; PeckShield |
| [`2022-11-Kashi_exp`](2022-11-Kashi_exp/analysis.md) | Abracadabra / Kashi Cauldron ETH (8 Nov 2022, ~99,017.79 MIM) | `borrow()` at stale cached rate, `liquidate()` refreshes oracle → profitable self-liquidation at 12.5% bonus | DeFiHackLabs |
| [`2022-11-MBC_ZZSH_exp`](2022-11-MBC_ZZSH_exp/analysis.md) | MBC / ZZSH BSC (~29 Nov 2022, 5,930.68 USDT) | public `swapAndLiquifyStepv1()` stuffs pair with protocol's own fee USDT → buy/stuff/sell | DeFiHackLabs |
| [`2022-11-MEV_0ad8_exp`](2022-11-MEV_0ad8_exp/analysis.md) | MEV bot `0x0AD8…afd4` ETH (~9 Nov 2022, 91,638.11 USDC) | selector `0x090f88ca` arbitrary call → `USDC.transferFrom(victim, …)` on standing approval | DeFiHackLabs |
| [`2022-11-MooCAKECTX_exp`](2022-11-MooCAKECTX_exp/analysis.md) | Beefy Moo CAKE CTX BSC (7 Nov 2022, 29,913.7 CAKE) | permissionless `harvest()` + `isContract` constructor bypass → deposit/harvest/withdraw sandwich | DeFiHackLabs |
| [`2022-11-NUM_exp`](2022-11-NUM_exp/analysis.md) | Multichain Anyswap router NUM ETH (Nov 2022, 13,822.28 USDC this tx; ~$3M+) | `permit()` on token without permit = no-op → forged sig → `transferFrom` of approver's NUM | DeFiHackLabs; BlockSec |
| [`2022-11-Polynomial_exp`](2022-11-Polynomial_exp/analysis.md) | Polynomial Protocol Zapper Optimism (Nov–Dec 2022, 209.17 USDC) | `swapTarget.call{value}(swapData)` arbitrary call → `transferFrom` of 5 approved users | DeFiHackLabs |
| [`2022-11-SDAO_exp`](2022-11-SDAO_exp/analysis.md) | sDAO BSC (21 Nov 2022, 13,162 USDT) | permissionless `withdrawTeam()` wipes LP divisor + 7% hook pumps `totalStakeReward` → 3.7M SDAO mint | DeFiHackLabs |
| [`2022-11-SEAMAN_exp`](2022-11-SEAMAN_exp/analysis.md) | SEAMAN BSC (28 Nov 2022, 7,781.78 USDT) | 1-wei transfer to pair forces `SEAMAN→USDT→GVC` tax-swap → pumps thin GVC pool | DeFiHackLabs |
| [`2022-11-SheepFarm_exp`](2022-11-SheepFarm_exp/analysis.md) | SheepFarm BSC (15 Nov 2022, 3.0556 BNB PoC; ~$80K) | `register()` never sets `timestamp` → 20 free gems per call, loopable (registry: SheepFarm_exp + SheepFarm2_exp) | DeFiHackLabs |
| [`2022-11-UEarnPool_exp`](2022-11-UEarnPool_exp/analysis.md) | UEarnPool BSC (Nov 2022, ~$2.24M siphoned; 16,265.90 USDT net) | one 2.4M stake propagates `teamAmount` to 20 uplines → 17× 162,000 USDT `claimTeamReward()` | DeFiHackLabs |
| [`2022-12-AES_exp`](2022-12-AES_exp/analysis.md) | AES/AEST BSC (7 Dec 2022, 61,608 USDT) | public `distributeFee()` pays 6× `swapFeeTotal` via `super._transfer(pair, …)` bypassing AMM + `skim(pair)` loop | DeFiHackLabs |
| [`2022-12-APC_exp`](2022-12-APC_exp/analysis.md) | ArenaPlay APC BSC (~1–2 Dec 2022, 7,626.99 USDT PoC) | internal `swap()` prices APC↔MUSD off spot AMM `getAmountOut` — flash pump/dump | DeFiHackLabs; BlockSec |
| [`2022-12-BBOX_exp`](2022-12-BBOX_exp/analysis.md) | BBOX BSC (4–5 Dec 2022, 38.44 WBNB) | fee engine burns BBOX out of the pair and calls `pair.sync()` on a plain transfer | DeFiHackLabs |
| [`2022-12-BGLD_exp`](2022-12-BGLD_exp/analysis.md) | BlackGold BGLD BSC (12 Dec 2022, 18,063 USDT + 8.8 WBNB) | `migrate()` debits 10/11 v1 but credits full v2 +10% → unbacked mint + `skim`/`sync` | DeFiHackLabs; BlockSec |
| [`2022-12-DFS_exp`](2022-12-DFS_exp/analysis.md) | DFS BSC (30 Dec 2022, 1,452 USDT) | `_transfer` skips sender debit when fee branch skipped → `pair.skim(pair)` doubles excess | DeFiHackLabs |
| [`2022-12-Defrost_exp`](2022-12-Defrost_exp/analysis.md) | Defrost Finance `lendingSwitchErc20` AVAX (23 Dec 2022, 173,635.82 USDC) | unguarded ERC-3156 `flashLoan` callback → 9.49× inflated vault shares | DeFiHackLabs |
| [`2022-12-ElasticSwap_exp`](2022-12-ElasticSwap_exp/analysis.md) | ElasticSwap AVAX (Dec 2022, 187,460.63 USDC.e; ETH orig. ~$850K) | `removeLiquidity` clamps internal quote reserve to 2 wei → swap prices off zeroed reserve | DeFiHackLabs |
| [`2022-12-FPR_exp`](2022-12-FPR_exp/analysis.md) | FPR BSC (14–15 Dec 2022, 28,094.70 USDT) | public `setAdmin()` + admin `remaining()` sweeps 4 distributors + LP | DeFiHackLabs |
| [`2022-12-JAY_exp`](2022-12-JAY_exp/analysis.md) | JAY JayPeggers ETH (29 Dec 2022, ~15.32 ETH) | `buyJay()` calls `transferFrom` on attacker-supplied "ERC721" → reenter `sell()` before `_mint` | DeFiHackLabs |
| [`2022-12-Lodestar_exp`](2022-12-Lodestar_exp/analysis.md) | Lodestar Finance ARB (10 Dec 2022, ~$6.5M) | `GlpDepositor.donate()` inflates ERC-4626 `PlvGlpToken` price to 1.83 GLP → over-borrow | DeFiHackLabs; SlowMist |
| [`2022-12-MEVbot_0x28d9_exp`](2022-12-MEVbot_0x28d9_exp/analysis.md) | MEV bot `0x28d9` ETH (11 Dec 2022, 2,670.98 USDC) | DODO flash-loan callback hijack with attacker-controlled `assetTo` + `data` | DeFiHackLabs |
| [`2022-12-MUMUG_exp`](2022-12-MUMUG_exp/analysis.md) | MUBank / MUMUG AVAX (9 Dec 2022, 48,670.71 USDC.e) | `mu_bond()` prices off spot Trader Joe reserves → flash-swap craters MU price | DeFiHackLabs |
| [`2022-12-Nmbplatform_exp`](2022-12-Nmbplatform_exp/analysis.md) | Nimbus Platform BSC (Dec 2022, ~$370K; 323.57 WBNB PoC) | reward oracle reads spot NIMB pool; 59k WBNB dump → 49,920× → 10.97M GNIMB payout | DeFiHackLabs; SlowMist |
| [`2022-12-NovaExchange_exp`](2022-12-NovaExchange_exp/analysis.md) | Nova Exchange BSC (~9 Dec 2022, 10B NOVA minted) | `onlyOwner` `rewardHolders()` unlimited mint backdoor (rug-pull) | DeFiHackLabs; Beosin |
| [`2022-12-Overnight_exp`](2022-12-Overnight_exp/analysis.md) | Overnight Finance USD+ AVAX (2 Dec 2022, +144,303 USDC PoC; ~$1.6M real) | `redeem()` NAV from spot Synapse nUSD pool composition — imbalanced add/remove | DeFiHackLabs |
| [`2022-12-RFB_exp`](2022-12-RFB_exp/analysis.md) | RFB (Roast Football) BSC (~5 Dec 2022, +12.17 WBNB PoC) | `randMod` uses attacker-controlled pair balance → brute-force 1-in-10 ETH jackpot | DeFiHackLabs; BlockSec |
| [`2022-12-Rubic_exp`](2022-12-Rubic_exp/analysis.md) | Rubic Exchange ETH (25 Dec 2022, 1,475,491.81 USDC) | `routerCallNative()` whitelist includes USDC → `transferFrom` on 26 users' approvals | DeFiHackLabs |
| [`2022-12-TIFI_exp`](2022-12-TIFI_exp/analysis.md) | TiFi Finance BSC (9 Dec 2022, 87.14 WBNB; ~$722K reported total) | `GetPrice` reads thin 0.64 WBNB/BUSD spot pool → 77× collateral over-valuation | DeFiHackLabs; PeckShield |

## 2023

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2023-01-BEVO_exp`](2023-01-BEVO_exp/analysis.md) | BEVO BSC (Jan 2023, 144 BNB) | reflective `deliver()` inflates pair's reported balance → `skim()` phantom excess → dump | DeFiHackLabs |
| [`2023-01-BRA_exp`](2023-01-BRA_exp/analysis.md) | BRA BSC (10 Jan 2023, ~819 BNB across 2 txs) | `_transfer` charges buy+sell tax to the pair, no `sync()` → repeatable `skim()` surplus | DeFiHackLabs |
| [`2023-01-GDS_exp`](2023-01-GDS_exp/analysis.md) | GDS BSC (Jan 2023, ~207,248.32 USDT) | `pureUsdtToToken` spot oracle inflated 92× → 100 `ClaimReward` clones | DeFiHackLabs |
| [`2023-01-Midas_exp`](2023-01-Midas_exp/analysis.md) | Midas Capital Polygon (Jan 2023, ~$6.6M) | reentrancy on Curve `get_virtual_price()` → stMATIC collateral 10× | DeFiHackLabs |
| [`2023-01-OmniEstate_exp`](2023-01-OmniEstate_exp/analysis.md) | OmniEstate BSC (Jan 2023, +0.12 WBNB/iter) | stale `total_percent` storage + `end_date` 0 → 1-wei stake claims 6,000 ORT | DeFiHackLabs |
| [`2023-01-QTN_exp`](2023-01-QTN_exp/analysis.md) | QUATERNION (QTN) ETH (17 Jan 2023, ~0.131 WETH) | `rebasePlus()` on pair-sourced transfers inflates `_gonsPerFragment` balances ×40 | DeFiHackLabs |
| [`2023-01-RoeFinance_exp`](2023-01-RoeFinance_exp/analysis.md) | ROE Finance ETH (11 Jan 2023, 64,121.35 USDC) | Uni-V2 LP token listed as collateral + spot oracle → 50× deposit/borrow loop | DeFiHackLabs |
| [`2023-01-SHOCO_exp`](2023-01-SHOCO_exp/analysis.md) | SHOCO ETH (19 Jan 2023, 4.301835 WETH) | `deliver()` inflates pair's effective balance ~100,000× without `sync()` | DeFiHackLabs |
| [`2023-01-TINU_exp`](2023-01-TINU_exp/analysis.md) | TomInu (TINU) ETH (Jan 2023, +22.13 WETH) | `deliver()` → `skim()` → `deliver()` → `swap` out the whole WETH reserve | DeFiHackLabs |
| [`2023-01-ThoreumFinance_exp`](2023-01-ThoreumFinance_exp/analysis.md) | Thoreum Finance BSC (Jan 2023, 6.11 WBNB this tx; ~2,000 BNB total) | `transfer(self, balance)` credits self dividend → ~×1.7 compounding | DeFiHackLabs |
| [`2023-01-UFDao_exp`](2023-01-UFDao_exp/analysis.md) | UF DAO / UFT BSC (11 Jan 2023, ~90,070.59 USDC) | LP supply 6.8 UFT vs ~90K USDC treasury; `buyPublicOffer` mints 1:1 | DeFiHackLabs |
| [`2023-01-Upswing_exp`](2023-01-Upswing_exp/analysis.md) | Upswing (UPS) ETH (Jan 2023, ~22 ETH live) | farms `sellPressure`, then 0-value self-transfer burns pair UPS + `sync()` | DeFiHackLabs |
| [`2023-02-BonqDAO_exp`](2023-02-BonqDAO_exp/analysis.md) | BonqDAO / AllianceBlock Polygon (2 Feb 2023, ~$88M) | 10-TRB TellorFlex `submitValue` sets wALBT $5e9 then $1e-7 → mint BEUR, liquidate 33 troves | DeFiHackLabs; BlockSec |
| [`2023-02-CowSwap_exp`](2023-02-CowSwap_exp/analysis.md) | CowSwap `SwapGuard` ETH (7 Feb 2023, 114,824.89 DAI) | `envelope()` arbitrary call + caller-controlled `tokenPrices=0`, `allowedLoss=max` bypass | DeFiHackLabs |
| [`2023-02-DYNA_exp`](2023-02-DYNA_exp/analysis.md) | DYNA (Dynamic) BSC (1 Mar 2023, 65.44 WBNB) | follow-up `deposit` inflates principal without advancing `lastProcessAt` → 200× interest | DeFiHackLabs |
| [`2023-02-Dexible_exp`](2023-02-Dexible_exp/analysis.md) | Dexible ETH (17 Feb 2023, ~$1.5M / 1.79M TRU) | `selfSwap` arbitrary `router.call(routerData)` → `transferFrom` via victim approvals | DeFiHackLabs |
| [`2023-02-EFVault_exp`](2023-02-EFVault_exp/analysis.md) | EFVault / ENF ETH (27 Feb 2023, 3,436,919.31 USDC) | `assetsPerShare()` mis-set `assetDecimal = 5e12` → ~5M× over-payout in `redeem()` | DeFiHackLabs |
| [`2023-02-FDP_exp`](2023-02-FDP_exp/analysis.md) | FDP (FireDrake) BSC (Feb 2023, ~16.18 WBNB) | reflective `deliver()` inflates pair balance 222× → direct `swap` drains WBNB | DeFiHackLabs |
| [`2023-02-LaunchZone_exp`](2023-02-LaunchZone_exp/analysis.md) | LaunchZone (LZ) BSC (27 Feb 2023, +88,849.89 BUSD) | unverified `swapXImp.swapX` spends victim allowance through thin BiSwap pool | DeFiHackLabs |
| [`2023-02-Orion_exp`](2023-02-Orion_exp/analysis.md) | Orion Protocol ETH (2 Feb 2023, ~2.84M USDT) | malicious token `transfer` reenters `depositAsset` mid-swap → ledger double-credit | DeFiHackLabs |
| [`2023-02-Platypus_exp`](2023-02-Platypus_exp/analysis.md) | Platypus Finance AVAX (16 Feb 2023, ~$8.5M) | `_getLPUnitPrice` uses `liability` not `cash`; borrow 41.79M USP then withdraw collateral | DeFiHackLabs; PeckShield |
| [`2023-02-RevertFinance_exp`](2023-02-RevertFinance_exp/analysis.md) | Revert Finance `V3Utils` ETH (Feb 2023, 19,805.58 USDC) | unvalidated `swapData` → `swapRouter = USDC` spends 2 users' approvals | DeFiHackLabs |
| [`2023-02-Sheep_exp`](2023-02-Sheep_exp/analysis.md) | SHEEP BSC (Feb 2023, ~16.394 WBNB) | `burn()` t-space/r-space mismatch → ~280 burns inflate pair → `sync()` breaks `k` | DeFiHackLabs |
| [`2023-02-Starlink_exp`](2023-02-Starlink_exp/analysis.md) | Starlink BSC (Feb 2023, 38.3598 WBNB) | reflective token fee accounting vs `skim`/`sync` reserve drain | DeFiHackLabs |
| [`2023-02-SwapX_exp`](2023-02-SwapX_exp/analysis.md) | SwapX BSC (Feb 2023, ~119,481 BUSD drained) | unverified `swapX` spends third-party `payer` allowance; 386.60 WBNB profit | DeFiHackLabs |
| [`2023-02-USDs_exp`](2023-02-USDs_exp/analysis.md) | Sperax USDs ARB (Feb 2023, supply inflation) | `isContract`-keyed rebase flip inflates 11 USDs to ~9.8e9 | DeFiHackLabs |
| [`2023-02-dForce_exp`](2023-02-dForce_exp/analysis.md) | dForce ARB (9 Feb 2023, ~$3.65M / 1,217.87 WETH) | read-only reentrancy on Curve `get_virtual_price()` → liquidation at ~5× under-valued collateral | DeFiHackLabs |
| [`2023-03-BIGFI_exp`](2023-03-BIGFI_exp/analysis.md) | BIGFI BSC (Mar 2023, 30,306.10 USDT) | `burn()` leaves `_rTotal` → rate explodes → pair balance 1 wei → `sync()` | DeFiHackLabs |
| [`2023-03-DBW_exp`](2023-03-DBW_exp/analysis.md) | DBW Finance BSC (24 Mar 2023, +21,699.52 USDT) | dividend by LP share, no per-identity limit → 18 clones re-pledge the same LP | DeFiHackLabs |
| [`2023-03-DKP_exp`](2023-03-DKP_exp/analysis.md) | DKP Exchange BSC (8 Mar 2023, +80,512.62 USDT) | `exchange()` prices off spot USDT/DKP reserves → flash-loan drain | DeFiHackLabs |
| [`2023-03-Euler_exp`](2023-03-Euler_exp/analysis.md) | Euler Finance ETH (13 Mar 2023, ~$197M) | `donateToReserves()` + self-liquidation on corrupted collateral accounting | DeFiHackLabs |
| [`2023-03-Paraspace_exp`](2023-03-Paraspace_exp/analysis.md) | ParaSpace ETH (17 Mar 2023, 2,906.39 WETH + 45,459.28 pcAPE) | cAPE (ApeCoin staking) collateral valued live + no withdrawal timelock (registry: paraspace_exp + Paraspace_exp_2) | DeFiHackLabs |
| [`2023-03-Phoenix_exp`](2023-03-Phoenix_exp/analysis.md) | Phoenix (PHX) Polygon (Mar 2023, ~$1M+; 10,131.59 USDC PoC) | unauthenticated `delegateCallSwap(bytes)` drains proxy's WETH | DeFiHackLabs |
| [`2023-03-Thena_exp`](2023-03-Thena_exp/analysis.md) | Thena RewardPool BSC (27 Mar 2023, 10,197.90 BUSD; ~$5M live) | `unstake(claim=true)` pays before clearing ledger, no `nonReentrant` → double payout | DeFiHackLabs |
| [`2023-03-poolz_exp`](2023-03-poolz_exp/analysis.md) | Poolz Finance BSC (15 Mar 2023, ~$390K; 51.858 WBNB PoC) | `getArraySum` overflow in Solidity 0.6.12 → 1-wei deposit, full vesting pools | DeFiHackLabs |
| [`2023-03-safeMoon_exp`](2023-03-safeMoon_exp/analysis.md) | SafeMoon BSC (Mar 2023, 27,463.85 WBNB ≈$8.9M) | unprotected `burn(from, amount)` burns pair's SFM → `sync()` → drain WBNB | DeFiHackLabs |
| [`2023-04-0vix_exp`](2023-04-0vix_exp/analysis.md) | 0VIX Protocol Polygon (28 Apr 2023, ~$2.0M) | `vGHST.convertVGHST()` balance-derived oracle inflated by GHST donation → self-liquidation | DeFiHackLabs |
| [`2023-04-Allbridge_exp`](2023-04-Allbridge_exp/analysis.md) | Allbridge BSC (1 Apr 2023, 549,874.39 BUSD) | StableSwap LP minted balanced, withdrawn imbalanced via `Bridge.swap` vUSD push | DeFiHackLabs |
| [`2023-04-Allbridge_exp2`](2023-04-Allbridge_exp2/analysis.md) | Allbridge Core BSC (1 Apr 2023, 549,889.57 BUSD) | `Pool.withdraw()` subtracts same `amountSP` from both tokenBalance and vUsdBalance | DeFiHackLabs |
| [`2023-04-Axioma_exp`](2023-04-Axioma_exp/analysis.md) | Axioma (AXT) BSC (23 Apr 2023, 20.83 WBNB; ~$640K total) | stale presale rate (300 AXT/BNB) vs live AMM price → arbitrage | DeFiHackLabs |
| [`2023-04-HundredFinance_2_exp`](2023-04-HundredFinance_2_exp/analysis.md) | Hundred Finance Optimism (15 Apr 2023, ~$7.4M) | empty-market exchange-rate inflation via 500 WBTC donation | DeFiHackLabs |
| [`2023-04-MetaPoint_exp`](2023-04-MetaPoint_exp/analysis.md) | MetaPoint BSC (11 Apr 2023, 83.95 WBNB ≈$24K; ~$166K total) | public no-arg `approve()` on user-wallet contracts sets caller as spender | DeFiHackLabs |
| [`2023-04-OLIFE_exp`](2023-04-OLIFE_exp/analysis.md) | OceanLife (OLIFE) BSC (19 Apr 2023, 32.286 WBNB) | permissionless `deliver()` collapses reflection rate → pair balance explodes | DeFiHackLabs |
| [`2023-04-Paribus_exp`](2023-04-Paribus_exp/analysis.md) | Paribus Finance Arbitrum (11 Apr 2023, ~$0.79M; 35.23 WETH PoC) | `redeemFresh` CEI violation → cross-market reentrancy via ETH receive | DeFiHackLabs |
| [`2023-04-Sentiment_exp`](2023-04-Sentiment_exp/analysis.md) | Sentiment Arbitrum (4 Apr 2023, ~$1.0M) | Balancer read-only reentrancy inflates `WeightedBalancerLPOracle.getPrice()` 16.1× | DeFiHackLabs |
| [`2023-04-Sushi_Router_exp`](2023-04-Sushi_Router_exp/analysis.md) | Sushi RouteProcessor2 ETH (9 Apr 2023, ~$3.3M; 100 WETH PoC) | attacker-supplied pool address + unvalidated `uniswapV3SwapCallback` drains approvals | DeFiHackLabs |
| [`2023-04-Swapos_exp`](2023-04-Swapos_exp/analysis.md) | Swapos V2 Pair ETH (16 Apr 2023, 142,658.16 SWP) | `swap()` k-invariant scale mismatch (10000 vs 1000²) → 99%-reserve drain for 10 wei | DeFiHackLabs |
| [`2023-04-YearnFinance_exp`](2023-04-YearnFinance_exp/analysis.md) | Yearn / iEarn yUSDT ETH (13 Apr 2023, ~$11.5M gross; ~$5.1M net) | manipulable APR oracle routes to bZx + `bZxiUSDC` donation inflates share price | DeFiHackLabs |
| [`2023-04-silo_finance_exp`](2023-04-silo_finance_exp/analysis.md) | Silo Finance ETH (27 Apr 2023, 450,000 XAI) | donation inflates `rcomp` in an empty market → dust collateral valued ~6.55e27 | DeFiHackLabs |
| [`2023-05-BabyDogeCoin_exp`](2023-05-BabyDogeCoin_exp/analysis.md) | BabyDoge FarmZAP BSC (28 May 2023, 428.36 WBNB; ~$7.5M total) | caller-controlled `farm` in `buyTokensAndDepositOnBehalf` + max allowance drains swapped tokens | DeFiHackLabs |
| [`2023-05-Bitpaidio_exp`](2023-05-Bitpaidio_exp/analysis.md) | Bitpaidio Staking BSC (May 2023, +10,417.70 BTP; ~$30K) | reinvest branch reuses stale `end_time` → instant withdraw with 5% ROI | DeFiHackLabs |
| [`2023-05-CS_exp`](2023-05-CS_exp/analysis.md) | CS Token BSC (May 2023, 684,175.11 BSC-USD) | stale `sellAmount` + transfer-triggered pool burn via `sync()` | DeFiHackLabs |
| [`2023-05-DEI_exp`](2023-05-DEI_exp/analysis.md) | DEI Stablecoin Arbitrum (6 May 2023, 5,047,470.47 USDC) | `burnFrom()` grants caller infinite allowance → pair `sync()` + drain | DeFiHackLabs |
| [`2023-05-ERC20TokenBank_exp`](2023-05-ERC20TokenBank_exp/analysis.md) | ERC20TokenBank / ExchangeBetweenPools ETH (May 2023, 111,500.39 USDC) | permissionless `doExchange()` swaps bank funds at `min_dy = 0` | DeFiHackLabs |
| [`2023-05-FAPEN_exp`](2023-05-FAPEN_exp/analysis.md) | FAPEN (Father Pepe Inu) BSC (29 May 2023, 2.0423 WBNB ≈$600) | public `unstake()` with no ledger drains contract fee balance | DeFiHackLabs |
| [`2023-05-GPT_exp`](2023-05-GPT_exp/analysis.md) | GPT Token BSC (24 May 2023, +19,989.31 BUSD) | transfer hook `removeLiquidity`s own LP + `skim()` → pool drain | DeFiHackLabs |
| [`2023-05-HODLCapital_exp`](2023-05-HODLCapital_exp/analysis.md) | HODL Capital ETH (19 May 2023, +2.3436 ETH) | `deliver()` shrinks `_rTotal` → pair balance desync → deliver/skim loop | DeFiHackLabs |
| [`2023-05-Jimbo_exp`](2023-05-Jimbo_exp/analysis.md) | Jimbo Protocol Arbitrum (28 May 2023, +359.16 WETH ≈$639K) | permissionless LB `shift()` with ceiling-bin liquidity → floor-price decoupling | DeFiHackLabs |
| [`2023-05-LFI_exp`](2023-05-LFI_exp/analysis.md) | LFI / VLFI Polygon (May 2023, ~$36,000 LFI) | `cleanUserMapping()` zeroes `rewardDebt` → 200× reward re-claim ping-pong | DeFiHackLabs |
| [`2023-05-LW_exp`](2023-05-LW_exp/analysis.md) | LW (GGGTOKEN) BSC (12 May 2023, +83,476.06 USDT; ~$50K live) | spot-price `getTokenPrice()` manipulated → treasury buyback loop drained | DeFiHackLabs |
| [`2023-05-Level_exp`](2023-05-Level_exp/analysis.md) | Level Finance BSC (1 May 2023, 205,105.54 LVL ≈$1M) | `claimMultiple()` no duplicate check → epoch 13 × 2,000 | DeFiHackLabs |
| [`2023-05-LocalTrader2_exp`](2023-05-LocalTrader2_exp/analysis.md) | LocalTrader2 (LCT) BSC (23 May 2023, 383.24 WBNB ≈$110K) | unprotected oracle setters → price = 1 wei → drain exchange inventory | DeFiHackLabs |
| [`2023-05-LocalTrader_exp`](2023-05-LocalTrader_exp/analysis.md) | LocalTraders (LCT) BSC (23 May 2023, ~383.24 WBNB ≈$120K) | unprotected re-initializer `storeConstructor` + `setPrice` on oracle proxy | DeFiHackLabs |
| [`2023-05-Melo_exp`](2023-05-Melo_exp/analysis.md) | Melo (MEL) BSC (5 May 2023, +90,488.68 USDT) | public `mint(address,uint256,string)` with no minter check | DeFiHackLabs |
| [`2023-05-MultiChainCapital_exp`](2023-05-MultiChainCapital_exp/analysis.md) | Multi-Chain Capital ETH (9 May 2023, +10.22 WETH) | `deliver()` rate inflation + `skim()` surplus harvest | DeFiHackLabs |
| [`2023-05-NOON_exp`](2023-05-NOON_exp/analysis.md) | NOON (NO) ETH (29 May 2023, 1.13645 WETH) | public `_transfer()` with no allowance → pair reserve gutted via `sync()` | DeFiHackLabs |
| [`2023-05-NeverFall_exp`](2023-05-NeverFall_exp/analysis.md) | NeverFall (NF) BSC (2 May 2023, +74,250.89 USDT) | `sell()` burns LP sized off manipulable live pool NF reserve | DeFiHackLabs |
| [`2023-05-SELLC02_exp`](2023-05-SELLC02_exp/analysis.md) | SELLC / QIQI StakingRewards BSC (May 2023, +1,983.33 QIQI) | `claim()` spot price with attacker-chosen `token1` → fake pair | DeFiHackLabs |
| [`2023-05-SELLC_exp`](2023-05-SELLC_exp/analysis.md) | SELLC / StakingRewards BSC (May 2023, +329.58 WBNB ≈$95K) | `addLiquidity()` allow-lists any token; `sell()` pays LP on fake pair | DeFiHackLabs |
| [`2023-05-SNK_exp`](2023-05-SNK_exp/analysis.md) | SNK Miner BSC (May 2023, 9,845.81 SNK ≈24,008 BUSD) | referral reward × instantaneous child balance → JIT child stake | DeFiHackLabs |
| [`2023-05-SellToken_exp`](2023-05-SellToken_exp/analysis.md) | SellToken BSC (May 2023, +3.11 WBNB per cycle) | "short" priced from `getAmountsOut()` spot → pump/open/dump/close | DeFiHackLabs |
| [`2023-05-landNFT_exp`](2023-05-landNFT_exp/analysis.md) | Goldseed landNFT BSC (15 May 2023, 200 NFTs ≈149,616 BUSD) | public `Miner.mint` forwarder into `onlyMiner` `landNFT.mint` | DeFiHackLabs |
| [`2023-06-ARA_exp`](2023-06-ARA_exp/analysis.md) | ARA BSC (18 Jun 2023, +124,914.92 BUSDT) | permissionless `swapExactInputSingle` onBehalfOf + `minOut=0` sandwich | DeFiHackLabs |
| [`2023-06-BUNN_exp`](2023-06-BUNN_exp/analysis.md) | Bunny Protocol (BUNN) BSC (22 Jun 2023, 52 WBNB) | reflection `deliver()` inflates pair balance, spoofs AMM `k`-check | DeFiHackLabs |
| [`2023-06-BabyDogeCoin02_exp`](2023-06-BabyDogeCoin02_exp/analysis.md) | BabyDogeCoin (variant 2) BSC (21 Jun 2023, +441.91 WBNB) | sandwich of `swapAndLiquify` with `amountOutMin = 0` | DeFiHackLabs |
| [`2023-06-Biswap_exp`](2023-06-Biswap_exp/analysis.md) | Biswap V3Migrator BSC (30 Jun 2023, ~$72K) | `migrate()` pulls `transferFrom(recipient)` with no auth check | DeFiHackLabs |
| [`2023-06-CFC_exp`](2023-06-CFC_exp/analysis.md) | CFC BSC (Jun 2023, +6,124.40 USDT) | sell hook mutates pair reserve + `sync()` → `skim()` drain | DeFiHackLabs |
| [`2023-06-Cellframe_exp`](2023-06-Cellframe_exp/analysis.md) | Cellframe Network BSC (1 Jun 2023, +245.42 WBNB) | `LpMigration.migrate()` prices new CELL off live pool ratio | DeFiHackLabs |
| [`2023-06-CompounderFinance_exp`](2023-06-CompounderFinance_exp/analysis.md) | Compounder Finance ETH (Jun 2023, ~$27.17M; +27,136.84 DAI PoC) | vault share price via Curve `get_virtual_price()` manipulation | DeFiHackLabs |
| [`2023-06-Contract_0x7657_exp`](2023-06-Contract_0x7657_exp/analysis.md) | Contract 0x7657… ETH (19 Jun 2023, 20,000.01 USDT; ~$1,300 real) | public selector drains standing USDT approvals | DeFiHackLabs |
| [`2023-06-DDCoin_exp`](2023-06-DDCoin_exp/analysis.md) | DDCoin Marketplace BSC (1 Jun 2023, +126,409.24 BUSDT ≈$300K) | `sellItem()` approves + transfers → double-pay via `transferFrom` | DeFiHackLabs |
| [`2023-06-DEPUSDT_LEVUSDC_exp`](2023-06-DEPUSDT_LEVUSDC_exp/analysis.md) | Vortex DEPUSDT/LEVUSDC ETH (16 Jun 2023, ~$106K) | public `approveToken()` drains market reserves | DeFiHackLabs |
| [`2023-06-MIMSpell_exp`](2023-06-MIMSpell_exp/analysis.md) | Abracadabra MIM ZeroXStargateLPSwapper ETH (16 Jun 2023, 17,991.96 MIM) | arbitrary `swapData` to 0x proxy + infinite USDT allowance | DeFiHackLabs |
| [`2023-06-MidasCapitalXYZ_exp`](2023-06-MidasCapitalXYZ_exp/analysis.md) | Midas Capital BSC (Jun 2023, ~$600K) | empty-market exchange-rate inflation via ERC4626 donation | DeFiHackLabs |
| [`2023-06-MyAi_exp`](2023-06-MyAi_exp/analysis.md) | MyAi (CoinToken) BSC (30 Jun 2023, +10.77 WBNB) | unauthenticated `MultiSender.batchTokenTransfer` + thin pool dump | DeFiHackLabs |
| [`2023-06-NST_exp`](2023-06-NST_exp/analysis.md) | NST Swap Polygon (Jun 2023, +29,195.08 USDT) | dangling `approve()` on `sellNST` reused via `transferFrom` | DeFiHackLabs |
| [`2023-06-Pawnfi_exp`](2023-06-Pawnfi_exp/analysis.md) | Pawnfi ApeStaking ETH (16–17 Jun 2023, ~$820K) | unrestricted `collectRate` + vault-funded staking loop | DeFiHackLabs |
| [`2023-06-SELLC03_exp`](2023-06-SELLC03_exp/analysis.md) | SellToken `miner` BSC (Jun 2023, +123.30 WBNB) | spot `getAmountsOut` reward oracle manipulated by liquidity stuffing | DeFiHackLabs |
| [`2023-06-SHIDO_exp`](2023-06-SHIDO_exp/analysis.md) | SHIDO ShidoLock BSC (23 Jun 2023, ≈977.07 WBNB ≈$230K) | migration mint with no eligibility check (V1 → V2 ×10⁹) | DeFiHackLabs |
| [`2023-06-SHIDO_exp2`](2023-06-SHIDO_exp2/analysis.md) | SHIDO migration (variant 2) BSC (23 Jun 2023, ≈976.98 WBNB) | `claimTokens()` raw V1 balance × 10⁹ decimal scaling | DeFiHackLabs |
| [`2023-06-STRAC_exp`](2023-06-STRAC_exp/analysis.md) | STRAC helper 0x1f90 BSC (Jun 2023, 12.1629 ETH ≈$22K) | unauthenticated helper with spoofable `transferFrom` | DeFiHackLabs |
| [`2023-06-Sturdy_exp`](2023-06-Sturdy_exp/analysis.md) | Sturdy Finance ETH (12 Jun 2023, ~$800K; +217.70 WETH PoC) | Balancer read-only reentrancy inflates B-stETH-STABLE BPT collateral | DeFiHackLabs |
| [`2023-06-Themis_exp`](2023-06-Themis_exp/analysis.md) | Themis Protocol Arbitrum (27 Jun 2023, ~$370K) | BPT price from live pool reserves → 7.69× inflation | DeFiHackLabs |
| [`2023-06-UN_exp`](2023-06-UN_exp/analysis.md) | UN Token BSC (8 Jun 2023, +13,412.36 BUSD) | buy-side tax debits pair balance → `skim()` drain | DeFiHackLabs |
| [`2023-06-UnverifiedContr_9ad32_exp`](2023-06-UnverifiedContr_9ad32_exp/analysis.md) | Unverified staking 0xAC899… BSC (27 Jun 2023, +5,955.47 BUSD) | `claim()` double-refunds via leftover allowance | DeFiHackLabs |
| [`2023-06-VINU_exp`](2023-06-VINU_exp/analysis.md) | Viral Inu (VINU) ETH (6 Jun 2023, 3.2565 WETH) | public `addLiquidityETH` moves 80% of pair's balance | DeFiHackLabs |
| [`2023-07-ApeDAO_exp`](2023-07-ApeDAO_exp/analysis.md) | ApeDAO BSC (18 Jul 2023, +7,522.88 BUSDT) | `goDead()` burns pair's APEDAO then `sync()` + transfer/skim pumps | DeFiHackLabs |
| [`2023-07-ArcadiaFi_exp`](2023-07-ArcadiaFi_exp/analysis.md) | Arcadia Finance Optimism (10 Jul 2023, ~$334K; 148.22 WETH + 59,527 USDC) | handler sweep + self-liquidate an empty vault | DeFiHackLabs |
| [`2023-07-AzukiDAO_exp`](2023-07-AzukiDAO_exp/analysis.md) | AzukiDAO (Bean) ETH (~2 Jul 2023, ~$69K; 6.25M BEAN) | `claim()` writes but never reads `signatureClaimed` | DeFiHackLabs |
| [`2023-07-BNO_exp`](2023-07-BNO_exp/analysis.md) | BNO BSC (Jul 2023, ~$505K; 763,070 BNO) | `emergencyWithdraw` phantom-stake accounting | DeFiHackLabs |
| [`2023-07-Bamboo_exp`](2023-07-Bamboo_exp/analysis.md) | Bamboo AI BSC (Jul 2023, +226.13 WBNB) | `updatePool` debits pair balance 1% + `sync()`; 10,000× loop | DeFiHackLabs |
| [`2023-07-Bao_exp`](2023-07-Bao_exp/analysis.md) | Bao Finance ETH (Jul 2023, +23.52 WETH ≈$46K) | empty-market `bdbSTBL` exchange-rate inflation via donation | DeFiHackLabs |
| [`2023-07-CIVNFT_exp`](2023-07-CIVNFT_exp/analysis.md) | CIVNFT/CivTrade ETH (8 Jul 2023, ~$180K; 89,789.15 CIV) | unchecked pool arg + fake mint callback drains approvals | DeFiHackLabs |
| [`2023-07-Carson_exp`](2023-07-Carson_exp/analysis.md) | Carson BSC (late Jul 2023, +100,677.05 BUSDT) | fee-on-transfer tax skew on custom pair + 50 drip sells | DeFiHackLabs |
| [`2023-07-Civfund_exp`](2023-07-Civfund_exp/analysis.md) | Civfund router 0x7CAEC ETH (8 Jul 2023, ~$165K) | forged V3 mint callback drains 31 approvers | DeFiHackLabs |
| [`2023-07-Conic02_exp`](2023-07-Conic02_exp/analysis.md) | Conic crvUSD Omnipool ETH (21 Jul 2023, ~$934K; +23,990.74 crvUSD/run) | `ensurePoolBalanced()` never called on deposit/withdraw | DeFiHackLabs |
| [`2023-07-Conic_exp`](2023-07-Conic_exp/analysis.md) | Conic ETH Omnipool ETH (21 Jul 2023, ~$3.25M; 1,724.21 WETH) | Curve read-only reentrancy inflates LP oracle +238% | DeFiHackLabs |
| [`2023-07-Conic_exp2`](2023-07-Conic_exp2/analysis.md) | Conic ETH Omnipool (variant 2) ETH (21 Jul 2023, ~$3.25M; 1,724.17 ETH) | spot-reserve LP oracle + 2% band edge + `handleDepeggedCurvePool` | DeFiHackLabs |
| [`2023-07-Curve_exp01`](2023-07-Curve_exp01/analysis.md) | Curve pETH/ETH ETH (30 Jul 2023, +6,107.41 WETH) | Vyper 0.2.15 broken `@nonreentrant` → re-enter `add_liquidity` | DeFiHackLabs |
| [`2023-07-Curve_exp02`](2023-07-Curve_exp02/analysis.md) | Curve crv/ETH ETH (30 Jul 2023, +7,929.44 WETH) | Vyper 0.3.0 broken lock; 20× stale balances/`D` loop | DeFiHackLabs |
| [`2023-07-FFIST_exp`](2023-07-FFIST_exp/analysis.md) | FFIST (FIRE FIST) BSC (~19 Jul 2023, +228.29 WBNB ≈$110K) | deterministic `_airdrop` overwrites pair balance to 1 wei | DeFiHackLabs |
| [`2023-07-GYMNET_exp`](2023-07-GYMNET_exp/analysis.md) | GYM Network BSC (Jul 2023, +117,193.51 GYMNET) | `GymRouter` pulls input from `to` instead of `msg.sender` | DeFiHackLabs |
| [`2023-07-LUSD_exp`](2023-07-LUSD_exp/analysis.md) | LUSD (LAYER3) BSC (Jul 2023, +9,464.72 USDT) | `Loan.supply()` prices collateral via spot `getAmountsOut` | DeFiHackLabs |
| [`2023-07-Libertify_exp`](2023-07-Libertify_exp/analysis.md) | Libertify (LibertiVault) Polygon (11 Jul 2023, ~$452K) | deposit reentrancy via 1inch executor callback | DeFiHackLabs |
| [`2023-07-MintoFinance_exp`](2023-07-MintoFinance_exp/analysis.md) | Minto Finance BSC (23 Jul 2023, +9,682.2 USDT) | unvalidated `paymentToken` on `manualPrice` path | DeFiHackLabs |
| [`2023-07-NewFi_exp`](2023-07-NewFi_exp/analysis.md) | NewFi / StakedV3 BSC (~17 Jul 2023, +30,473.19 BUSD) | unprotected internal V3 swap priced from manipulated `slot0` | DeFiHackLabs |
| [`2023-07-Palmswap_exp`](2023-07-Palmswap_exp/analysis.md) | Palmswap BSC (24 Jul 2023, +901,456.59 BUSDT) | permissionless `buyUSDP()` raises AUM without minting PLP | DeFiHackLabs |
| [`2023-07-Platypus02_exp`](2023-07-Platypus02_exp/analysis.md) | Platypus Finance (2nd hack) Avalanche (Jul 2023, ~$51K; +4,472.38 USDC) | coverage-ratio arbitrage via `withdrawFromOtherAsset` | DeFiHackLabs |
| [`2023-07-RodeoFinance_exp`](2023-07-RodeoFinance_exp/analysis.md) | Rodeo Finance Arbitrum (11 Jul 2023, ~$888K; +144.22 WETH/tx) | 4-sample 30-min TWAP poisoned on thin Camelot pair | DeFiHackLabs |
| [`2023-07-SUT_exp`](2023-07-SUT_exp/analysis.md) | SUT Token Sale BSC (Jul 2023, +32.99 WBNB ≈$8K) | stale fixed price 0.214 BNB vs 1.22 WBNB market | DeFiHackLabs |
| [`2023-07-USDTStakingContract28_exp`](2023-07-USDTStakingContract28_exp/analysis.md) | USDTStakingContract28 ETH (~15 Jul 2023, +20,999.92 USDT) | public `tokenAllowAll()` self-approval drain | DeFiHackLabs |
| [`2023-07-Utopia_exp`](2023-07-Utopia_exp/analysis.md) | Utopia BSC (20 Jul 2023, +492.08 WBNB ≈$119K) | predictable `_airdrop()` overwrites pair balance to 1 wei | DeFiHackLabs |
| [`2023-07-WGPT_exp`](2023-07-WGPT_exp/analysis.md) | WGPT (AiWGPTToken) BSC (12 Jul 2023, +76,944.26 BUSD-T ≈$80K) | sell hook `removeLiquidity` + `skim()` loop | DeFiHackLabs |
| [`2023-08-BTC20_exp`](2023-08-BTC20_exp/analysis.md) | BTC20 / 24Pixels presale ETH (19 Aug 2023, ~18 ETH; +5.68 WETH/cycle) | spot `getAmountsIn` presale pricing, crash pair then buy allotment | DeFiHackLabs |
| [`2023-08-Balancer_exp`](2023-08-Balancer_exp/analysis.md) | Balancer Boosted Pools ETH (Aug 2023, ~$343K slice; ~$2.1M total) | linear-pool `getRate()` inflation (virtualSupply→0, rounding to 0) | DeFiHackLabs |
| [`2023-08-CurveBurner_exp`](2023-08-CurveBurner_exp/analysis.md) | Curve `UnderlyingBurner` ETH (~1 Aug 2023, +36,700.27 USDT) | `add_liquidity(amounts, 0)` zero-slippage sandwich | DeFiHackLabs |
| [`2023-08-EAC_exp`](2023-08-EAC_exp/analysis.md) | EAC BSC (29 Aug 2023, +6,376.86 USDT) | permissionless `_swapUForToken` fund spend sandwiched | DeFiHackLabs |
| [`2023-08-EHIVE_exp`](2023-08-EHIVE_exp/analysis.md) | EHIVE ETH (~21 Aug 2023, +9.33 WETH) | `stake()` increments `staked` before recomputing `earned` | DeFiHackLabs |
| [`2023-08-EarningFram_exp`](2023-08-EarningFram_exp/analysis.md) | EarningFarm ETH (9 Aug 2023, ~$286K; ~283.9 ETH) | `withdraw()` ETH push before `_burn`, clamp burns 1 wei | DeFiHackLabs |
| [`2023-08-Exactly_exp`](2023-08-Exactly_exp/analysis.md) | Exactly Protocol Optimism (18 Aug 2023, +2.55M USDC; ~$7.3M total) | fake-market `safePermit` spoofs `_msgSender` | DeFiHackLabs |
| [`2023-08-GSS_exp`](2023-08-GSS_exp/analysis.md) | GSS BSC (~24 Aug 2023, +24,883.45 USDT) | fee-on-transfer drift + cross-pool `skim()` mint | DeFiHackLabs |
| [`2023-08-Leetswap_exp`](2023-08-Leetswap_exp/analysis.md) | LeetSwap V2 Base (31 Jul 2023, +120.18 WETH; ~$630K total) | `public` fee helper drains pair then `sync()` | DeFiHackLabs |
| [`2023-08-NeutraFinance_exp`](2023-08-NeutraFinance_exp/analysis.md) | Neutra Finance Arbitrum (2 Aug 2023, +23.57 WETH ≈$48K) | `Convert.getAmountOut()` uses live pair reserves | DeFiHackLabs |
| [`2023-08-SVT_exp`](2023-08-SVT_exp/analysis.md) | SVT BSC (Aug 2023, +397,782.49 BUSD) | non-constant-product `buy()`/`sell()` round trip | DeFiHackLabs |
| [`2023-08-Uwerx_exp`](2023-08-Uwerx_exp/analysis.md) | Uwerx (WERX) ETH (2 Aug 2023, +174.79 WETH ≈$320K) | unset `uniswapPoolAddress` → `skim(0x01)` burns pair balance | DeFiHackLabs |
| [`2023-08-Zunami_exp`](2023-08-Zunami_exp/analysis.md) | Zunami UZD ETH (13 Aug 2023, 1,152.91 WETH + 1,275.24 USDT ≈$2.1M) | SDT donation + spot `getAmountsOut` inflates `lpPrice` | DeFiHackLabs |
| [`2023-09-0x0DEX_exp`](2023-09-0x0DEX_exp/analysis.md) | 0x0 Privacy DEX (OxODex) ETH (Sep 2023, ~49.85 ETH ≈$61K) | forgeable LSAG ring signature + stale `_lastWithdrawal` | DeFiHackLabs |
| [`2023-09-APIG_exp`](2023-09-APIG_exp/analysis.md) | APIG BSC (7 Sep 2023, 59.5 ETH + 72,113.58 BUSD ≈$169K) | self-transfer `from == to` doubles balance 38× | DeFiHackLabs |
| [`2023-09-BFCToken_exp`](2023-09-BFCToken_exp/analysis.md) | BFCToken BSC (8 Sep 2023, +179.87 WBNB ≈$38K) | deferred `lastTx` burn of pair balance + `sync()` | DeFiHackLabs |
| [`2023-09-CEXISWAP_exp`](2023-09-CEXISWAP_exp/analysis.md) | CEXISWAP ETH (21 Sep 2023, 30,000 USDT ≈$30K) | unprotected `initialize()` + UUPS arbitrary upgrade | DeFiHackLabs |
| [`2023-09-DAppSocial_exp`](2023-09-DAppSocial_exp/analysis.md) | DAppSocial ETH (Sep 2023, ~$16K) | `withdrawTokensWithAlt` credits instead of debits ledger | DeFiHackLabs |
| [`2023-09-DEXRouter_exp`](2023-09-DEXRouter_exp/analysis.md) | DEXRouter BSC (Sep 2023, 20 BNB ≈$4K) | public `update` + `functionCallWithValue` drains router | DeFiHackLabs |
| [`2023-09-FireBirdPair_exp`](2023-09-FireBirdPair_exp/analysis.md) | FireBird Finance Polygon (Sep 2023, +3,197.67 WMATIC) | wash-traded fee counter inflates minted fee-LP | DeFiHackLabs |
| [`2023-09-FloorDAO_exp`](2023-09-FloorDAO_exp/analysis.md) | FloorDAO ETH (5 Sep 2023, +40.15 WETH ≈$64K) | `rebase()` counts staked principal as reward, index +10.6% | DeFiHackLabs |
| [`2023-09-HCT_exp`](2023-09-HCT_exp/analysis.md) | HCT (CoinToken) BSC (Sep 2023, +31.05 WBNB ≈$8.6K) | `burn()` r-space/t-space mix deflates pair balance | DeFiHackLabs |
| [`2023-09-HeavensGate_exp`](2023-09-HeavensGate_exp/analysis.md) | Heavens Gate (HATE) ETH (5 Sep 2023, ~7.85 ETH ≈$13K) | permissionless rebase + pro-rata sHATE capture | DeFiHackLabs |
| [`2023-09-JumpFarm_exp`](2023-09-JumpFarm_exp/analysis.md) | JumpFarm ETH (~6 Sep 2023, +2.406 WETH) | 40× stake/unstake fires backlogged epoch rebases | DeFiHackLabs |
| [`2023-09-Kub_Split_exp`](2023-09-Kub_Split_exp/analysis.md) | Split (Kub) BSC (~22 Sep 2023, ~$22.2K) | price-gated `setSplit()` doubles balances via self-transfers | DeFiHackLabs |
| [`2023-09-QuantumWN_exp`](2023-09-QuantumWN_exp/analysis.md) | Quantum Wealth Network (QWA) ETH (~6 Sep 2023, +0.578 WETH) | 35 stale epochs harvested via 40× stake/unstake | DeFiHackLabs |
| [`2023-09-XSDWETHpool_exp`](2023-09-XSDWETHpool_exp/analysis.md) | BankX / XSD BSC (26 Sep 2023, +56.96 WBNB ≈$12.5K) | `burnpoolXSD(amountInMax/10)` + sync reserve burn | DeFiHackLabs |
| [`2023-09-uniclyNFT_exp`](2023-09-uniclyNFT_exp/analysis.md) | Unicly PointFarm ETH (Sep 2023, 1 NFT LootRealms #4689) | ERC1155 callback reentrancy re-mints points 3× | DeFiHackLabs |
| [`2023-10-Astrid_exp`](2023-10-Astrid_exp/analysis.md) | Astrid Protocol ETH (27 Oct 2023, 127.797 ETH ≈$228.6K) | fake restaked token accepted by `withdraw()` |
| [`2023-10-BH_exp`](2023-10-BH_exp/analysis.md) | BH BSC (11 Oct 2023, +1,277,481 BUSDT ≈$1.27M) | spot-reserve-priced liquidity manager sandwich |
| [`2023-10-BelugaDex_exp`](2023-10-BelugaDex_exp/analysis.md) | BelugaDex Arbitrum (12 Oct 2023, +59.13 ETH ≈$175K) | coverage-ratio deposit/swap/withdraw loop |
| [`2023-10-DePayRouter_exp`](2023-10-DePayRouter_exp/analysis.md) | DePayRouterV1 ETH (4 Oct 2023, +870.92 USDC) | output-only balance check + repeated plugin execution |
| [`2023-10-Hopelend_exp`](2023-10-Hopelend_exp/analysis.md) | HopeLend ETH (18 Oct 2023, 252.47 ETH ≈$825K) | liquidity-index inflation 1e27→7.56e36 + rounding |
| [`2023-10-LaEeb_exp`](2023-10-LaEeb_exp/analysis.md) | LaEeb BSC (30 Oct 2023, +1.81 WBNB ≈$370) | auto-liquify fee self-sell + `skim()` loop |
| [`2023-10-MaestroRouter2_exp`](2023-10-MaestroRouter2_exp/analysis.md) | Maestro Router 2 ETH (24 Oct 2023, +14.04 WETH; ~280 ETH campaign) | arbitrary `transferFrom` via unvalidated calldata |
| [`2023-10-MicDao_exp`](2023-10-MicDao_exp/analysis.md) | MicDao BSC (18 Oct 2023, +12,260.25 BUSDT) | fixed 10:1 presale vs AMM pumped by 45% sell-burn |
| [`2023-10-OpenLeverage_exp`](2023-10-OpenLeverage_exp/analysis.md) | OpenLeverage BSC (~Oct 2023, 37.14 BNB ≈$8K) | re-initializable proxy → admin → delegatecall |
| [`2023-10-Platypus03_exp`](2023-10-Platypus03_exp/analysis.md) | Platypus Finance (PoolSAvax) Avalanche (12 Oct 2023, ~$2.0M) | withdraw-while-insolvent coverage manipulation |
| [`2023-10-StarsArena_exp`](2023-10-StarsArena_exp/analysis.md) | Stars Arena Avalanche (7 Oct 2023, 266,102.97 AVAX ≈$2.9M) | `buyShares` reentrancy + weight setter |
| [`2023-10-UniBot_exp`](2023-10-UniBot_exp/analysis.md) | UniBot Router ETH (31 Oct 2023, +1,482.32 UNIBOT; ~$640K campaign) | arbitrary call `0xb2bd16ab` drains approvals |
| [`2023-10-WiseLending_exp`](2023-10-WiseLending_exp/analysis.md) | Wise Lending ETH (13 Oct 2023, ~$260K rescued) | `pseudoTotalPool` donation + zero-share withdraws |
| [`2023-10-ZS_exp`](2023-10-ZS_exp/analysis.md) | ZS BSC (8 Oct 2023, +14,026.76 BUSD-T) | public `destory_pair_amount()` reserve burn + sync |
| [`2023-10-kTAF_exp`](2023-10-kTAF_exp/analysis.md) | Kerberus / kTAF ETH (Oct 2023, 8,187.51 DAI drained) | 2-wei cTAF exchange-rate donation |
| [`2023-10-pSeudoEth_exp`](2023-10-pSeudoEth_exp/analysis.md) | pSeudoEth (pEth) ETH (4 Oct 2023, +1.4375 WETH) | `skim(pair)` self-transfer reflection bonus |
| [`2023-11-3913_exp`](2023-11-3913_exp/analysis.md) | 3913 (T3913) BSC (2 Nov 2023, +31,354.82 BUSD) | pair-transfer `burnPairs`/invite bonus self-skim |
| [`2023-11-AIS_exp`](2023-11-AIS_exp/analysis.md) | AI SPACE (AIS) BSC (Nov 2023, +60,686.88 USDT) | permissionless `setSwapPairs` + unbacked `PendingMint` harvest |
| [`2023-11-BRAND_exp`](2023-11-BRAND_exp/analysis.md) | BrandPad (BRAND) BSC (1 Nov 2023, +23.18 WBNB) | public `buyToken()` spends bot BNB with `amountOutMin = 0` |
| [`2023-11-Burntbubba_exp`](2023-11-Burntbubba_exp/analysis.md) | Burntbubba (FarmingLPToken) ETH (Nov 2023, ~$3K) | `getAmountsOut` share mint via caller-supplied rigged path |
| [`2023-11-CAROLProtocol_exp`](2023-11-CAROLProtocol_exp/analysis.md) | CAROL Protocol Base (30 Nov 2023, +28.40 ETH ≈$53K) | `sell()` ETH payout reentrancy crashes `ethReserved` denominator |
| [`2023-11-EEE_exp`](2023-11-EEE_exp/analysis.md) | EEE-COIN BSC (30 Nov 2023, +22,814 USDT) | public `swap_router.swap` remove/burn/rebalance price manipulation |
| [`2023-11-EHX_exp`](2023-11-EHX_exp/analysis.md) | EHX (Eterna) BSC (14 Nov 2023, +1.909 WBNB) | 25% fee token + 2,000× donate-and-`skim` reserve desync |
| [`2023-11-FiberRouter_exp`](2023-11-FiberRouter_exp/analysis.md) | FiberRouter BSC (27 Nov 2023, +59.01 USDC) | arbitrary `call` in `swapAndCrossOneInch` drains approvals |
| [`2023-11-KR_exp`](2023-11-KR_exp/analysis.md) | KR token BSC (6 Nov 2023, +15,223.24 BUSD) | public `sellKr()` liquidates the contract's own LP |
| [`2023-11-KyberSwap_exp.eth.1`](2023-11-KyberSwap_exp.eth.1/analysis.md) | KyberSwap Elastic ETH (22 Nov 2023, 2.13 WETH + 6.37 frxETH; ~$46M total) | tick-boundary floor rounding doubles pool liquidity |
| [`2023-11-LinkDao_exp`](2023-11-LinkDao_exp/analysis.md) | LinkDao DEX pair BSC (15 Nov 2023, +29,662.36 USDT) | `K` check scaling off 100× (1% invariant floor) |
| [`2023-11-MEV_0x8c2d_exp`](2023-11-MEV_0x8c2d_exp/analysis.md) | MEV bot 0x8c2d BSC (Nov 2023, 366,058 BUSDT ≈$365K) | self-grantable role + arbitrary `transferFrom` over allowance |
| [`2023-11-MEV_0xa247_exp`](2023-11-MEV_0xa247_exp/analysis.md) | MEV-bot fleet 0xa247 ETH (Nov 2023, ~$150K, 24 bots) | public `removeAdmin()` takeover → `withdraw(token, 0)` |
| [`2023-11-MahaLend_exp`](2023-11-MahaLend_exp/analysis.md) | MahaLend (Aave V3 fork) ETH (10 Nov 2023, +10,001.47 ARTH ≈$21.6K) | 1-wei scaled supply + flashloan-fee liquidity-index inflation |
| [`2023-11-MetaLend_exp`](2023-11-MetaLend_exp/analysis.md) | MetaLend (CREAM fork) ETH (25 Nov 2023, +1.984 WETH) | `selfdestruct` ETH donation inflates mETH exchange rate |
| [`2023-11-OKC_exp`](2023-11-OKC_exp/analysis.md) | OKC BSC (14 Nov 2023, +6,268.10 USDT) | instant LP-balance reward + constructor `extcodesize` bypass |
| [`2023-11-OnyxProtocol_exp`](2023-11-OnyxProtocol_exp/analysis.md) | Onyx Protocol ETH (1 Nov 2023, 1,156.93 WETH ≈$2M) | empty-market donation exchange-rate inflation |
| [`2023-11-RBalancer_exp`](2023-11-RBalancer_exp/analysis.md) | StakeStone StoneVault ETH (7 Nov 2023, +17.07 ETH ≈$30K) | `instantWithdraw` skims strategy realization surplus |
| [`2023-11-Raft_exp`](2023-11-Raft_exp/analysis.md) | Raft Finance ETH (10 Nov 2023, 6,638,934 R ≈$3.2M) | liquidation `setIndex` donation ×2,994 + `divUp` mint |
| [`2023-11-ShibaToken_exp`](2023-11-ShibaToken_exp/analysis.md) | SHIBAINU DAO BSC (16 Nov 2023, +101.70 WBNB ≈$25.8K) | public `batchTransferLockToken` bypasses vesting lock |
| [`2023-11-SwampFinance_exp`](2023-11-SwampFinance_exp/analysis.md) | Swamp Finance BSC (~2 Nov 2023, +0.548 WBNB/cycle) | public `earn()` deposit→earn→withdraw harvest sandwich |
| [`2023-11-TheNFTV2_exp`](2023-11-TheNFTV2_exp/analysis.md) | TheNFTV2 ETH (27 Nov 2023, +1.906 WETH ≈$19K) | `transferFrom` out of dead address loops DAO unwrap |
| [`2023-11-TheStandard_io_exp`](2023-11-TheStandard_io_exp/analysis.md) | TheStandard.io Arbitrum (6 Nov 2023, ~$290K) | `swap()` amountOutMinimum = 0 through attacker pool |
| [`2023-11-Token8633_9419_exp`](2023-11-Token8633_9419_exp/analysis.md) | Coin 9419 (V2/V3) BSC (16 Nov 2023, ~$52K) | public loopable `autoAddLp()` mints 9419 into pool |
| [`2023-11-TrustPad_exp`](2023-11-TrustPad_exp/analysis.md) | TrustPad BSC (6 Nov 2023, ~$155K) | reward counter desync in `receiveUpPool`/`withdraw` |
| [`2023-11-WECO_exp`](2023-11-WECO_exp/analysis.md) | WECO Staking BSC (mid-Nov 2023, ~$18K; 888M WECOIN) | `offsetPoints` unit mismatch re-claims rewards |
| [`2023-11-XAI_exp`](2023-11-XAI_exp/analysis.md) | XAI / CoinToken BSC (13 Nov 2023, 2,562.53 WBNB drained; +0.53 net) | `burn()` skips `_rTotal` → reflection rate collapses pool |
| [`2023-11-bot_exp`](2023-11-bot_exp/analysis.md) | MEV-bot router 0x05f0 ETH (Nov 2023, +819.63 WETH) | public `f6ebebbb` swap with Curve `min_dy = 0` |
| [`2023-11-grok_exp`](2023-11-grok_exp/analysis.md) | GROK ETH (10 Nov 2023, +26.39 WETH ≈$50K) | tax auto-swap reenters own pool mid-swap |
| [`2023-12-BCT_exp`](2023-12-BCT_exp/analysis.md) | BCT token BSC (9 Dec 2023, +10.15 WBNB) | self-referral MLM reward drain (40% payout vs 15% fee) |
| [`2023-12-BEARNDAO_exp`](2023-12-BEARNDAO_exp/analysis.md) | BEARN Bvaults BSC (~5 Dec 2023, ~$769K) | public `convertDustToEarned` swap with `amountOutMin = 0` |
| [`2023-12-Bob_exp`](2023-12-Bob_exp/analysis.md) | BOBO_BOY (BOB) BSC (17 Dec 2023, +3.008 WBNB) | double-credit stale-snapshot `_transfer` fee branches |
| [`2023-12-CCV_exp`](2023-12-CCV_exp/analysis.md) | CCV BSC (28 Dec 2023, +3,207.63 BUSD) | permissionless treasury forced dump + sandwich |
| [`2023-12-ChannelsFinance_exp`](2023-12-ChannelsFinance_exp/analysis.md) | Channels Finance BSC (30 Dec 2023, ~$320K, 7 markets) | 2-wei market donate ~2,026 LP → exchange-rate inflation |
| [`2023-12-Channels_exp`](2023-12-Channels_exp/analysis.md) | Channels Finance (2nd) BSC (31 Dec 2023, +1,284 BUSD + 3,129 USDC) | 2-wei cCLP market donation + LP spot-reserve oracle |
| [`2023-12-DominoTT_exp`](2023-12-DominoTT_exp/analysis.md) | DominoTT BSC (7 Dec 2023, +4.84 WBNB) | ERC-2771 `_msgSender()` spoof via multicall burn |
| [`2023-12-ElephantStatus_exp`](2023-12-ElephantStatus_exp/analysis.md) | Elephant Money BSC (6 Dec 2023, +114,385.96 BUSD) | spot-quote `sweep()` buyback manipulation |
| [`2023-12-FloorProtocol_exp`](2023-12-FloorProtocol_exp/analysis.md) | Floor Protocol ETH (15 Dec 2023, ~$1.6M; 36 PPG here) | permissionless `extMulticall` drains user NFT approvals |
| [`2023-12-GoodCompound_exp`](2023-12-GoodCompound_exp/analysis.md) | GoodDollar GoodCompound ETH (Dec 2023, +250.63 COMP ≈$13K) | `minOut = 0` harvest into crashed COMP/WETH pool |
| [`2023-12-GoodDollar_exp`](2023-12-GoodDollar_exp/analysis.md) | GoodDollar ETH (Dec 2023, 625,140 DAI + 10.21B G$ ≈$2M) | unvalidated `collectInterest` callback reenters curve |
| [`2023-12-HNet_exp`](2023-12-HNet_exp/analysis.md) | HNet BSC (7 Dec 2023, +4.2847 WBNB) | ERC-2771 + multicall burns pool's HNet, sync, sell |
| [`2023-12-HYPR_exp`](2023-12-HYPR_exp/analysis.md) | HYPR ETH (13 Dec 2023, 2,570,000 HYPR ≈$200K) | uninitialized `L1StandardBridge` proxy → fake messenger |
| [`2023-12-KEST_exp`](2023-12-KEST_exp/analysis.md) | KEST (KEKESANTA) BSC (16 Dec 2023, +9.115 WBNB) | FoT recipient-credit fee + skim/swap reserve desync |
| [`2023-12-MAMO_exp`](2023-12-MAMO_exp/analysis.md) | MAMO (Matmo) BSC (5 Dec 2023, +5.80 WBNB + 95M MAMO) | whitelisted `BuyToken` → public `giveawayOne` mint |
| [`2023-12-NFTTrader_exp`](2023-12-NFTTrader_exp/analysis.md) | NFTTrader ETH (16 Dec 2023, ~$3M; 5 CloneX here) | reentrancy `editCounterPart` mutates `addressTwo` mid-swap |
| [`2023-12-PHIL_exp`](2023-12-PHIL_exp/analysis.md) | PHIL (PhilC) BSC (14 Dec 2023, +2.0987 WBNB) | public `simpleToken()` mints whole 120M supply |
| [`2023-12-PineProtocol_exp`](2023-12-PineProtocol_exp/analysis.md) | Pine Protocol ETH (23 Dec 2023, ~$90K) | cross-pool `repay()` satisfies shared-vault flashLoan check |
| [`2023-12-TIME_exp`](2023-12-TIME_exp/analysis.md) | TIME (ChronoTech) ETH (Dec 2023, +89.51 WETH gross) | ERC-2771 + multicall burns 62.2B TIME from pool |
| [`2023-12-Telcoin_exp`](2023-12-Telcoin_exp/analysis.md) | Telcoin Polygon (25 Dec 2023, 6,018,296.75 TEL; ~$1.24M total) | uninitialized clone proxy + public `initialize` delegatecall |
| [`2023-12-TransitFinance_exp`](2023-12-TransitFinance_exp/analysis.md) | Transit Finance BSC (20 Dec 2023, +173.907 BNB ≈$43.8K) | forged pool in `exactInputV3Swap` drains router funds |
| [`2023-12-UnverifiedContr_0x431abb_exp`](2023-12-UnverifiedContr_0x431abb_exp/analysis.md) | FCN-TRUST staking BSC (1 Dec 2023, ~502,288 BUSDT ≈$500K) | unbacked FCN rewards + pre-inflated pool inside flash swap |
| [`2023-12-bZx_exp`](2023-12-bZx_exp/analysis.md) | bZx / Fulcrum iTokens ETH (1 Dec 2023, ~$208K) | iYFI donation share-price inflation 1e18 → 3.872e36 |

## 2024

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2024-01-BarleyFinance_exp`](2024-01-BarleyFinance_exp/analysis.md) | Barley Finance (wBARL) ETH (28 Jan 2024, 52.13 WETH ≈$130K) | flash-loan repaid by `bond()` mint, 20× share inflation |
| [`2024-01-Bmizapper_exp`](2024-01-Bmizapper_exp/analysis.md) | Bridge Mutual BMIZapper ETH (Jan 2024, 114,146 USDC) | arbitrary `_aggregator.call` drains approvals |
| [`2024-01-CitadelFinance_exp`](2024-01-CitadelFinance_exp/analysis.md) | Citadel Finance Arbitrum (27 Jan 2024, +21.33 WETH; ~$93K total) | Camelot `getAmountsOut` spot-rate `redeem` |
| [`2024-01-DAO_SoulMate_exp`](2024-01-DAO_SoulMate_exp/analysis.md) | DAO SoulMate ETH (23 Jan 2024, ~$319K) | public `redeem()` with attacker `_receiver` |
| [`2024-01-Freedom_exp`](2024-01-Freedom_exp/analysis.md) | Freedom (FREE/FREEB) BSC (Jan 2024, +74.15 WBNB) | caller-priced `buyToken` treasury buy sandwich |
| [`2024-01-Gamma_exp`](2024-01-Gamma_exp/analysis.md) | Gamma Strategies Arbitrum (4 Jan 2024, ~$6.3M; 211.93 WETH here) | spot-price Hypervisor share inflation |
| [`2024-01-LQDX_alert_exp`](2024-01-LQDX_alert_exp/analysis.md) | LQDX LiquidXv2Zap ETH (~Jan 2024, approval drain) | missing `account == msg.sender` in `deposit` |
| [`2024-01-MIC_exp`](2024-01-MIC_exp/analysis.md) | MIC token BSC (3 Jan 2024, ~$500K cum.; +1,876.86 BUSDT PoC) | re-claimable LP fee via LP-token recycling |
| [`2024-01-MIMSpell2_exp`](2024-01-MIMSpell2_exp/analysis.md) | Abracadabra MIM Spell V2 ETH (30 Jan 2024, 349,003 MIM + 1,807.68 WETH ≈$6.5M) | `repayForAll` rebase desync + round-up base |
| [`2024-01-NBLGAME_exp`](2024-01-NBLGAME_exp/analysis.md) | NBLGAME Optimism (25 Jan 2024, ~$180K) | `withdrawNft` ERC721 callback reentrancy |
| [`2024-01-OrbitChain_exp`](2024-01-OrbitChain_exp/analysis.md) | Orbit Chain bridge ETH (31 Dec 2023–1 Jan 2024, ~$81.5M) | compromised validator keys → forged `withdraw()` |
| [`2024-01-PeapodsFinance_exp`](2024-01-PeapodsFinance_exp/analysis.md) | Peapods Finance (ppPP) ETH (Jan 2024, +0.1256 WETH) | `flash()` post-check satisfied by `bond()` deposit |
| [`2024-01-RadiantCapital_exp`](2024-01-RadiantCapital_exp/analysis.md) | Radiant Capital Arbitrum (2 Jan 2024, +90.06 WETH; ~$4.5M) | flashloan-fee `liquidityIndex` inflation + rayDiv rounding |
| [`2024-01-Shell_MEV_0xa898_exp`](2024-01-Shell_MEV_0xa898_exp/analysis.md) | SHELL MEV bots BSC (15 Jan 2024, +1,250.49 BUSD) | permissionless `0x5f90d725` with attacker recipient |
| [`2024-01-SocketGateway_exp`](2024-01-SocketGateway_exp/analysis.md) | Socket Gateway ETH (16 Jan 2024, ~$3.3M; 656,425 USDC here) | arbitrary call in route 406 drains approvals |
| [`2024-01-WiseLending02_exp`](2024-01-WiseLending02_exp/analysis.md) | Wise Lending ETH (Jan 2024, ~$464K) | deposit/withdraw rounding asymmetry share inflation |
| [`2024-01-WiseLending03_exp`](2024-01-WiseLending03_exp/analysis.md) | Wise Lending (2nd) ETH (12 Jan 2024, ~$464K) | rounding asymmetry + bad-debt donation |
| [`2024-01-XSIJ_exp`](2024-01-XSIJ_exp/analysis.md) | XSIJ (GGGTOKEN) BSC (30 Jan 2024, +51,722.57 USDT) | un-reset `removePoolAmount` burn on dust sells |
| [`2024-02-ADC_exp`](2024-02-ADC_exp/analysis.md) | ADC (ADCE) ETH | 2 Feb 2024, +18.1 ETH |
| [`2024-02-AffineDeFi_exp`](2024-02-AffineDeFi_exp/analysis.md) | Affine DeFi ETH | 2 Feb 2024, 33.699 aEth-wstETH ≈$115K |
| [`2024-02-Babyloogn_exp`](2024-02-Babyloogn_exp/analysis.md) | Babyloogn BSC | 15 Feb 2024, +2.2408 WBNB |
| [`2024-02-BlueberryProtocol_exp`](2024-02-BlueberryProtocol_exp/analysis.md) | Blueberry Protocol ETH | 23 Feb 2024, ~$1.38M (8,616 OHM + 913,262 USDC + 6.866 WBTC) |
| [`2024-02-BurnsDefi_exp`](2024-02-BurnsDefi_exp/analysis.md) | Burns DeFi BSC | 4 Feb 2024, ~$67K (311.48 BNB + 64,310 BUSDT + 56,299 Burns) |
| [`2024-02-CompoundUni_exp`](2024-02-CompoundUni_exp/analysis.md) | Compound/Uni (UNI) ETH | 29 Feb 2024, ~$439.5K bad debt |
| [`2024-02-DN404_exp`](2024-02-DN404_exp/analysis.md) | LinearVesting (FLIX) ETH | Feb 2024, 169,577.74 USDT ~$170K |
| [`2024-02-DeezNutz404_exp`](2024-02-DeezNutz404_exp/analysis.md) | DeezNutz ERC-404 ETH | ~24 Feb 2024, +47.14 WETH |
| [`2024-02-DualPools_exp`](2024-02-DualPools_exp/analysis.md) | DualPools BSC | Feb 2024, $41,893.11 |
| [`2024-02-EGGX_exp`](2024-02-EGGX_exp/analysis.md) | EGGX (ERC404) ETH | Feb 2024, +1.9878 WETH |
| [`2024-02-GAIN_exp`](2024-02-GAIN_exp/analysis.md) | GAIN ETH | Feb 2024, +6.4329 WETH |
| [`2024-02-Game_exp`](2024-02-Game_exp/analysis.md) | Game ETH | 13 Feb 2024, +30.71 ETH PoC (~20 on-chain) |
| [`2024-02-MINER_bsc_exp`](2024-02-MINER_bsc_exp/analysis.md) | MINER (ERC-X) BSC | 13 Feb 2024, +3.5008 WBNB |
| [`2024-02-Miner_exp`](2024-02-Miner_exp/analysis.md) | MINER (ERC-X) ETH | Feb 2024, +27.08 WETH (~140 ETH reported) |
| [`2024-02-PANDORA_exp`](2024-02-PANDORA_exp/analysis.md) | Pandora's Nodes 404 ETH | 8 Feb 2024, +7.548 WETH ~$17K |
| [`2024-02-ParticleTrade_exp`](2024-02-ParticleTrade_exp/analysis.md) | Particle Trade ETH | 15 Feb 2024, +50.13 ETH per loop |
| [`2024-02-RuggedArt_exp`](2024-02-RuggedArt_exp/analysis.md) | RuggedArt (RuggedMarket) ETH | 19 Feb 2024, +1.0238 WETH ~$3.5K |
| [`2024-02-SMOOFSStaking_exp`](2024-02-SMOOFSStaking_exp/analysis.md) | SMOOFS Staking Polygon | ~28 Feb 2024, +4,350 MOOVE |
| [`2024-02-Seneca_exp`](2024-02-Seneca_exp/analysis.md) | Seneca Protocol ETH | 28 Feb 2024, ~$6.4M (+1,385.24 PT here) |
| [`2024-02-SwarmMarkets_exp`](2024-02-SwarmMarkets_exp/analysis.md) | Swarm Markets (XToken) ETH | Feb 2024, ~$7.7K (7,729.32 DAI + 3.52 USDC) |
| [`2024-02-Zoomer_exp`](2024-02-Zoomer_exp/analysis.md) | ZoomerCoin ETH | 23 Feb 2024, +14.39 ETH |
| [`2024-03-ALP_exp`](2024-03-ALP_exp/analysis.md) | ALP (ApolloX) BSC | 6 Mar 2024, +10,610.97 USDT ~$10.6K |
| [`2024-03-ARK_exp`](2024-03-ARK_exp/analysis.md) | ARK (AbsToken) BSC | ~24 Mar 2024, +377.20 WBNB ~$130K |
| [`2024-03-BBT_exp`](2024-03-BBT_exp/analysis.md) | BBT ETH | 12 Mar 2024, +5.0639 ETH ~$17.2K |
| [`2024-03-Binemon_exp`](2024-03-Binemon_exp/analysis.md) | Binemon (BIN) BSC | 11 Mar 2024, +0.208 WBNB |
| [`2024-03-CGT_exp`](2024-03-CGT_exp/analysis.md) | Curio Governance Token ETH | 17 Mar 2024, 1B DAI + 1B CGT minted |
| [`2024-03-ETHFIN_exp`](2024-03-ETHFIN_exp/analysis.md) | ETHFIN BSC | 29 Mar 2024, ~2.13 BNB ~$1.24K |
| [`2024-03-GHT_exp`](2024-03-GHT_exp/analysis.md) | GHT (ERC404) ETH | 7 Mar 2024, +15.4386 WETH ~$57K |
| [`2024-03-IT_exp`](2024-03-IT_exp/analysis.md) | IntrospectionToken (IT) BSC | Mar 2024, +13,356.87 USDT ~$13.4K |
| [`2024-03-Juice_exp`](2024-03-Juice_exp/analysis.md) | JuiceStaking ETH | 9 Mar 2024, +30.086 ETH ~$54K |
| [`2024-03-LavaLending_exp`](2024-03-LavaLending_exp/analysis.md) | LavaLending (WrapperOracle) Arbitrum | 27 Mar 2024, ~$340K |
| [`2024-03-MO_exp`](2024-03-MO_exp/analysis.md) | MO (Optimism) Optimism | ~14 Mar 2024, +572,316.44 USDT |
| [`2024-03-Paraswap_exp`](2024-03-Paraswap_exp/analysis.md) | ParaSwap AugustusV6 ETH | 26 Mar 2024, ~$24K (PoC +10 WETH) |
| [`2024-03-Prisma_exp`](2024-03-Prisma_exp/analysis.md) | Prisma Finance ETH | 28 Mar 2024, ~$11M (1.282 wstETH/trove here) |
| [`2024-03-SSS_exp`](2024-03-SSS_exp/analysis.md) | SSS Blast | 21 Mar 2024, +1,393.21 WETH ~$4.8M |
| [`2024-03-TGBS_exp`](2024-03-TGBS_exp/analysis.md) | TGBS BSC | 6 Mar 2024, +366.81 WBNB ~$150K |
| [`2024-03-UnizenIO2_exp`](2024-03-UnizenIO2_exp/analysis.md) | Unizen TradeAggregator (2nd) ETH | 7 Mar 2024, +83,222.657 VRA (~$2.1M total) |
| [`2024-03-UnizenIO_exp`](2024-03-UnizenIO_exp/analysis.md) | Unizen Aggregator ETH | 13 Mar 2024, ~$2.1M (PoC 40.44 DMTR) |
| [`2024-03-Woofi_exp`](2024-03-Woofi_exp/analysis.md) | WooFi (WooPPV2) Arbitrum | 5 Mar 2024, ~$8M (522.3 WETH + 141.6K USDCe) |
| [`2024-03-ZongZi_exp`](2024-03-ZongZi_exp/analysis.md) | ZongZi / ZZF BSC | 25 Mar 2024, +383.44 WBNB ~$223K |
| [`2024-04-ATM_exp`](2024-04-ATM_exp/analysis.md) | ATM BSC | Apr 2024, +217.96 WBNB |
| [`2024-04-BNBX_exp`](2024-04-BNBX_exp/analysis.md) | BNBX BSC | 27 Apr 2024, ~5 BNB |
| [`2024-04-BigBangSwap_exp`](2024-04-BigBangSwap_exp/analysis.md) | BigBangSwap BSC | Apr 2024, ~5,085 BUSD (net +3,984.65) |
| [`2024-04-ChaingeFinance_exp`](2024-04-ChaingeFinance_exp/analysis.md) | Chainge Finance BSC | 15 Apr 2024, ~$200K |
| [`2024-04-FIL314_exp`](2024-04-FIL314_exp/analysis.md) | FIL314 BSC | 12 Apr 2024, +14.08 BNB |
| [`2024-04-GFA_exp`](2024-04-GFA_exp/analysis.md) | GFA BSC | ~14 Apr 2024, +14,697.54 BUSD |
| [`2024-04-GROKD_exp`](2024-04-GROKD_exp/analysis.md) | GROKD BSC | Apr 2024, +129.8 BNB |
| [`2024-04-Hackathon_exp`](2024-04-Hackathon_exp/analysis.md) | Hackathon BSC | Apr 2024, +20,910.97 BUSD |
| [`2024-04-HedgeyFinance_exp`](2024-04-HedgeyFinance_exp/analysis.md) | Hedgey Finance ETH | 19 Apr 2024, +1,303,910 USDC (~$48M total) |
| [`2024-04-HoppyFrogERC_exp`](2024-04-HoppyFrogERC_exp/analysis.md) | Hoppy The Frog ETH | Apr 2024, +0.3788 WETH |
| [`2024-04-MARS_exp`](2024-04-MARS_exp/analysis.md) | MARS BSC | 16 Apr 2024, ~14 WBNB PoC (>$100K live) |
| [`2024-04-NGFS_exp`](2024-04-NGFS_exp/analysis.md) | NGFS (FENGSHOU) BSC | 25 Apr 2024, +95,902 USDT (~$190K total) |
| [`2024-04-OpenLeverage2_exp`](2024-04-OpenLeverage2_exp/analysis.md) | OpenLeverage (OPBorrowing) BSC | Apr 2024, ~234,000 USD |
| [`2024-04-PikeFinance_exp`](2024-04-PikeFinance_exp/analysis.md) | Pike Finance ETH | 24 Apr 2024, +479.39 ETH ~$1.58M |
| [`2024-04-Rico_exp`](2024-04-Rico_exp/analysis.md) | Ricobank (Rico) Arbitrum | Apr 2024, ~$36K (15,068 USDC) |
| [`2024-04-SATX_exp`](2024-04-SATX_exp/analysis.md) | SATX BSC | 16 Apr 2024, +49.34 WBNB |
| [`2024-04-SQUID_exp`](2024-04-SQUID_exp/analysis.md) | SQUID BSC | 8 Apr 2024, +147.56 WBNB |
| [`2024-04-SumerMoney_exp`](2024-04-SumerMoney_exp/analysis.md) | Sumer Money Base | 12 Apr 2024, ~$350K |
| [`2024-04-UPS_exp`](2024-04-UPS_exp/analysis.md) | UPS (UtopiaSphere) BSC | Apr 2024, +28,147 USDT |
| [`2024-04-UnverifiedContr_0x00C409_exp`](2024-04-UnverifiedContr_0x00C409_exp/analysis.md) | Unverified 0x00C409 ETH | 18 Apr 2024, +18.27 WETH |
| [`2024-04-WSM_exp`](2024-04-WSM_exp/analysis.md) | WSM presale BSC | 4 Apr 2024, +2,517,438 WSM |
| [`2024-04-XBridge_exp`](2024-04-XBridge_exp/analysis.md) | XBridge ETH | 24 Apr 2024, ~$1.6M (+482.59 STC here) |
| [`2024-04-YIEDL_exp`](2024-04-YIEDL_exp/analysis.md) | YIEDL SpotVault BSC | 24 Apr 2024, +127.48 BNB |
| [`2024-04-Yield_exp`](2024-04-Yield_exp/analysis.md) | Yield Protocol Strategy Arbitrum | 5 Apr 2024, +95,158.56 USDC |
| [`2024-04-Z123_exp`](2024-04-Z123_exp/analysis.md) | Z123 (SesameCloudToken) BSC | 22 Apr 2024, +135,290 USD |
| [`2024-05-Burner_exp`](2024-05-Burner_exp/analysis.md) | pNetwork Burner ETH | May 2024, +1.726 WETH |
| [`2024-05-EXcommunity_exp`](2024-05-EXcommunity_exp/analysis.md) | EXcommunity (EXgirl) BSC | ~28 May 2024, +32.885 BNB |
| [`2024-05-GFOX_exp`](2024-05-GFOX_exp/analysis.md) | Galaxy Fox (GFOX) ETH | May 2024, ~$330K (1.335B GFOX) |
| [`2024-05-GPU_exp`](2024-05-GPU_exp/analysis.md) | GPU BSC | 8 May 2024, +32,598 BUSD |
| [`2024-05-Liquiditytokens_exp`](2024-05-Liquiditytokens_exp/analysis.md) | Liquidity Tokens (TLN) BSC | May 2024, ~$200K |
| [`2024-05-MetaDragon_exp`](2024-05-MetaDragon_exp/analysis.md) | MetaDragon (P404) BSC | ~May 2024, 7.47 WBNB PoC (~$180K) |
| [`2024-05-MixedSwapRouter_exp`](2024-05-MixedSwapRouter_exp/analysis.md) | MixedSwapRouter Arbitrum | 31 May 2024, +293,182 WINR |
| [`2024-05-NORMIE_exp`](2024-05-NORMIE_exp/analysis.md) | NORMIE Base | 28 May 2024, ~64 WETH net (~$490K) |
| [`2024-05-OSN_exp`](2024-05-OSN_exp/analysis.md) | OSN BSC | 5 May 2024, +1,758 USDT net |
| [`2024-05-PredyFinance_exp`](2024-05-PredyFinance_exp/analysis.md) | Predy Finance Arbitrum | 14 May 2024, ~$464K |
| [`2024-05-RedKeysCoin_exp`](2024-05-RedKeysCoin_exp/analysis.md) | RedKeys Game BSC | 27 May 2024, +10M REDKEYS ~$12K |
| [`2024-05-SATURN_exp`](2024-05-SATURN_exp/analysis.md) | SATURN BSC | May 2024, +14.17 WBNB |
| [`2024-05-SCROLL_exp`](2024-05-SCROLL_exp/analysis.md) | SCROLL (UniversalRouter) ETH | 28 May 2024, +76.36 WETH ~$290K |
| [`2024-05-Sonne_exp`](2024-05-Sonne_exp/analysis.md) | Sonne Finance Optimism | May 2024, ~$724K here (~$20M total) |
| [`2024-05-TCH_exp`](2024-05-TCH_exp/analysis.md) | TCH BSC | 16 May 2024, +18,589 BUSDT |
| [`2024-05-TGC_exp`](2024-05-TGC_exp/analysis.md) | TGC BSC | 11 May 2024, +29,629 USDT |
| [`2024-05-TSURU_exp`](2024-05-TSURU_exp/analysis.md) | TSURU Wrapper Base | 9 May 2024, +137.90 WETH ~$140K |
| [`2024-05-Tradeonorion_exp`](2024-05-Tradeonorion_exp/analysis.md) | Trade on Orion (Orion) BSC | 28 May 2024, ~$645K |
| [`2024-06-APEMAGA_exp`](2024-06-APEMAGA_exp/analysis.md) | APEMAGA ETH | June 2024, ~9.25 WETH ~$34K |
| [`2024-06-Bazaar_exp`](2024-06-Bazaar_exp/analysis.md) | Bazaar (Blast) | June 2024, ~$1.4M (392 WETH + 880.5M RYOLO) |
| [`2024-06-Crb2_exp`](2024-06-Crb2_exp/analysis.md) | Crb2 BSC | 16 Jun 2024, ~15,126 USDT |
| [`2024-06-Dyson_money_exp`](2024-06-Dyson_money_exp/analysis.md) | Dyson Money BSC | June 2024, ~$31K (~52 BNB) |
| [`2024-06-INcufi_exp`](2024-06-INcufi_exp/analysis.md) | INcufi BSC | 18 Jun 2024, ~$59.6K |
| [`2024-06-JokInTheBox_exp`](2024-06-JokInTheBox_exp/analysis.md) | JokInTheBox ETH | June 2024, ~9.28 ETH |
| [`2024-06-MineSTM_exp`](2024-06-MineSTM_exp/analysis.md) | MineSTM BSC | June 2024, ~$13.8K |
| [`2024-06-NCD_exp`](2024-06-NCD_exp/analysis.md) | NCD BSC | 2–3 Jun 2024, ~$6.5K |
| [`2024-06-SteamSwap_exp`](2024-06-SteamSwap_exp/analysis.md) | SteamSwap BSC | June 2024, ~$91.5K |
| [`2024-06-UwuLend_First_exp`](2024-06-UwuLend_First_exp/analysis.md) | UwU Lend ETH | June 2024, ~$19.3M |
| [`2024-06-UwuLend_Second_exp`](2024-06-UwuLend_Second_exp/analysis.md) | UwU Lend ETH (2nd) | 13 Jun 2024, ~$3.73M |
| [`2024-06-Velocore_exp`](2024-06-Velocore_exp/analysis.md) | Velocore Linea | 2 Jun 2024, $6.88M total (~$1.14M pool) |
| [`2024-06-WIFCOIN_ETH_exp`](2024-06-WIFCOIN_ETH_exp/analysis.md) | WIFStaking ETH | 16 Jun 2024, ~3.41 ETH |
| [`2024-06-Will_exp`](2024-06-Will_exp/analysis.md) | WILL trading BSC | June 2024, ~52.4K USDT |
| [`2024-06-YYS_exp`](2024-06-YYS_exp/analysis.md) | YYS / YYSCoin BSC | 8 Jun 2024, ~$28.9K |
| [`2024-07-DeFiPlaza_exp`](2024-07-DeFiPlaza_exp/analysis.md) | DeFiPlaza ETH | 5 Jul 2024, ~$200K |
| [`2024-07-DoughFina_exp`](2024-07-DoughFina_exp/analysis.md) | DoughFina ETH | 12 Jul 2024, ~$1.81M (596.74 WETH) |
| [`2024-07-GAX_exp`](2024-07-GAX_exp/analysis.md) | GAX Swap BSC | 11 Jul 2024, ~$49.6K USDT |
| [`2024-07-LW_exp`](2024-07-LW_exp/analysis.md) | LinkingTheWorld BSC | 8 Jul 2024, ~7,396 BUSDT |
| [`2024-07-Lifiprotocol_exp`](2024-07-Lifiprotocol_exp/analysis.md) | LI.FI Protocol ETH | 16 Jul 2024, ~$10M (~$2.28M PoC) |
| [`2024-07-MEVbot_0xdd7c_exp`](2024-07-MEVbot_0xdd7c_exp/analysis.md) | MEV Bot 0xDd7c ETH | 23 Jul 2024, ~$19K |
| [`2024-07-MRP_exp`](2024-07-MRP_exp/analysis.md) | MRP / WMRP BSC | 2 Jul 2024, ~17.96 BNB |
| [`2024-07-Minterest_exp`](2024-07-Minterest_exp/analysis.md) | Minterest Mantle | July 2024, ~427 ETH ~$1.36M |
| [`2024-07-SBT_exp`](2024-07-SBT_exp/analysis.md) | SmartBank BSC | 11 Jul 2024, ~56,470 BUSD |
| [`2024-07-Spectra_finance_exp`](2024-07-Spectra_finance_exp/analysis.md) | Spectra Finance ETH | 23 Jul 2024, ~$73K |
| [`2024-07-UnverifiedContr_0x452E25_exp`](2024-07-UnverifiedContr_0x452E25_exp/analysis.md) | Unverified MEV helper ETH | 3 Jul 2024, 27.349 WETH ~$90.3K |
| [`2024-08-AAVE_Repay_Adapter`](2024-08-AAVE_Repay_Adapter/analysis.md) | AAVE ParaSwap Repay Adapter ETH | Aug 2024, ~$56K total |
| [`2024-08-COCO_exp`](2024-08-COCO_exp/analysis.md) | COCO COIN BSC | 20 Aug 2024, 280 BNB campaign |
| [`2024-08-Convergence_exp`](2024-08-Convergence_exp/analysis.md) | Convergence Finance ETH | 1 Aug 2024, ~$200K (58.7M CVG) |
| [`2024-08-IvestDao_exp`](2024-08-IvestDao_exp/analysis.md) | iVestDAO BSC | 12 Aug 2024, ~338 WBNB ~$190K |
| [`2024-08-NovaXM2E_exp`](2024-08-NovaXM2E_exp/analysis.md) | NovaX M2E BSC | 6 Aug 2024, ~$25.2K |
| [`2024-08-OMPxContract_exp`](2024-08-OMPxContract_exp/analysis.md) | OMPxContract ETH | Aug 2024, 4.37 ETH ~$11.5K |
| [`2024-08-VOW_exp`](2024-08-VOW_exp/analysis.md) | VOW / Vow Finance ETH | 13 Aug 2024, ~$1.0M |
| [`2024-08-YodlRouter_exp`](2024-08-YodlRouter_exp/analysis.md) | Yodl Router ETH | Aug 2024, ~47.8K USDC |
| [`2024-08-Zenterest_exp`](2024-08-Zenterest_exp/analysis.md) | Zenterest ETH | 16 Aug 2024, ~$21K |
| [`2024-08-unverified_667d_exp`](2024-08-unverified_667d_exp/analysis.md) | Unverified router 0x8DE7 BSC | 29 Aug 2024, ~10,464 DAI |
| [`2024-09-AIRBTC_exp`](2024-09-AIRBTC_exp/analysis.md) | AIRBTC BSC | 11 Sep 2024, ~$6.8K |
| [`2024-09-Bankroll_exp`](2024-09-Bankroll_exp/analysis.md) | Bankroll Network Stack BSC | Sep 2024, ~404 WBNB |
| [`2024-09-Bedrock_DeFi_exp`](2024-09-Bedrock_DeFi_exp/analysis.md) | Bedrock DeFi uniBTC ETH | 26 Sep 2024, ~$1.7M (~649.6 WETH PoC) |
| [`2024-09-Caterpillar_Coin_CUT_exp`](2024-09-Caterpillar_Coin_CUT_exp/analysis.md) | Caterpillar Coin CUT BSC | 10 Sep 2024, ~$1.26M |
| [`2024-09-DOGGO_exp`](2024-09-DOGGO_exp/analysis.md) | DOGGO ETH | 20 Sep 2024, ~$7K (~2.72 ETH) |
| [`2024-09-HANAToken_exp`](2024-09-HANAToken_exp/analysis.md) | HANA Token ETH | 25 Sep 2024, ~$283 |
| [`2024-09-INUMI_exp`](2024-09-INUMI_exp/analysis.md) | INUMI ETH | 11 Sep 2024, ~$11K (5 ETH) |
| [`2024-09-MARA_exp`](2024-09-MARA_exp/analysis.md) | MARA BSC | Sep 2024, ~8.8 WBNB ~$4.8K |
| [`2024-09-OTSeaStaking_exp`](2024-09-OTSeaStaking_exp/analysis.md) | OTSea Staking ETH | Sep 2024, ~$26K (43.9M OTSea) |
| [`2024-09-OnyxDAO_exp`](2024-09-OnyxDAO_exp/analysis.md) | Onyx Protocol ETH | 26 Sep 2024, ~$3.8M |
| [`2024-09-PLN_exp`](2024-09-PLN_exp/analysis.md) | Planet Finance PLN ETH | 5 Sep 2024, ~$400K (164.99 WETH) |
| [`2024-09-Penpiexyzio_exp`](2024-09-Penpiexyzio_exp/analysis.md) | Penpie ETH | 3 Sep 2024, ~$27.3M (~$5.6M PoC) |
| [`2024-09-PestoToken_exp`](2024-09-PestoToken_exp/analysis.md) | PESTO ETH | 23 Sep 2024, ~0.5 ETH |
| [`2024-09-Pythia_exp`](2024-09-Pythia_exp/analysis.md) | Pythia Staking ETH | Sep 2024, ~21 ETH |
| [`2024-09-Shezmu_exp`](2024-09-Shezmu_exp/analysis.md) | Shezmu ETH | 20–21 Sep 2024, ~$4.9M |
| [`2024-09-WXETA_exp`](2024-09-WXETA_exp/analysis.md) | WXETA (Diamond) BSC | 15 Sep 2024, ~$110K (88.3 WBNB) |
| [`2024-09-unverified_03f9_exp`](2024-09-unverified_03f9_exp/analysis.md) | Unverified helper 0x03F9 ETH | 12 Sep 2024, 0.737 WETH ~$1.7K |
| [`2024-09-unverified_16d0`](2024-09-unverified_16d0/analysis.md) | Unverified 0x16D0 ETH | 4 Sep 2024, ~329 USDT |
| [`2024-09-unverified_5697_exp`](2024-09-unverified_5697_exp/analysis.md) | Sniper bot 0x5697 ETH | 13 Sep 2024, ~5.05 WETH ~$12K |
| [`2024-09-unverified_766a_exp`](2024-09-unverified_766a_exp/analysis.md) | Swap helper 0x71cd BSC | 18 Sep 2024, ~0.184 WBNB |
| [`2024-09-unverified_a89f_exp`](2024-09-unverified_a89f_exp/analysis.md) | MEV router 0xb309 ETH | 4 Sep 2024, 0.36 WETH |
| [`2024-10-AIZPTToken_exp`](2024-10-AIZPTToken_exp/analysis.md) | AIZPT314 BSC | 5 Oct 2024, ~34.9 WBNB ~$20K |
| [`2024-10-BUBAI_exp`](2024-10-BUBAI_exp/analysis.md) | Ora AI (ORAAI) ETH | ~29 Oct 2024, ~45.9 WETH ~$131K |
| [`2024-10-CompoundFork_exploit`](2024-10-CompoundFork_exploit/analysis.md) | Pike Finance uSUI (Compound fork) Base | 24 Oct 2024, ~$1M (~256 WETH PoC) |
| [`2024-10-Erc20transfer_exp`](2024-10-Erc20transfer_exp/analysis.md) | Erc20transfer helper ETH | 22 Oct 2024, ~14,773 USDC |
| [`2024-10-FireToken_exp`](2024-10-FireToken_exp/analysis.md) | FireToken ETH | Oct 2024, ~8.46 WETH ~$20K |
| [`2024-10-HYDT_exp`](2024-10-HYDT_exp/analysis.md) | HYDT Protocol BSC | 10 Oct 2024, ~5,703 USDT |
| [`2024-10-LavaLending_exp`](2024-10-LavaLending_exp/analysis.md) | Lava Lending Arbitrum | Oct 2024, ~$131.8K |
| [`2024-10-MorphoBlue_exp`](2024-10-MorphoBlue_exp/analysis.md) | Morpho Blue PAXG market ETH | 13 Oct 2024, ~229.6K USDC |
| [`2024-10-P719Token_exp`](2024-10-P719Token_exp/analysis.md) | P719 BSC | 11 Oct 2024, ~547 BNB ~$312K |
| [`2024-10-SASHAToken_exp`](2024-10-SASHAToken_exp/analysis.md) | SASHA Token ETH | Oct 2024, ~249 WETH ~$600K |
| [`2024-10-VISTA_exp`](2024-10-VISTA_exp/analysis.md) | Vista Finance BSC | 21 Oct 2024, ~29K USDT (~32.7K PoC) |
| [`2024-11-Ak1111_exp`](2024-11-Ak1111_exp/analysis.md) | AkashaOFT (AK1111) BSC | 24 Nov 2024, ~15.9K USDT (~$31.5K total) |
| [`2024-11-ChiSale_exp`](2024-11-ChiSale_exp/analysis.md) | ChiSale ETH | 7 Nov 2024, ~5.78 ETH ~$16.3K |
| [`2024-11-CoW_exp`](2024-11-CoW_exp/analysis.md) | CoW Protocol solver router ETH | Nov 2024, 5.37 WETH (~$59K campaign) |
| [`2024-11-DeltaPrime_exp`](2024-11-DeltaPrime_exp/analysis.md) | DeltaPrime Arbitrum | 11 Nov 2024, ~$4.75M (~66.6 WETH PoC) |
| [`2024-11-MFT_exp`](2024-11-MFT_exp/analysis.md) | MFT BSC | 17 Nov 2024, ~33.7K USDT |
| [`2024-11-MainnetSettler_exp`](2024-11-MainnetSettler_exp/analysis.md) | 0x Settler ETH | 21 Nov 2024, ~$66K |
| [`2024-11-Matez_exp`](2024-11-Matez_exp/analysis.md) | Matez Staking BSC | Nov 2024, ~$80K |
| [`2024-11-NFTG_exp`](2024-11-NFTG_exp/analysis.md) | NFTG Presale BSC | 26 Nov 2024, ~10,044 USDT |
| [`2024-11-PolterFinance_exploit`](2024-11-PolterFinance_exploit/analysis.md) | Polter Finance Fantom | 16 Nov 2024, ~$7M |
| [`2024-11-RPP_exp`](2024-11-RPP_exp/analysis.md) | RichPip BSC | ~5 Nov 2024, ~$14.1K |
| [`2024-11-VRug_exp`](2024-11-VRug_exp/analysis.md) | VRUG ETH | 7 Nov 2024, ~2.9 WETH ~$8.4K |
| [`2024-11-X319_exp`](2024-11-X319_exp/analysis.md) | Stake319 (X319) BSC | 9 Nov 2024, ~20.85 BNB ~$12.9K |
| [`2024-11-proxy_b7e1_exp`](2024-11-proxy_b7e1_exp/analysis.md) | ERC1967Proxy 0xb7E1 BSC | 24 Nov 2024, ~8.5K USDT |
| [`2024-11-vETH_exp`](2024-11-vETH_exp/analysis.md) | vETH / Lambo.win ETH | 14 Nov 2024, ~$447K (132.5 ETH PoC) |
| [`2024-12-BTC24H_exp`](2024-12-BTC24H_exp/analysis.md) | BTC24H Lock Polygon | 16 Dec 2024, ~$85.7K |
| [`2024-12-Bizness_exp`](2024-12-Bizness_exp/analysis.md) | Bizness Locker Base | 28 Dec 2024, ~$15.7K |
| [`2024-12-CloberDEX_exp`](2024-12-CloberDEX_exp/analysis.md) | Clober DEX Rebalancer Base | Dec 2024, ~$501K (133.71 WETH) |
| [`2024-12-FEGSmartBridge_exp`](2024-12-FEGSmartBridge_exp/analysis.md) | FEG SmartBridge (ETH/BSC/Base) | 29 Dec 2024, ~$1M+ multi-chain |
| [`2024-12-GemPadLock_exp`](2024-12-GemPadLock_exp/analysis.md) | GemPadLock (ETH/BSC/Base) | 17 Dec 2024, ~$2M multi-chain |
| [`2024-12-JHY_exp`](2024-12-JHY_exp/analysis.md) | JHY Token BSC | 14 Dec 2024, ~11.2K USDT |
| [`2024-12-LABUBU_exp`](2024-12-LABUBU_exp/analysis.md) | LABUBU BSC | 10 Dec 2024, ~17.4 BNB (~$12K) |
| [`2024-12-Moonhacker_exp`](2024-12-Moonhacker_exp/analysis.md) | MoonHacker Vault Optimism | 23 Dec 2024, ~$318.9K (109K USDC PoC) |
| [`2024-12-Pledge_exp`](2024-12-Pledge_exp/analysis.md) | Pledge BSC | Dec 2024, ~$15K |
| [`2024-12-SlurpyCoin_exp`](2024-12-SlurpyCoin_exp/analysis.md) | SlurpyCoin BSC | ~18 Dec 2024, ~$3K (7.41 BNB PoC) |

## 2025

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2025-01-98Token_exp`](2025-01-98Token_exp/analysis.md) | 98Token BSC | 4 Jan 2025, ~28K USDT |
| [`2025-01-AIXBTForcedSwap_exp`](2025-01-AIXBTForcedSwap_exp/analysis.md) | AIXBT forced-swap Base | Jan 2025, ~13.6K USDC |
| [`2025-01-Ast_exp`](2025-01-Ast_exp/analysis.md) | AST Token BSC | 21 Jan 2025, ~$65K (65K BUSD) |
| [`2025-01-HORS_exp`](2025-01-HORS_exp/analysis.md) | HORS BSC | 8 Jan 2025, ~14.8 WBNB (~$10.4K) |
| [`2025-01-IPC_exp`](2025-01-IPC_exp/analysis.md) | AI IPC Token BSC | 7 Jan 2025, ~$590K (591.9K USDT) |
| [`2025-01-IdolsNFT_exp`](2025-01-IdolsNFT_exp/analysis.md) | The Idols NFT ETH | 16 Jan 2025, ~$329K (97 stETH) |
| [`2025-01-JPulsepot_exp`](2025-01-JPulsepot_exp/analysis.md) | JPulsepot/FortuneWheel BSC | 10 Jan 2025, ~$21.5K (30.97 WBNB) |
| [`2025-01-LAURAToken_exp`](2025-01-LAURAToken_exp/analysis.md) | LAURA PumpToken ETH | 1 Jan 2025, ~$41.2K (12.34 ETH) |
| [`2025-01-LPMine_exp`](2025-01-LPMine_exp/analysis.md) | LPMine BSC | 8 Jan 2025, ~$24K |
| [`2025-01-MCAI_exp`](2025-01-MCAI_exp/analysis.md) | MCAI ETH | Jan 2025, ~12.03 ETH |
| [`2025-01-Mosca2_exp`](2025-01-Mosca2_exp/analysis.md) | Mosca2 BSC | 13 Jan 2025, ~$37.6K |
| [`2025-01-Mosca_exp`](2025-01-Mosca_exp/analysis.md) | Mosca BSC | 6 Jan 2025, ~$19K |
| [`2025-01-ODOS_exp`](2025-01-ODOS_exp/analysis.md) | Odos Limit Order Router Base | 24 Jan 2025, ~$15.6K (15.58K USDC) |
| [`2025-01-Paribus_exp`](2025-01-Paribus_exp/analysis.md) | Paribus Arbitrum | 18 Jan 2025, ~$86K |
| [`2025-01-RoulettePotV2_exp`](2025-01-RoulettePotV2_exp/analysis.md) | RoulettePotV2 BSC | 11 Jan 2025, ~$27.7K (39.52 WBNB) |
| [`2025-01-Unilend_exp`](2025-01-Unilend_exp/analysis.md) | UniLend V2 ETH | 12 Jan 2025, ~$200K (60.67 stETH) |
| [`2025-01-sorraStaking`](2025-01-sorraStaking/analysis.md) | Sorra Staking ETH | Jan 2025, ~8 ETH |
| [`2025-02-BankX_exp`](2025-02-BankX_exp/analysis.md) | BankX Router BSC | 8 Feb 2025, ~$43K (7 BNB PoC) |
| [`2025-02-Bybit_exp`](2025-02-Bybit_exp/analysis.md) | Bybit cold wallet ETH | 21 Feb 2025, ~$1.46–1.5B |
| [`2025-02-FourMeme_exp`](2025-02-FourMeme_exp/analysis.md) | Four.meme launchpad BSC | 11 Feb 2025, ~$186K |
| [`2025-02-GMT7_exp`](2025-02-GMT7_exp/analysis.md) | GMT7 Helper BSC | Feb 2025, 16.75 BNB (~$10.1K) |
| [`2025-02-GoldReserve_exp`](2025-02-GoldReserve_exp/analysis.md) | GoldReserve BSC | Feb 2025, 12.74 BNB (~$7.3K) |
| [`2025-02-HegicOptions_exp`](2025-02-HegicOptions_exp/analysis.md) | Hegic V8888 Put Pool ETH | Feb 2025, ~$104M reported |
| [`2025-02-HenloKart_exp`](2025-02-HenloKart_exp/analysis.md) | HenloKart Base | Feb 2025, 0.59 ETH |
| [`2025-02-INVISTECH_exp`](2025-02-INVISTECH_exp/analysis.md) | INVISTECH BSC | Feb 2025, 5.14 WBNB |
| [`2025-02-LimitOrderProtocol_exp`](2025-02-LimitOrderProtocol_exp/analysis.md) | OpenOcean Limit Order Protocol Base | Feb 2025, 2.8M BRAINS |
| [`2025-02-PeapodsFinance_exp`](2025-02-PeapodsFinance_exp/analysis.md) | Peapods Finance ETH | Feb 2025, ~$3.5K (141 pOHM) |
| [`2025-02-Scorch_exp`](2025-02-Scorch_exp/analysis.md) | Scorch OTC ETH | 10 Feb 2025, 0.337 ETH |
| [`2025-02-StepHeroNFTs_exp`](2025-02-StepHeroNFTs_exp/analysis.md) | StepHeroNFTs BSC | Feb 2025, 137.9 BNB (~$92K) |
| [`2025-02-Venus_ZKSync_exp`](2025-02-Venus_ZKSync_exp/analysis.md) | Venus zkSync Era | Feb 2025, 86.72 WETH (~$201.6K) |
| [`2025-02-unverified_35bc_exp`](2025-02-unverified_35bc_exp/analysis.md) | Unverified slot staking BSC | ~22 Feb 2025, 10.2 BNB (~$6.7K) |
| [`2025-02-unverified_d4f1_exp`](2025-02-unverified_d4f1_exp/analysis.md) | Unverified arb helper 0xD4F1 BSC | 15 Feb 2025, 23.0 BNB (~$15.2K) |
| [`2025-03-Alkimiya_io_exp`](2025-03-Alkimiya_io_exp/analysis.md) | Alkimiya SilicaPools ETH | Mar 2025, ~$95.5K (1.14 WBTC) |
| [`2025-03-BBXToken_exp`](2025-03-BBXToken_exp/analysis.md) | BBX Token BSC | Mar 2025, ~11.7K BUSD |
| [`2025-03-DCFToken_exp`](2025-03-DCFToken_exp/analysis.md) | DCF Token BSC | ~24 Nov 2024, ~$442K |
| [`2025-03-DUCKVADER_exp`](2025-03-DUCKVADER_exp/analysis.md) | DUCKVADER Base | 11 Mar 2025, 0.98 ETH PoC (~5 ETH live) |
| [`2025-03-H2O_exp`](2025-03-H2O_exp/analysis.md) | H2O Token BSC | Mar 2025, 22,470 BUSD |
| [`2025-03-LeverageSIR_exp`](2025-03-LeverageSIR_exp/analysis.md) | SIR (Leverage) Vault ETH | 30 Mar 2025, ~$353.8K |
| [`2025-03-OneInchFusionV1SettlementHack.sol_exp`](2025-03-OneInchFusionV1SettlementHack.sol_exp/analysis.md) | 1inch Fusion V1 Settlement ETH | Mar 2025, ~$4.5M (1M USDC PoC) |
| [`2025-03-PTM_exp`](2025-03-PTM_exp/analysis.md) | PTM Phoenix To Moon BSC | 6 Mar 2025, 552.63 USDT |
| [`2025-03-Pump_exp`](2025-03-Pump_exp/analysis.md) | Pump/TiPTAG launchpad BSC | Mar 2025, 11.29 BNB (~$6.4K) |
| [`2025-03-RnsPay_exp`](2025-03-RnsPay_exp/analysis.md) | RnsPay ETH | 6 Mar 2025, 1,050 USDC |
| [`2025-03-SBRToken_exp`](2025-03-SBRToken_exp/analysis.md) | SBR Token ETH | 7 Mar 2025, 8.495 ETH |
| [`2025-03-StackMarket_exp`](2025-03-StackMarket_exp/analysis.md) | StackMarket Base | Mar 2025, 0.56 WETH |
| [`2025-03-UNI_exp`](2025-03-UNI_exp/analysis.md) | SamPrisonman (SBF) ETH | Mar 2025, 6.58 WETH (~$14K) |
| [`2025-03-YziAIToken_exp`](2025-03-YziAIToken_exp/analysis.md) | Yzi AI (YziAI) BSC | 27 Mar 2025, 376.07 BNB (~$222K) |
| [`2025-03-ZeroExSettler_exp`](2025-03-ZeroExSettler_exp/analysis.md) | 0x MainnetSettler ETH | Mar 2025, 3,008 USDT |
| [`2025-03-unverified_3f27_exp`](2025-03-unverified_3f27_exp/analysis.md) | SWT token Avalanche | Mar 2025, ~0.40 WAVAX |
| [`2025-03-unverified_de7c_exp`](2025-03-unverified_de7c_exp/analysis.md) | Unverified swapit helper Base | Mar 2025, 980.32 USDC |
| [`2025-03-wKeyDAO_exp`](2025-03-wKeyDAO_exp/analysis.md) | wkeyDAO presale BSC | Mar 2025, +59.5K BUSD PoC |
| [`2025-04-AIRWA_exp`](2025-04-AIRWA_exp/analysis.md) | AIRWA BSC | ~3 Apr 2025, ~56.7 BNB (~$34.2K) |
| [`2025-04-AmpKashi_exp`](2025-04-AmpKashi_exp/analysis.md) | AmpKashi (Kashi AMP/USDC) ETH | Apr 2025, 572.31 USDC |
| [`2025-04-AventaRewardClaim_exp`](2025-04-AventaRewardClaim_exp/analysis.md) | Aventa / IntelliQuant ETH | 27 Apr 2025, ~16M AVENTA (~3.9 ETH) |
| [`2025-04-BTNFT_exp`](2025-04-BTNFT_exp/analysis.md) | BTNFT BSC | ~18 Apr 2025, 19,025.92 BUSD |
| [`2025-04-ImpermaxV3_exp`](2025-04-ImpermaxV3_exp/analysis.md) | Impermax V3 Base | 26 Apr 2025, ~$300K (34.6 WETH PoC) |
| [`2025-04-Laundromat_exp`](2025-04-Laundromat_exp/analysis.md) | Laundromat mixer ETH | 8 Apr 2025, 1.0 ETH |
| [`2025-04-Lifeprotocol_exp`](2025-04-Lifeprotocol_exp/analysis.md) | Life Protocol BSC | Apr 2025, ~18,045 BUSD |
| [`2025-04-Roar_exp`](2025-04-Roar_exp/analysis.md) | R0AR Staking ETH | 16 Apr 2025, ~$777K (~493.7 ETH) |
| [`2025-04-Unverified_6077_exp`](2025-04-Unverified_6077_exp/analysis.md) | Unverified 0x6077 Base | Apr 2025, ~$62.3K |
| [`2025-04-YBToken_exp`](2025-04-YBToken_exp/analysis.md) | YB Token BSC | Apr 2025, 15,261.68 BUSD |
| [`2025-04-bitdog_exp`](2025-04-bitdog_exp/analysis.md) | BITDOG BSC | Apr 2025, 2.10 BNB |
| [`2025-04-flylong_exp`](2025-04-flylong_exp/analysis.md) | FlyLong (FLG) BSC | Apr 2025, 1.73 BNB |
| [`2025-04-multitransferswap_exp`](2025-04-multitransferswap_exp/analysis.md) | MultiTransferSwap ETH | Apr 2025, ~0.339 ETH |
| [`2025-04-tcdp_exp`](2025-04-tcdp_exp/analysis.md) | tCDP ETH | Apr 2025, ~2.02 ETH |
| [`2025-05-BetaPresale_exp`](2025-05-BetaPresale_exp/analysis.md) | Beta (BETA) Presale BSC | May 2025, 1.92 WBNB + 46.47 BUSD |
| [`2025-05-Corkprotocol_exp`](2025-05-Corkprotocol_exp/analysis.md) | Cork Protocol ETH | 28 May 2025, ~$12M (3,760.88 wstETH) |
| [`2025-05-DogeAlliance_exp`](2025-05-DogeAlliance_exp/analysis.md) | DogeAlliance BSC | 31 May 2025, 1.5044 WBNB (~$990) |
| [`2025-05-Dumbo_exp`](2025-05-Dumbo_exp/analysis.md) | Dumbo BSC | May 2025, 628.45 BUSD |
| [`2025-05-IRYSAI_exp`](2025-05-IRYSAI_exp/analysis.md) | IRYSAI BSC | 20 May 2025, 107.46 WBNB (~$69.6K) |
| [`2025-05-KRCToken_pair_exp`](2025-05-KRCToken_pair_exp/analysis.md) | KRC Token BSC | 18 May 2025, 7,154.81 USDT |
| [`2025-05-MBUToken_exp`](2025-05-MBUToken_exp/analysis.md) | MBU Token BSC | May 2025, ~2,157,126 BUSD (~$2.16M) |
| [`2025-05-Nalakuvara_LotteryTicket50_exp`](2025-05-Nalakuvara_LotteryTicket50_exp/analysis.md) | Nalakuvara / LotteryTicketSwap50 Base | May 2025, +105,470 USDC |
| [`2025-05-RICE_exp`](2025-05-RICE_exp/analysis.md) | RICE / BentoBox clone Base | 24 May 2025, 34.52 WETH (~$88.1K) |
| [`2025-05-Unwarp_exp`](2025-05-Unwarp_exp/analysis.md) | Unwarp Base | May 2025, 3.9813 WETH (~$9K) |
| [`2025-05-UsualMoney_exp`](2025-05-UsualMoney_exp/analysis.md) | Usual Money ETH | 27 May 2025, ~15.925 WETH (~$43K) |
| [`2025-05-YDTtoken_exp`](2025-05-YDTtoken_exp/analysis.md) | YDT Token BSC | 25 May 2025, 41,337 USDT |
| [`2025-05-bitallx_exp`](2025-05-bitallx_exp/analysis.md) | BitallxSC BSC | May 2025, 2,029.47 USDT |
| [`2025-05-crosswise_exp`](2025-05-crosswise_exp/analysis.md) | Crosswise BSC | May 2025, ~4.16 WBNB |
| [`2025-05-unverified_0000_exp`](2025-05-unverified_0000_exp/analysis.md) | Unverified 0x0000 BSC | May 2025, ~5,658.46 USD |
| [`2025-05-unverified_91a1_exp`](2025-05-unverified_91a1_exp/analysis.md) | Unverified 0x91a1 Base | May 2025, 0.2083 ETH (~$551) |
| [`2025-06-AAVEBoost_exp`](2025-06-AAVEBoost_exp/analysis.md) | AaveBoost ETH | 12 Jun 2025, 48.6 AAVE (~$14.8K) |
| [`2025-06-BSCArbitraryCall0xb5cb_exp`](2025-06-BSCArbitraryCall0xb5cb_exp/analysis.md) | BSC MEV vault 0xB5CB BSC | ~25 Jun 2025, ~$1.1M (first tx) |
| [`2025-06-BankrollNetwork_exp`](2025-06-BankrollNetwork_exp/analysis.md) | BankrollNetworkStack BSC | 19 Jun 2025, 24.586 WBNB net |
| [`2025-06-BankrollStackPlus_exp`](2025-06-BankrollStackPlus_exp/analysis.md) | Bankroll Stack Plus ETH | Jun 2025, 933.93 LINK (~$12.2K) |
| [`2025-06-BankrollStack_exp`](2025-06-BankrollStack_exp/analysis.md) | BankrollNetworkStack BSC | Jun 2025, 5,385.81 BUSD |
| [`2025-06-BasePricePool_exp`](2025-06-BasePricePool_exp/analysis.md) | BasePricePool BSC | 19 Jun 2025, +800.97 USDT |
| [`2025-06-BitCrown_exp`](2025-06-BitCrown_exp/analysis.md) | BitCrown distributor BSC | Jun 2025, ~7,939 USDT |
| [`2025-06-FixedTokenBSwap_exp`](2025-06-FixedTokenBSwap_exp/analysis.md) | FixedTokenBSwap ETH | Jun 2025, 500 RTV (~$2,203) |
| [`2025-06-Gangsterfinance_exp`](2025-06-Gangsterfinance_exp/analysis.md) | Gangster Finance OG Vault BSC | Jun 2025, +0.1558 BTCB (~$16.5K) |
| [`2025-06-GradientMakerPool_exp`](2025-06-GradientMakerPool_exp/analysis.md) | Gradient Market Maker Pool ETH | Jun 2025, +3.0109 ETH (~$5K) |
| [`2025-06-HoldSafe_exp`](2025-06-HoldSafe_exp/analysis.md) | HoldSafe BSC | Jun 2025, 6.9668 WBNB (~$4,825) |
| [`2025-06-InitcodeFactoryFees_exp`](2025-06-InitcodeFactoryFees_exp/analysis.md) | InitcodeFactory ETH | Jun 2025, 0.9793 ETH (~$2,383) |
| [`2025-06-MetaPool_exp`](2025-06-MetaPool_exp/analysis.md) | Meta Pool mpETH ETH | 17 Jun 2025, ~94.7 ETH |
| [`2025-06-ParaSwapDAIApproval_exp`](2025-06-ParaSwapDAIApproval_exp/analysis.md) | ParaSwap Augustus ETH | 24 Jun 2025, 2,299 DAI (~$2,299) |
| [`2025-06-PegaBall_exp`](2025-06-PegaBall_exp/analysis.md) | PegaBall ETH | Jun 2025, ~0.579 ETH (~$1,513) |
| [`2025-06-ResupplyFi_exp`](2025-06-ResupplyFi_exp/analysis.md) | Resupply Finance ETH | 26 Jun 2025, ~9.6M USDC |
| [`2025-06-SiloFinance_exp`](2025-06-SiloFinance_exp/analysis.md) | Silo Finance ETH | Jun 2025, 224 WETH |
| [`2025-06-SinstakeZombie_exp`](2025-06-SinstakeZombie_exp/analysis.md) | SinstakeNetworkZombie BSC | 19 Jun 2025, +1.1016 WBNB (~$705) |
| [`2025-06-Stead_exp`](2025-06-Stead_exp/analysis.md) | Stead Farm Arbitrum | 29 Jun 2025, 135,000 STEAD (~$14.5K) |
| [`2025-06-TSAggregatorGeneric_exp`](2025-06-TSAggregatorGeneric_exp/analysis.md) | TSAggregatorGeneric BSC | Jun 2025, 1,300 USDT |
| [`2025-06-TokenFactory_exp`](2025-06-TokenFactory_exp/analysis.md) | TokenFactory BSC | Jun 2025, 1.006 WBNB (~$657) |
| [`2025-06-TokenVault_exp`](2025-06-TokenVault_exp/analysis.md) | Gangster Finance TokenVault BSC | 17 Jun 2025, +4.9836 WBNB (~$3,227) |
| [`2025-06-WaleCoin_exp`](2025-06-WaleCoin_exp/analysis.md) | WAL-E Coin BSC | Jun 2025, 1.4154 BNB (~$430) |
| [`2025-06-unverified_8490_exp`](2025-06-unverified_8490_exp/analysis.md) | MOMO buyback bot BSC | Jun 2025, 48,264.80 USD1 (~$48.3K) |
| [`2025-06-unverified_b5cb_exp`](2025-06-unverified_b5cb_exp/analysis.md) | b5cb0555 forwarder BSC | 25 Jun 2025, ~$35.3K (tx) |
| [`2025-07-ActivePoolScrvUsdUrgentRedemption_exp`](2025-07-ActivePoolScrvUsdUrgentRedemption_exp/analysis.md) | Liquity V2 scrvUSD branch ETH | 5 Jul 2025, 1.67 ETH (~$4,205) |
| [`2025-07-ActivePoolUrgentRedemption_exp`](2025-07-ActivePoolUrgentRedemption_exp/analysis.md) | Liquity V2 sUSDe branch ETH | 3 Jul 2025, 1.0385 ETH (~$2,696) |
| [`2025-07-AnyswapWETHPermit_exp`](2025-07-AnyswapWETHPermit_exp/analysis.md) | AnyswapV4Router ETH | 29 Jul 2025, 200 WETH |
| [`2025-07-ArcadiaRebalancer_exp`](2025-07-ArcadiaRebalancer_exp/analysis.md) | Arcadia RebalancerSpot Base | 15 Jul 2025, ~197.72 WETH (part of ~$2.5–3.6M) |
| [`2025-07-AvaxBIFKNPair_exp`](2025-07-AvaxBIFKNPair_exp/analysis.md) | BIFKN314 ERC-314 pair Avalanche | Jul 2025, +91.15 AVAX (~$2,423) |
| [`2025-07-BoJLeverageMarket_exp`](2025-07-BoJLeverageMarket_exp/analysis.md) | BoJ Leverage Market Base | Jul 2025, ~$7,227.59 |
| [`2025-07-EmptySetReserve_exp`](2025-07-EmptySetReserve_exp/analysis.md) | Empty Set Reserve ETH | Jul 2025, ~0.4157 ETH (~$1,510) |
| [`2025-07-FPC_exp`](2025-07-FPC_exp/analysis.md) | FPC Token BSC | Jul 2025, ~4.67M USDT |
| [`2025-07-MulticallWithETH_exp`](2025-07-MulticallWithETH_exp/analysis.md) | MulticallWithETH BSC | Jul 2025, 10,536.89 USDC |
| [`2025-07-RANTToken_exp`](2025-07-RANTToken_exp/analysis.md) | RANT Token BSC | 5 Jul 2025, +311.48 BNB (~$190K) |
| [`2025-07-SWAPPStaking_exp`](2025-07-SWAPPStaking_exp/analysis.md) | SWAPP Staking ETH | 20 Jul 2025, 1.29M cUSDC (~$32.2K) |
| [`2025-07-Stepp2p_exp`](2025-07-Stepp2p_exp/analysis.md) | Stepp2p BSC | 20 Jul 2025, +43,757 USDT |
| [`2025-07-StrategyLlamaLendConvex_exp`](2025-07-StrategyLlamaLendConvex_exp/analysis.md) | StrategyLlamaLendConvex ETH | Jul 2025, 563.12 USDC |
| [`2025-07-SuperRare_exp`](2025-07-SuperRare_exp/analysis.md) | SuperRare Staking ETH | 28 Jul 2025, ~$730K (11.9M RARE) |
| [`2025-07-UPENGBurnSync_exp`](2025-07-UPENGBurnSync_exp/analysis.md) | UPENG BSC | Jul 2025, ~1.5 WBNB |
| [`2025-07-Unverified670471_exp`](2025-07-Unverified670471_exp/analysis.md) | Unverified 0x670471 ETH | Jul 2025, 484.9 mETH (~$1,818) |
| [`2025-07-Unverified6883_exp`](2025-07-Unverified6883_exp/analysis.md) | Unverified 0x6883 ETH | Jul 2025, 0.2676 WETH (~$1,007) |
| [`2025-07-VDS_exp`](2025-07-VDS_exp/analysis.md) | VDS BSC | 16 Jul 2025, +11,136 BSC-USD |
| [`2025-07-WETC_Token_exp`](2025-07-WETC_Token_exp/analysis.md) | WETC Token BSC | 17 Jul 2025, +101,395 USDT |
| [`2025-07-WhereIsMyDragonTreasure_exp`](2025-07-WhereIsMyDragonTreasure_exp/analysis.md) | WhereIsMyDragonTreasure ETH | Jul 2025, 12.776 ETH (~$47.5K) |
| [`2025-07-gmx_exp`](2025-07-gmx_exp/analysis.md) | GMX v1 Arbitrum | 9 Jul 2025, ~$41M |
| [`2025-07-unverified_54cd_exp`](2025-07-unverified_54cd_exp/analysis.md) | weETH LRT minter 0x54Cd ETH | 5 Jul 2025, 106.93 weETH (~$285.7K) |
| [`2025-07-unverified_8fd3_exp`](2025-07-unverified_8fd3_exp/analysis.md) | Unverified 0x8Fd3 BSC | Jul 2025, 502.42 USDT |
| [`2025-08-0x8d2e_exp`](2025-08-0x8d2e_exp/analysis.md) | 0x8d2e Base | 20 Aug 2025, 40,000 USDC |
| [`2025-08-0xf340_exp`](2025-08-0xf340_exp/analysis.md) | 0xf340 VRF proxy ETH | 27 Aug 2025, 160 LINK (~$4,000) |
| [`2025-08-ABCCApp_exp`](2025-08-ABCCApp_exp/analysis.md) | ABCCApp BSC | 23 Aug 2025, +10,062.26 BUSD |
| [`2025-08-ArbitrumBaseSwapper_exp`](2025-08-ArbitrumBaseSwapper_exp/analysis.md) | ArbitrumBaseSwapper Arbitrum | Aug 2025, ~$1,847.33 |
| [`2025-08-AutoPooledTradingBot_exp`](2025-08-AutoPooledTradingBot_exp/analysis.md) | AutoPooledTradingBot ETH | Aug 2025, 0.152 ETH |
| [`2025-08-BaseBebopSettlement_exp`](2025-08-BaseBebopSettlement_exp/analysis.md) | BaseBebopSettlement Base | Aug 2025, ~$3,875.46 (1,000 USDC + 901.47 uXRP) |
| [`2025-08-BaseCallback0x8d2e_exp`](2025-08-BaseCallback0x8d2e_exp/analysis.md) | BaseCallback 0x8d2e Base | Aug 2025, 40,000 USDC |
| [`2025-08-Bebop_dex_exp`](2025-08-Bebop_dex_exp/analysis.md) | Bebop settlement Arbitrum | 12 Aug 2025, 20,069.56 USDC |
| [`2025-08-BeefyZapRouter_exp`](2025-08-BeefyZapRouter_exp/analysis.md) | Beefy Zap Router Arbitrum | Aug 2025, ~$6,584.95 |
| [`2025-08-BscInitcodeToken_exp`](2025-08-BscInitcodeToken_exp/analysis.md) | BscInitcodeToken BSC | Aug 2025, ~0.913 WBNB (~$700) |
| [`2025-08-EquilibriaEPendle_exp`](2025-08-EquilibriaEPendle_exp/analysis.md) | Equilibria EPendle vault ETH | Aug 2025, 13.2889 ETH (~$62.7K) |
| [`2025-08-EverValueCoin_exp`](2025-08-EverValueCoin_exp/analysis.md) | EverValueCoin OrderBookFactory Arbitrum | 30 Aug 2025, +1.19331 WBTC (~$130K) |
| [`2025-08-Grizzifi_exp`](2025-08-Grizzifi_exp/analysis.md) | Grizzifi BSC | Aug 2025, ~$61K BSC-USD |
| [`2025-08-Hexotic_exp`](2025-08-Hexotic_exp/analysis.md) | Hexotic ETH | Aug 2025, +0.12242 ETH (~$500) |
| [`2025-08-MulticallWithXera_exp`](2025-08-MulticallWithXera_exp/analysis.md) | MulticallWithXera BSC | Aug 2025, +41.0347 WBNB (~$17K) |
| [`2025-08-MyCoinMaster_exp`](2025-08-MyCoinMaster_exp/analysis.md) | MyCoinMaster BSC | Aug 2025, 653.63 USDT |
| [`2025-08-PDZ_exp`](2025-08-PDZ_exp/analysis.md) | PDZ / TB Build BSC | Aug 2025, 3.3 BNB |
| [`2025-08-PendleReflector_exp`](2025-08-PendleReflector_exp/analysis.md) | Pendle Reflector Arbitrum | Aug 2025, ~$2,304.18 |
| [`2025-08-PresaleV5_exp`](2025-08-PresaleV5_exp/analysis.md) | PresaleV5 ETH | 18 Aug 2025, 2.3157 ETH |
| [`2025-08-SizeCredit_exp`](2025-08-SizeCredit_exp/analysis.md) | Size Credit LeverageUp ETH | Aug 2025, ~$19.7K (20,000 PT-wstUSR) |
| [`2025-08-SizeFlashLoanLooping_exp`](2025-08-SizeFlashLoanLooping_exp/analysis.md) | Size Credit FlashLoanLooping ETH | 19 Aug 2025, 540.58 PT-wstUSR (~$533) |
| [`2025-08-WXC_Token_exp`](2025-08-WXC_Token_exp/analysis.md) | WXC Token BSC | 11 Aug 2025, +37.55 WBNB |
| [`2025-08-YuliAI_exp`](2025-08-YuliAI_exp/analysis.md) | YuliAI buyback BSC | 13 Aug 2025, +78,799.93 USDT (~$78.8K) |
| [`2025-08-coinbase_exp`](2025-08-coinbase_exp/analysis.md) | Coinbase fee account / 0x Settler ETH | 13 Aug 2025, ~$300K (105,493.58 ANDY leg) |
| [`2025-08-d3xai_exp`](2025-08-d3xai_exp/analysis.md) | D3X AI swap desk BSC | Aug 2025, 190 BNB (~135,919 USDT) |
| [`2025-08-unverified_6f7a_exp`](2025-08-unverified_6f7a_exp/analysis.md) | Unverified 0x6f7a proxy ETH | Aug 2025, 7,630.46 USD reported |
| [`2025-08-unverified_d132_exp`](2025-08-unverified_d132_exp/analysis.md) | Unverified 0xd132 Polygon swap router | Aug 2025, 3,131.11 DAI |
| [`2025-09-Kame_exp`](2025-09-Kame_exp/analysis.md) | Kame Aggregator Sei | Sep 2025, ~$1.32M (PoC 18,167.88 USDC) |
| [`2025-09-NGP_exp`](2025-09-NGP_exp/analysis.md) | NGP Token BSC | Sep 2025, ~493,467 USDT single tx |
| [`2025-10-BaseSwapCallback_exp`](2025-10-BaseSwapCallback_exp/analysis.md) | BaseSwapCallback Base | ~30 Oct 2025, ~55.51 WETH (~$220K) |
| [`2025-10-MIMSpell3_exp`](2025-10-MIMSpell3_exp/analysis.md) | MIM Spell MIMSpell3 ETH | 4 Oct 2025, 1,793,766 MIM (~$1.7M) |
| [`2025-10-SharwaFinance_exp`](2025-10-SharwaFinance_exp/analysis.md) | Sharwa Finance Arbitrum | Oct 2025, ~$146K |
| [`2025-10-TokenHolder_exp`](2025-10-TokenHolder_exp/analysis.md) | TokenHolder / BorrowerOperationsV6 BSC | Oct 2025, 20 WBNB/call |
| [`2025-11-BalancerV2_exp`](2025-11-BalancerV2_exp/analysis.md) | Balancer V2 ComposableStablePool ETH | 3 Nov 2025, ~$120M |
| [`2025-11-DRLVaultV3_exp`](2025-11-DRLVaultV3_exp/analysis.md) | DRLVaultV3 ETH | Nov 2025, ~$100K (100,000 USDC) |
| [`2025-11-Moonwell_exp`](2025-11-Moonwell_exp/analysis.md) | Moonwell Base | Nov 2025, ~$1M (~$88K single tx) |
| [`2025-12-RibbonMarginPool_exp`](2025-12-RibbonMarginPool_exp/analysis.md) | Ribbon Finance MarginPool ETH | 14 Dec 2025, ~$2.7M |
| [`2025-12-yETH_exp`](2025-12-yETH_exp/analysis.md) | yETH weighted stableswap ETH | Dec 2025, ~$9M (2,587 ETH-eq) |

## 2026

| Folder | Incident | Primary vulnerability | Sources |
|---|---|---|---|
| [`2026-01-MTToken_exp`](2026-01-MTToken_exp/analysis.md) | MTToken — BSC / 74,937,080 / Jan 2026 (fork at 74,937,079) | ~36,995.24 USDT net pool loss (gross USDT pulled from pair: ~226,722.24 USDT, the rest recycled to repay the f… |
| [`2026-01-PRXVT_exp`](2026-01-PRXVT_exp/analysis.md) | PRXVT — Base / 40,229,653 (PoC forks at 40,229,652) / January 2026 | ~32.8 ETH (drain of the PRXVT staking reward reserve; reward reserve at the fork block ≈ 2,493,223 PRXVT) |
| [`2026-01-SPRK_exp`](2026-01-SPRK_exp/analysis.md) | SPRK — Ethereum | ~$14.6K (alerter); PoC ~4.5 ETH net at attack-block reserve |
| [`2026-01-SynapLogic_exp`](2026-01-SynapLogic_exp/analysis.md) | SynapLogic — Base / fork 41,038,633 / January 2026 | ~27.65 ETH (ETH attack) + ~3,450 USDC (USDC attack) — entire sale-contract balances; a third project-team inci… |
| [`2026-01-Truebit_exp`](2026-01-Truebit_exp/analysis.md) | Truebit — Ethereum mainnet / 24,191,018 / 2026-01-08 | 8,539.41 ETH drained from the bonding-curve pool (the PoC starts with 1 ETH and ends with 8,540.41 ETH) |
| [`2026-01-futureswap_exp`](2026-01-futureswap_exp/analysis.md) | futureswap — Arbitrum One / 419,829,771 (fork at 419,829,770) / Jan 2026 (block.tim… | ~394,742.852305 USDC.e net attacker profit; victim drained of 197,436.748947 USDC.e of stable inventory + 67.5… |
| [`2026-01-makina_exp`](2026-01-makina_exp/analysis.md) | makina — Ethereum mainnet / fork at 24,273,361 (block-1) / January 2026 | ~$5.1M USDC drained from the DUSD/USDC pool (PoC reproduces $4,304,016 net profit over two runs; on-chain pool… |
| [`2026-02-FoomCash_Groth16_exp`](2026-02-FoomCash_Groth16_exp/analysis.md) | FoomCash_Groth16 — Ethereum mainnet / fork 24539649 (attack in 24539650) / 2026-02-26 | 19,695,576,757,802.19 FOOM (~$1.3M) — the FOOM Lottery pool drained to dust in one tx |
| [`2026-02-LAXO_Token_exp`](2026-02-LAXO_Token_exp/analysis.md) | LAXO_Token — BSC / 82,730,141 / Feb 2026 | ~137,320 USDT (BSC-USD) drained from the LAXO/USDT PancakeSwap pair |
| [`2026-02-Moonwell_exp`](2026-02-Moonwell_exp/analysis.md) | Moonwell — Base / ≈ block 42,194,664 (block ts 1771178675) / 2026-02-15 | ~$1.78M protocol-wide bad debt (cbETH $1.03M, WETH $479K, USDC $233K, EURC, cbBTC, cbXRP, DAI, USDS, AERO, MOR… |
| [`2026-02-XDKRecycle_exp`](2026-02-XDKRecycle_exp/analysis.md) | XDKRecycle — BSC / fork pinned at 81,556,795 / Feb 2026 | ~6.84 WBNB — 6.840316534082275362 WBNB (~$3–4K) forwarded to the attacker EOA, sourced from the manipulated XD… |
| [`2026-03-ATMBlindBox_exp`](2026-03-ATMBlindBox_exp/analysis.md) | ATMBlindBox — BNB Smart Chain / fork block 87,517,071 / March 2026 | ~13,000,000 ATM (~$99,000) reported; single attacker bet realized 285,000 ATM net profit per PoC reproduction… |
| [`2026-03-AlkemiEarn_exp`](2026-03-AlkemiEarn_exp/analysis.md) | AlkemiEarn — Ethereum mainnet / fork at 24,626,978 (attack block 24,626,979) / 2026… | 43.4540 ETH (~$43.45k+ at the time) drained from the AlkemiEarn WETH market |
| [`2026-03-Curve_LlamaLend_exp`](2026-03-Curve_LlamaLend_exp/analysis.md) | Curve_LlamaLend — Ethereum mainnet / 24,566,937 / Mar 2026 | ~$240,000 — extracted as 227,325.57 DOLA + 6.94 WETH |
| [`2026-03-DayContract_exp`](2026-03-DayContract_exp/analysis.md) | DayContract — BSC / 89,610,264 (fork at 89,610,263) / Mar 30, 2026 | ~$10.6K attacker profit; ~$29.7K protocol insolvency |
| [`2026-03-EST_exp`](2026-03-EST_exp/analysis.md) | EST — BSC / fork at block 89,060,336 (attack tx in block 89,060,337) / ~2026… | 150.16 WBNB (~150.2 WBNB per the incident header) — the entire WBNB reserve of the EST/WBNB PancakeSwap pair |
| [`2026-03-InfinitySix_exp`](2026-03-InfinitySix_exp/analysis.md) | InfinitySix — BSC / 89,703,286 (fork at 89,703,285) / Mar 31, 2026 | ~$273.8K USDT attacker profit (PoC net ~$277.2K without flash fees) |
| [`2026-03-MovieToken_exp`](2026-03-MovieToken_exp/analysis.md) | MovieToken — BSC | ~$242K (~381.7 WBNB) |
| [`2026-03-Revamp_exp`](2026-03-Revamp_exp/analysis.md) | Revamp — BNB Smart Chain / 87,423,340 / 2026-03 | 2.99 BNB (3.2078 BNB was the contract's entire native balance; ~2.9898 BNB is net attacker profit after flash-… |
| [`2026-03-Univ3CollateralToken_exp`](2026-03-Univ3CollateralToken_exp/analysis.md) | Univ3CollateralToken — Optimism / block 149,373,832 (fork) / 2026-03 | ~57,000 USD (USDC + USDC.e drained from the USDI reserve) |
| [`2026-03-VTSwapHook_exp`](2026-03-VTSwapHook_exp/analysis.md) | VTSwapHook — Arbitrum / 446,382,719 / March 2026 | 4,507,034.03 vATH + 2,007,935.14 ATH (per @KeyInfo) |
| [`2026-03-Venus_THE_exp`](2026-03-Venus_THE_exp/analysis.md) | Venus_THE — BSC / fork at 86,731,940 (attack block 86,731,941) / March 2026 | 913,858.26 CAKE + 1,972.53 WBNB borrowed onto the victim's account and walked off by the attacker (≈ low-seven… |
| [`2026-03-WUKONGStaking_exp`](2026-03-WUKONGStaking_exp/analysis.md) | WUKONGStaking — BSC · 86047027 · 2026-03-12 02:47 UTC | ~57.68 BNB (~$37.7K) on the main tx (attacker EOA net gain); a second tx drained ~$18K |
| [`2026-03-WhalebitOracleManipulation_exp`](2026-03-WhalebitOracleManipulation_exp/analysis.md) | WhalebitOracleManipulation — Polygon (chainId 137) / fork block 84,938,871 / March 2026 | 9,745.17 CES net intra-transaction profit (150,701.56 − 140,956.39 CES), drained out of Whalebit's level-staki… |
| [`2026-03-XocolatlLiquidator_exp`](2026-03-XocolatlLiquidator_exp/analysis.md) | XocolatlLiquidator — Base / 43,801,482 fork block (tx on Base) / March 2026 | 3.25 cbETH + 0.22 WETH (≈$11.2k at the time) |
| [`2026-03-bce_exp`](2026-03-bce_exp/analysis.md) | bce — BSC / fork block 88,215,292 / March 2026 | ~800,000 USDT (BCE/USDT pair drained to 259,506 wei of USDT; attacker realizes ~680,000 USDT net after a 15% s… |
| [`2026-03-dTRINITYdLEND_exp`](2026-03-dTRINITYdLEND_exp/analysis.md) | dTRINITYdLEND — Ethereum / fork parent 24,676,807 output.txt:460. A cbBTC oracle round… | 257,328.632216555425511184 dUSD borrowed and kept output.txt:456, output.txt:36341. Headline in the test is ~2… |
| [`2026-03-unverified_1304_exp`](2026-03-unverified_1304_exp/analysis.md) | unverified_1304 — Polygon (chainId 137) / block 84,291,586 / 2026-03 | 85,730 USDC (85,729 from CheckoutPool._POOL_EXCESS_ + 1 USDC held by the checkout) |
| [`2026-03-unverified_237d_exp`](2026-03-unverified_237d_exp/analysis.md) | unverified_237d — Ethereum mainnet / 24,664,322 / March 2026 | 0.28 ETH (≈ 0.2793 ETH net to attacker; 1.919 ETH drained from the wrapper pool) |
| [`2026-04-AaveRebalancerCreditDelegation_exp`](2026-04-AaveRebalancerCreditDelegation_exp/analysis.md) | AaveRebalancerCreditDelegation — Avalanche / 83,324,252 / 2026-04 | 6,999.99 WAVAX (~7,000 AVAX) [output.txt:1565] |
| [`2026-04-BlockchainBets_exp`](2026-04-BlockchainBets_exp/analysis.md) | BlockchainBets — Ethereum mainnet / fork 24979555 (attack in 24979556) / ~2026-04-28 | 17.568954659981801955 ETH (exact wei: 17568954659981801955) |
| [`2026-04-JUDAO_exp`](2026-04-JUDAO_exp/analysis.md) | JUDAO — BNB Smart Chain / 95,070,973 / 2026-04 | 205,259.49 USDT + 36 BNB (≈ $62k at the time) |
| [`2026-04-JuiceboxREVLoans_exp`](2026-04-JuiceboxREVLoans_exp/analysis.md) | JuiceboxREVLoans — Ethereum mainnet / fork block 24,917,718 / April 2026 | ~21.76 ETH — 21.764969886576733610 ETH drained from Juicebox revnet #3's treasury via JBMultiTerminal (attack… |
| [`2026-04-KipseliPropAMM_exp`](2026-04-KipseliPropAMM_exp/analysis.md) | KipseliPropAMM — Base (chainId 8453) / fork block 45,008,654 / April 2026 | 0.92610395 cbBTC (raw 92,610,395, 8 decimals) drained from a Kipseli-controlled cbBTC holder wallet — ≈ $70K a… |
| [`2026-04-MONA_LisaVault_exp`](2026-04-MONA_LisaVault_exp/analysis.md) | MONA_LisaVault — BSC / fork at 92,429,267 (attack at 92,429,268) / Apr 2026 | 20,357.8 USDT net to the attack contract + 10,000 MONA dividends, sourced from (a) 25,831.3 USDT redeemed out… |
| [`2026-04-PerpPair_exp`](2026-04-PerpPair_exp/analysis.md) | PerpPair — Linea / fork block 30,067,820 / Apr 2026 | 165,617.735181 USDC net profit asserted by the PoC (the real-world incident is quoted at ~165,647.74 USDC). US… |
| [`2026-04-QNT_EIP7702_BatchCall_exp`](2026-04-QNT_EIP7702_BatchCall_exp/analysis.md) | QNT_EIP7702_BatchCall — Ethereum mainnet / fork 24978302 (attack in 24978303) / ~2026-04-29 | 1,988.546547972979064297 QNT (exact wei: 1988546547972979064297) → swapped to ~54.93 ETH |
| [`2026-04-RWAVault_exp`](2026-04-RWAVault_exp/analysis.md) | RWAVault — Ethereum mainnet / fork block 24,979,315 / April 2026 | 398,655.47 USDC total vault outflow (392,763.999994 USDC principal pulled to the attacker + 5,891.472458 USDC… |
| [`2026-04-SaturnProtocol_exp`](2026-04-SaturnProtocol_exp/analysis.md) | SaturnProtocol — Ethereum mainnet / fork block 25,322,900 (≈ 2026-06-15) / disclosed 20… | ~$35.7M TVL (DeFiLlama, 2026-04-14); totalAssets() ≈ $96.4M at fork block. SAT-001 freezes 100% of withdrawals… |
| [`2026-04-SingularityDynaVault_exp`](2026-04-SingularityDynaVault_exp/analysis.md) | SingularityDynaVault — Base / fork 45,183,966 → attack 45,183,967 / Apr 2026 | ~$413,132 — 413,132.022315 USDC drained from the vault's reserves, plus ~31,174 residual MetaMorpho-A shares f… |
| [`2026-04-SquidMulticallAllowanceDrain_exp`](2026-04-SquidMulticallAllowanceDrain_exp/analysis.md) | SquidMulticallAllowanceDrain — BSC (chainId 56) / fork block 91,122,249 / April 2026 | 1.0 ETH (Binance-Peg ETH, 0x2170…33F8) drained from the victim in the reproduced transaction; per the public r… |
| [`2026-04-SubQuerySettings_exp`](2026-04-SubQuerySettings_exp/analysis.md) | SubQuerySettings — Base (chainId 8453) / fork block 44,590,468 / April 2026 | 218,070,478.035174175990999309 SQT (~218.07M SQT) transferred to the attacker, plus a 0.1% unbond fee of ~218,… |
| [`2026-04-TTSwapMarket_exp`](2026-04-TTSwapMarket_exp/analysis.md) | TTSwapMarket — Ethereum mainnet / fork 24991800 (attack in 24991801) / 2026-04-30 | 5.098626217469779632 ETH (exact PoC / on-chain profit after 8 WETH Balancer repay) |
| [`2026-04-ThetanutsVaultShareRounding_exp`](2026-04-ThetanutsVaultShareRounding_exp/analysis.md) | ThetanutsVaultShareRounding — Ethereum mainnet / fork block 24,923,218 / Apr 2026 | 0.15177162 WBTC (15,177,162 sats) drained from the Thetanuts BTC/USD vault's pre-existing balance — see attack… |
| [`2026-04-XLootStaking_exp`](2026-04-XLootStaking_exp/analysis.md) | XLootStaking — Ethereum mainnet / fork block 24,885,767 / Apr 2026 | 6.21 ETH total in the live incident; the extracted PoC nets 4.110409994732514492 ETH profit (output.txt:8) — r… |
| [`2026-04-YearnStETHAccumulator_exp`](2026-04-YearnStETHAccumulator_exp/analysis.md) | YearnStETHAccumulator — Ethereum mainnet / fork 24981716 (attack in 24981717) / 2026-04-29 | 429.210570004163139903 ETH (exact internal transfer / PoC profit) |
| [`2026-04-giddyvaultv3_compound_auth_exp`](2026-04-giddyvaultv3_compound_auth_exp/analysis.md) | giddyvaultv3_compound_auth — Ethereum mainnet / 24,942,491 / 2026-04 | ~$1.3M (in three YieldBasis gauge receipt tokens: ~3.53 g(yb-tBTC), ~6.94 g(yb-cbBTC), ~6.27 g(yb-WBTC)) |
| [`2026-04-unverified_a152_exp`](2026-04-unverified_a152_exp/analysis.md) | unverified_a152 — Ethereum mainnet / block 24,973,581 / ~2022-06 | 228,980.735023 USDT drained and consolidated to the attacker (PoC figure, output.txt:1565); @KeyInfo headline… |
| [`2026-05-AROS_exp`](2026-05-AROS_exp/analysis.md) | AROS — BSC / 101,353,585 / May 2026 | ~$295,314 — 295,314.04 USDT drained from the AROS/USDT PancakeSwap pair (the pool's entire ~301,279 USDT of ho… |
| [`2026-05-AdsharesBridge_exp`](2026-05-AdsharesBridge_exp/analysis.md) | AdsharesBridge — Ethereum mainnet / 25,102,963 / 2026-05-15 (block ts 1778877131 UTC) | ~$628K — 1,199,999.81 wADS minted from nothing (3 fake "wrap" mints) |
| [`2026-05-AurellionLabs_exp`](2026-05-AurellionLabs_exp/analysis.md) | AurellionLabs — Arbitrum One / fork 462014666 (attack in 462014667) / 2026-05-12 | 456,442.536622 USDC (~$456K) to attacker EOA |
| [`2026-05-BlastFOMOVault_exp`](2026-05-BlastFOMOVault_exp/analysis.md) | BlastFOMOVault — BSC / fork 97306496 (attack 97306497) / ~2026-05-09 | 1.289508079648543283 BNB offline (historical on-chain ~1.288418562948543283 BNB) |
| [`2026-05-BoostHook_exp`](2026-05-BoostHook_exp/analysis.md) | BoostHook — Ethereum mainnet / fork 25080847 (attack in 25080848) / 2026-05-13 | ~20.9329 WETH attacker profit; ≥38.327 ETH realized totalBadDebtETH; ~34.9 ETH residual open totalDebtETH afte… |
| [`2026-05-DxSale_exp`](2026-05-DxSale_exp/analysis.md) | DxSale — BSC / 100,806,731 / May 27–28, 2026 | ~$7.3M in BNB across 1,400+ locked LP positions (per public post-mortems) |
| [`2026-05-Ekubo_exp`](2026-05-Ekubo_exp/analysis.md) | Ekubo — Ethereum mainnet / 2026-05 (forked at the attack tx) | ~$1.4M — 17.0 WBTC (1,700,000,000 at 8 decimals) drained from a single approving user |
| [`2026-05-ElevateFi_exp`](2026-05-ElevateFi_exp/analysis.md) | ElevateFi — Polygon / fork at 87,132,216 (claim at 87,132,251) / May 2026 | ~$16,000 — 6,264.86 EFI paid out of the ElevateFi staking vault (asserted profit 6264864558928525376422 wei) |
| [`2026-05-FractalProtocol_exp`](2026-05-FractalProtocol_exp/analysis.md) | FractalProtocol — Arbitrum One / 465,420,021 / 2026-05-22 | 13,707.72 USDC.e (13,707,715,574 raw, 6 dp) — ≈ $13.7K, the entire withdrawal buffer + accrued yield of the Fr… |
| [`2026-05-HeisenbergHook_exp`](2026-05-HeisenbergHook_exp/analysis.md) | HeisenbergHook — Ethereum mainnet / fork 25059345 (attack in 25059346) / 2026-05-09 | 0.425919592403168892 ETH attacker profit (gas-free PoC; on-chain net after ~0.0044 ETH gas ≈ 0.421519 ETH) |
| [`2026-05-HumaCreditApprovalBypass_exp`](2026-05-HumaCreditApprovalBypass_exp/analysis.md) | HumaCreditApprovalBypass — Polygon (chainId 137) / fork block 86,725,403 / May 2026 | ~$101,390 — 82,315.571243 USDC + 19,074.730601 USDC.e drained from three Huma credit pools on Polygon |
| [`2026-05-INKFinance_exp`](2026-05-INKFinance_exp/analysis.md) | INKFinance — Polygon / 86,711,192 / 2026-05-11 07:24:54 UTC | ~$140,180 — 140,180.175562 USDT0 (the treasury's entire balance) |
| [`2026-05-JoeAgent_exp`](2026-05-JoeAgent_exp/analysis.md) | JoeAgent — BSC / 100,812,531 / May 27, 2026 | ~$45K — 62.5 BNB + 1,848,087 JOE drained from the protocol's pooled LP |
| [`2026-05-LegendaryMoneyMonNft_exp`](2026-05-LegendaryMoneyMonNft_exp/analysis.md) | LegendaryMoneyMonNft — BSC / 100,937,039 / May 28, 2026 | ~$85,519 — 24,306.53 MON drained from the NFT contract, swapped to 85,519.47 USDT |
| [`2026-05-MAPProtocol_exp`](2026-05-MAPProtocol_exp/analysis.md) | MAPProtocol — Ethereum mainnet / 25,137,571 / 2026-05-20 16:13:47 UTC | ~$180K — 1,000,000,000,000,000 MAPO (1e15 MAPO = 1e33 wei) minted out of thin air to the attacker |
| [`2026-05-MureDistribution_exp`](2026-05-MureDistribution_exp/analysis.md) | MureDistribution — Ethereum mainnet / 25,141,106 / May 2026 | ~5.45 ETH (≈ 4,848,683.8 QUEST drained from the victim, swapped to 5.4511 WETH) |
| [`2026-05-NewMarketTrading_exp`](2026-05-NewMarketTrading_exp/analysis.md) | NewMarketTrading — Ethereum / 25,170,513 / May 25, 2026 | ~$3.98M total across 88 Gnosis Safes on Ethereum / Base / Arbitrum. This PoC drains one Ethereum victim Safe:… |
| [`2026-05-ONTR_exp`](2026-05-ONTR_exp/analysis.md) | ONTR — Ethereum mainnet / fork 25193099 (attack in 25193100) / ~2026-05-29 | 49.480100697512152261 WETH (exact wei: 49480100697512152261) |
| [`2026-05-Renegade_exp`](2026-05-Renegade_exp/analysis.md) | Renegade — Arbitrum One / May 2026 | ~$210K — 26 ERC-20 tokens drained from the Darkpool. Largest: 104,383.59 USDC + 0.3466 WBTC (~$34.7K) + 10.276… |
| [`2026-05-SEAToken_exp`](2026-05-SEAToken_exp/analysis.md) | SEAToken — Arbitrum One / 2026-05-17 | ~$110K total across the attacker campaign — this single tx nets 13,904.94 USDT and drains 245,547,600.9 SEA (2… |
| [`2026-05-SKP_exp`](2026-05-SKP_exp/analysis.md) | SKP — BSC / 100,582,079 / May 26, 2026 | ~$212K USD — BTCB + USDT borrowed against artificially-inflated SKP collateral on Venus/Lista DAO |
| [`2026-05-SKP_exp2`](2026-05-SKP_exp2/analysis.md) | SKP2 — BSC / 100,582,079 (PoC forks at 100,582,078) / May 2026 | ~$212,195 USDT on-chain / +233,967.42 USDT net in this PoC (no flash-loan fees) — the SKP/USDT pool's real USD… |
| [`2026-05-SQTokenStaking_exp`](2026-05-SQTokenStaking_exp/analysis.md) | SQTokenStaking — BSC / 2026-05 (forked at the attack tx) | ~$346.1K — 346,137.03 USDT drained from the staking contract and its SQi/USDT pool |
| [`2026-05-Sat1Hook_exp`](2026-05-Sat1Hook_exp/analysis.md) | Sat1Hook — Ethereum · 25,050,731 · 2026-05-08 13:46:11 UTC | None demonstrated by the cited transactions |
| [`2026-05-SharwaMarginTrading_exp`](2026-05-SharwaMarginTrading_exp/analysis.md) | SharwaMarginTrading — Arbitrum One / fork block 458,233,155 / May 2026 | ~32.85K USDC (32,850 USDC, 6 decimals) |
| [`2026-05-SquidRouterModule_exp`](2026-05-SquidRouterModule_exp/analysis.md) | SquidRouterModule — Ethereum mainnet (chainId 1) / fork block 25,170,474 / May 2026 | 0.25361701 WBTC + 0.293599251 wTAO + ~0.0221 ETH (wrapped) + 0.000000000000001215 WETH — all converted to 0.56… |
| [`2026-05-TesseraSwap_exp`](2026-05-TesseraSwap_exp/analysis.md) | TesseraSwap — Base (chainId 8453) / fork block 46,175,320 / May 2026 | 13,065,334 USDC (6-decimals raw) ≈ $13.07 of USDC siphoned from the Tessera treasury *per attack transaction*,… |
| [`2026-05-TrustedVolumes_exp`](2026-05-TrustedVolumes_exp/analysis.md) | TrustedVolumes — Ethereum mainnet / 25,039,670 (tx index 8) / May 7, 2026 | ~$5.87M USD — 1,291.16 WETH + 206,282.45 USDT + 16.939 WBTC + 1,268,771.49 USDC drained from the victim resolv… |
| [`2026-05-VerusBridge_exp`](2026-05-VerusBridge_exp/analysis.md) | VerusBridge — Ethereum mainnet / 25,118,334 / May 18, 2026 | ~$11.58M — 1,625.367 ETH + 103.568 tBTC + 147,658.84 USDC drained from the bridge's Ethereum reserves |
| [`2026-05-WUSD_exp`](2026-05-WUSD_exp/analysis.md) | WUSD — Ethereum mainnet / 25,170,426 / May 25, 2026 | Reported ~$200K-class incident (free GLOVE emissions + LP drain across the on-chain campaign). Per 80-address… |
| [`2026-05-YSDAO_exp`](2026-05-YSDAO_exp/analysis.md) | YSDAO — BSC / 101,088,361 (forked at −1) / 2026-05-29 | ~19,490.91 USDT (≈ $19.49K) extracted from the YSDAO/USDT PancakeSwap V2 pair |
| [`2026-06-AIDC_exp`](2026-06-AIDC_exp/analysis.md) | AIDC — BSC / 106,926,103 / 2026-06 | ~220.13 WBNB (≈ $132k at BNB ≈ $600) |
| [`2026-06-AISOTHPresale_exp`](2026-06-AISOTHPresale_exp/analysis.md) | AISOTHPresale — BSC / 102,408,283 / June 2026 | 30,314.76 USDT profit to the attacker (30314760842915494215340 wei), extracted from the AIS/USDT PancakeSwap p… |
| [`2026-06-ATM_LP_Burn_exp`](2026-06-ATM_LP_Burn_exp/analysis.md) | ATM_LP_Burn — BSC (chainId 56) / fork block 105,692,847 / June 2026 | 1,603.99 WBNB redeemed out of the ATM/WBNB pair (~$1.6M-class drain of the pool's WBNB side + 100,000,000 ATM)… |
| [`2026-06-ATM_exp`](2026-06-ATM_exp/analysis.md) | ATM — BSC / drain block 102,072,357 / June 4, 2026 | ~$243,543 USDT gross drained from the ATM/USDT PancakeSwap pair in the cash-out tx (attacker net ≈ $89,224 aft… |
| [`2026-06-ATOHook_exp`](2026-06-ATOHook_exp/analysis.md) | ATOHook — Ethereum mainnet / fork 25244685 (first drain in 25244686) / ~2026-06-… | 14.411518807585587 ETH (exactly 200 × 0xffffffffffffff wei) |
| [`2026-06-AmbientCrocSwapDex_exp`](2026-06-AmbientCrocSwapDex_exp/analysis.md) | AmbientCrocSwapDex — Ethereum mainnet / fork block 25,266,404 / June 2026 | ~33.72 WETH + ~55,913.81 USDC extracted from Ambient's ETH/USDC pool in a single tx (33.722565733260544689 WET… |
| [`2026-06-AztecConnect_exp`](2026-06-AztecConnect_exp/analysis.md) | AztecConnect — Ethereum mainnet / fork pinned at 25,300,000 (output.txt:1690) / Jun 1… | ~$2.19M total drained from the dormant Aztec Connect privacy bridge. This PoC reproduces the 908.9873046279634… |
| [`2026-06-AztecEscapeHatch_exp`](2026-06-AztecEscapeHatch_exp/analysis.md) | AztecEscapeHatch — Ethereum mainnet / blocks 25,339,093 (ETH), 25,339,168 (DAI), 25,339,1… | ~$2.2M — 1,158 ETH + 150,000 DAI + 0.46963295 renBTC drained from the Aztec V1 rollup's pooled balances. renBT… |
| [`2026-06-AztecEscapeHatch_exp2`](2026-06-AztecEscapeHatch_exp2/analysis.md) | AztecEscapeHatch2 — Ethereum mainnet / fork 25,295,800 / Jun 22, 2026 | educational reproduction (the Connect contracts were already drained via exp1); disclosure Jun 22 2026 |
| [`2026-06-BOSS_exp`](2026-06-BOSS_exp/analysis.md) | BOSS — BSC (chainId 56) / fork block 102,671,877 / June 2026 | ~10,207.54 USDT (PoC nets 10,210.15 USDT to the attacker EOA) drained from the BOSS/USDT PancakeSwap pair |
| [`2026-06-BYToken_exp`](2026-06-BYToken_exp/analysis.md) | BYToken — BSC / 102,329,719 / June 4, 2026 | ~$87,402 — 146.60 WBNB drained from the BY/WBNB PancakeSwap pair |
| [`2026-06-CookFinanceIssuance_exp`](2026-06-CookFinanceIssuance_exp/analysis.md) | CookFinanceIssuance — BSC / 106,740,999 / June 2026 | ~2.82 BNB net profit to the attacker (2816924852223933205 wei), extracted from a Cook Finance CKToken's compon… |
| [`2026-06-DIP_exp`](2026-06-DIP_exp/analysis.md) | DIP — BSC / fork block 104,598,278 / June 2026 | ~111,097.59 USDC (PoC header); the trace asserts 111,102.04 USDC profit drained from the AIC/USDC routing pair… |
| [`2026-06-DLMC_exp`](2026-06-DLMC_exp/analysis.md) | DLMC — BSC (chainId 56) / fork block 106,091,606 / Jun 2026 | ~$222,560 — 222,560.22 USDT drained from DLMCToken's own USDT reserve (output.txt:337); the contract's USDT ba… |
| [`2026-06-DTXT_exp`](2026-06-DTXT_exp/analysis.md) | DTXT — BSC / 102,432,239 / June 2026 | ~35,041.11 USDT drained from the DTXT/USDT PancakeSwap pair (the pool's entire ~35,637 USDT reserve, net of th… |
| [`2026-06-GnosisPay_exp`](2026-06-GnosisPay_exp/analysis.md) | GnosisPay — Gnosis Chain (chainId 100) / fork 46468497 / 2026-06-01 | ~$265K across many Gnosis Pay Safes (CertiK; later public posts cite higher totals — reconcile on-chain) |
| [`2026-06-JB_exp`](2026-06-JB_exp/analysis.md) | JB — BSC (chainId 56) / fork 104,980,466 / June 2026 | 49,958.06 USDT — drained from the JB/USDT PancakeSwap pair via the JB gateway (BSC; 18-decimal BSC-USDT) |
| [`2026-06-JaredFromSubway_exp`](2026-06-JaredFromSubway_exp/analysis.md) | JaredFromSubway — 1,474.582523004994977792 WETH + 2,870,573.127680 USDC + 2,035,760.1558… | CertiK ~4,424 ETH (~$7.5M) after stables → ETH conversion; other outlets cite ~$7.5–15M class |
| [`2026-06-LBP_exp`](2026-06-LBP_exp/analysis.md) | LBP — BSC (chainId 56) / fork block 104,727,183 / June 2026 | 610.56 BNB total (≈ 592.41 BNB to the profit receiver + 5 BNB builder tip + gas/dust). Net asserted profit to… |
| [`2026-06-LixirPermitDrain_exp`](2026-06-LixirPermitDrain_exp/analysis.md) | LixirPermitDrain — Ethereum mainnet / 25,391,315 / 2026-06 | 2.60 ETH, 4,477.72 USDC, 3,609.95 USDT, 24,182.56 LIX (≈ $33k at the time) |
| [`2026-06-NovaBox_exp`](2026-06-NovaBox_exp/analysis.md) | NovaBox — Ethereum mainnet / fork @ 25,281,767 / June 2026 | 56.73 ETH drained from the NovaBox dividend pot (~56.729621359923131444 ETH net profit asserted by the PoC, ou… |
| [`2026-06-OLPC_exp`](2026-06-OLPC_exp/analysis.md) | OLPC — BSC (chainId 56) / fork block 105,326,392 / June 2026 | ~1,115,903.66 USDT drained — the OLPC/LABUBU pair's LABUBU reserve was routed out through WBNB into USDT (USDT… |
| [`2026-06-OceanBPoolSideStaking_exp`](2026-06-OceanBPoolSideStaking_exp/analysis.md) | OceanBPoolSideStaking — Polygon / 89,107,756 / 2026-06 | ~127,861 mOCEAN (minter-share / vesting token; attacker ends with 127,861.011180850512933264 mOCEAN from a 0 s… |
| [`2026-06-RoyalRoyalties_exp`](2026-06-RoyalRoyalties_exp/analysis.md) | RoyalRoyalties — Polygon (chainId 137) / fork 89,018,050 / June 2026 | 261,162.93 USDC — drained from the Royalties payout float on Polygon |
| [`2026-06-TOPBPool_exp`](2026-06-TOPBPool_exp/analysis.md) | TOPBPool — Ethereum mainnet / 25,279,891 / Jun 2026 | 944.195477215074054197 WETH (~944.20 WETH) drained from the Balancer TOP/WETH BPool; attacker net profit 944.2… |
| [`2026-06-ThetanutsFi_exp`](2026-06-ThetanutsFi_exp/analysis.md) | ThetanutsFi — Ethereum mainnet / 25,323,329 (PoC forks 25,323,328) / June 15, 2026 | ~$2.1M real-world (≈$2M rescued by a whitehat per the post-mortem). The reproduced PoC realises 105,471.499078… |
| [`2026-06-Thetanuts_exp`](2026-06-Thetanuts_exp/analysis.md) | Thetanuts — Ethereum mainnet / fork block 25,323,328 / Jun 2026 | 105,471.50 USDC drained (plus residual AVAX/BNB/MATIC component-vault shares forwarded to the profit receiver) |
| [`2026-06-Vault4626_exp`](2026-06-Vault4626_exp/analysis.md) | Vault4626 — Base / 47,958,574 / June 2026 | ~13.53 WETH profit (18366634484619156667 − 4837426434749649311 = 13529208039869487356 wei) |
| [`2026-06-WHALE_exp`](2026-06-WHALE_exp/analysis.md) | WHALE — BSC (chainId 56) / fork 104,744,230 / June 2026 | ~$3,460 — 3,460.42 USDT forwarded to the attacker EOA after repaying every borrow (output.txt:2249) |
| [`2026-07-BonzoLend_exp`](2026-07-BonzoLend_exp/analysis.md) | BonzoLend — Hedera mainnet (EVM chainId 295) / 2026-07-11 · PoC runs as pure-EVM t… | ~$9.05M Wallet A principal (BlockSec / Bonzo Finance; excludes ~$1.0M white-hat Wallet B) |
| [`2026-07-CompoundProvider_exp`](2026-07-CompoundProvider_exp/analysis.md) | CompoundProvider — Ethereum mainnet / fork 25535096 (pre-execute) / 2026-07-15 | 776,575.547933 USDC (drain #1 774,943.379409 + drain #2 1,632.168524) |
| [`2026-07-CrowdRingCircle_exp`](2026-07-CrowdRingCircle_exp/analysis.md) | CrowdRingCircle — BSC (chainId 56) / block 110,301,524 / 2026-07-16 | 201,359.443861203526776802 USDT (~$201.36K) extracted from the CRC/USDT PancakeSwap pair in this single reprod… |
| [`2026-07-DripsDaiHub_exp`](2026-07-DripsDaiHub_exp/analysis.md) | DripsDaiHub — Ethereum mainnet / fork 25529926 (attack in 25529927) / 2026-07-15 | 24,882.995421947667857715 DAI (full DaiReserve balance at attack block) |
| [`2026-07-Hinkal_exp`](2026-07-Hinkal_exp/analysis.md) | Hinkal — Ethereum mainnet / fork 25448344 / ~2026-07-02 | ~$800K–$822K USDC (+ other assets) drained from Hinkal privacy pool(s) |
| [`2026-07-IndexCoopExchangeIssuanceTOCTOU_exp`](2026-07-IndexCoopExchangeIssuanceTOCTOU_exp/analysis.md) | IndexCoopExchangeIssuanceTOCTOU — Ethereum mainnet / 25,644,620 (pre-attack fork) · exploit block 25,644… | ~\$9.6K USD (SlowMist TI). PoC drains residual EI inventory including ~436.70 LINK and ~425.11 UNI (output.txt… |
| [`2026-07-LULA_exp`](2026-07-LULA_exp/analysis.md) | LULA — BNB Chain | ~578,295 USDT |
| [`2026-07-LienFinance_exp`](2026-07-LienFinance_exp/analysis.md) | LienFinance — Ethereum | ~542,144 USDC |
| [`2026-07-LumiFinance_exp`](2026-07-LumiFinance_exp/analysis.md) | LumiFinance — Arbitrum One (chainId 42161) / fork block 483,389,833 / 2026-07-13 | Multi-asset drain across ~50 Sodium smart accounts (≈ $264k reported). This fork replay measures 44,444.42 LUA… |
| [`2026-07-NFTAuctionMarketplace_exp`](2026-07-NFTAuctionMarketplace_exp/analysis.md) | NFTAuctionMarketplace — BSC (chainId 56) / block 110,900,319 (fork block 110,900,318) / 2026-0… | 2.217610999999999999 BNB (~$4.15k) — the marketplace's *entire* escrowed BNB balance, drained to zero in one t… |
| [`2026-07-PerpetualProtocol_exp`](2026-07-PerpetualProtocol_exp/analysis.md) | PerpetualProtocol — Optimism (chainId 10) / block 154,311,432 (tx index 12) / 2026-07-16 1… | 3,062.213107 USDC.e (=$3,062.21) drained in this single transaction |
| [`2026-07-ProToken_exp`](2026-07-ProToken_exp/analysis.md) | ProToken — BNB Chain | ~605K USDT (~$8.2M cumulative) |
| [`2026-07-ProjektRewardVault_exp`](2026-07-ProjektRewardVault_exp/analysis.md) | ProjektRewardVault — Ethereum | ~301.7 ETH |
| [`2026-07-RWT_exp`](2026-07-RWT_exp/analysis.md) | RWT — BSC (chainId 56) / block 110,827,952 / ~2026-07-19 | ~118,069.28 USDT extracted in this reproduction (assertApproxEqAbs target ~118,000 USDT); the RWT/USDT pair's… |
| [`2026-07-Sodium_exp`](2026-07-Sodium_exp/analysis.md) | Sodium — Arbitrum One (chainId 42161) / block 483,046,805 / 2026-07-12 | ~11.76 ETH (~$21,200), drained from 300+ Sodium smart-wallet accounts in a single transaction |
| [`2026-07-SummerFi_exp`](2026-07-SummerFi_exp/analysis.md) | SummerFi — Ethereum / 25,471,347 / July 2026 | ~5.60M DAI reproduced on FleetA (5597682112787981084159961 wei); full incident ~6.02M incl. FleetB |
| [`2026-07-UnprotectedArbBot_exp`](2026-07-UnprotectedArbBot_exp/analysis.md) | UnprotectedArbBot — Base | ~16.623 WETH (~$31.7K) |
| [`2026-07-edel-xstock_exp`](2026-07-edel-xstock_exp/analysis.md) | edel-xstock — Ethereum / 25,434,061 / July 2026 | 204,215.57 USDC + multi-asset xStock wrappers (wSPYx/wQQQx/wMSTRx/wNVDAx/wTSLAx) |
| [`2026-08-AjnaFinance_exp`](2026-08-AjnaFinance_exp/analysis.md) | AjnaFinance — Ethereum / fork 25,854,887 (attack−1) / 2026-08-28 | ~$775K campaign across 7 Ajna ERC20 pools. This PoC is the cbETH/WETH instance: 48.127 cbETH seized for ~3.47… |
| [`2026-08-AllbridgeCctpPhantomDeposit_exp`](2026-08-AllbridgeCctpPhantomDeposit_exp/analysis.md) | AllbridgeCctpPhantomDeposit — Base (chainId 8453) | ~$191,156 USDC (router emptied). Attacker net ~189,751.55 USDC after 10 bp fee + Aave premium |
| [`2026-08-ArrakisFinance_exp`](2026-08-ArrakisFinance_exp/analysis.md) | ArrakisFinance — Ethereum (chainId 1) / PoC fork block 25,817,965 / 2026-08-23 | 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS–WETH vault |
| [`2026-08-ArrakisGUNI_exp`](2026-08-ArrakisGUNI_exp/analysis.md) | ArrakisGUNI — Ethereum / fork 25,817,965 / 2026-08-23 | 2.941350352900037140 WETH (~$7,170) from the legacy G-UNI ENS/WETH vault output.txt |
| [`2026-08-AtomicAtomicLendingOracleManipulation_exp`](2026-08-AtomicAtomicLendingOracleManipulation_exp/analysis.md) | AtomicAtomicLendingOracleManipulation — Arbitrum One (chainId 42161) | ~$29,984.27 USDC (native USDC on Arbitrum) |
| [`2026-08-BalancerV1BPool_exp`](2026-08-BalancerV1BPool_exp/analysis.md) | BalancerV1BPool — Ethereum / fork 25,872,273 / 2026-08-31 | This pool ~$110,839 (99% of DPI/USDC/WETH/WBTC). SlowMist ~$234k is the five-pool aggregate. PoC: profit USD 1… |
| [`2026-08-BalancerV1JoinswapRounding_exp`](2026-08-BalancerV1JoinswapRounding_exp/analysis.md) | BalancerV1JoinswapRounding — Ethereum / fork 25,872,273 (attack−1) / 2026-08-31 | ~$234k USD across DPI / USDC / WETH / WBTC. PoC residual after flash stand-in repay: 546.26 DPI + 11.45 WETH +… |
| [`2026-08-BaseUnverifiedArbitraryCall_a317_exp`](2026-08-BaseUnverifiedArbitraryCall_a317_exp/analysis.md) | BaseUnverifiedArbitraryCall_a317 — Base (8453) | ~16.623 WETH (~$31k, SlowMist TI) |
| [`2026-08-CashCowCoin_exp`](2026-08-CashCowCoin_exp/analysis.md) | CashCowCoin — BSC (chainId 56) / 118,384,061 (fork PoC at 118,384,060) / 2026-08-27… | ~$117K (165.471928251512413319 WBNB in the PoC and the live tx — output.txt:456) |
| [`2026-08-EnjinCryptoItems_exp`](2026-08-EnjinCryptoItems_exp/analysis.md) | EnjinCryptoItems — Ethereum (chainId 1) / fork 25,834,070 (parent of the exploit block) /… | 5,231,353 ENJ (≈ $142K at incident-time price), melted out of the item reserve in a single transaction (output… |
| [`2026-08-FalconHeavy_exp`](2026-08-FalconHeavy_exp/analysis.md) | FalconHeavy — BSC / fork 117,979,401 (attack mined in 117,979,402) / 2026-08-26 | ~19,999 USDT (~$20K) — exact PoC match 19999018106552928530404 wei (~19,999.018 USDT) |
| [`2026-08-FlashstakeV2_exp`](2026-08-FlashstakeV2_exp/analysis.md) | FlashstakeV2 — Ethereum (chainId 1) / PoC fork block 25,798,653 / 2026-08-20 | 0.545290142368948672 WETH drained from the FLASH/WETH reward pool (~$886); attacker net 0.428499986522887148 W… |
| [`2026-08-FloatProtocol_exp`](2026-08-FloatProtocol_exp/analysis.md) | FloatProtocol — Ethereum / fork 25,874,401 / 2026-08-31 | 10.706591043820923462 ETH (~$28K) output.txt |
| [`2026-08-FoxMarket_exp`](2026-08-FoxMarket_exp/analysis.md) | FoxMarket — BSC / 116,169,049 (fork replay forks 116,169,048) / 2026-08-15 | ~$118.7K (112,976.12 USDT net to the attack contract, per the on-chain trace / DeFiHackLabs PR #1209). This se… |
| [`2026-08-LpdFi_exp`](2026-08-LpdFi_exp/analysis.md) | LpdFi — BNB Chain (chainId 56) / PoC fork block 113,613,923 / 2026-08-02 | ~693,529.79 USDC (~$690K) drained from protocol LPD/USDC LP in the claim tx; public reports ~$690K |
| [`2026-08-MOKE_exp`](2026-08-MOKE_exp/analysis.md) | MOKE — BSC (chainId 56) / 113,652,609 (fork PoC at 113,652,608) / 2026-08-02… | ~$907.7K (~1,546.5 BNB net to the attacker in the live tx; PoC drains ~1,639 BNB of a 1,664.6 BNB pot via stal… |
| [`2026-08-MoonwellMamoOracleManipulation_exp`](2026-08-MoonwellMamoOracleManipulation_exp/analysis.md) | MoonwellMamoOracleManipulation — Base | ~$8.7M–$10M (ExVul: ~71.36 cbBTC / ~$5.7M from mcbBTC alone; SlowMist totals ~$8.7M incl. stables/ETH) |
| [`2026-08-MoreMarkets_exp`](2026-08-MoreMarkets_exp/analysis.md) | MoreMarkets — Flow EVM (chainId 747) / fork 76,986,327 / 2026-08-31 | 15,488,124.145 WFLOW emptied from mFlowWFLOW (~$9.3M detector impact at Blockaid's print). Helper keeps 9,819,… |
| [`2026-08-NexAicFotSkim_exp`](2026-08-NexAicFotSkim_exp/analysis.md) | NexAicFotSkim — BSC / 113,782,391 (pre-attack) · attack mined in 113,782,392 / 2026-08… | ~32.36 BNB (~$19.1K) (32361267289208020008 wei) — exact match to the live attack tx |
| [`2026-08-PantherBase_exp`](2026-08-PantherBase_exp/analysis.md) | PantherBase — Base | ~5.12M ZKP moved (pre-launch, no user funds lost) |
| [`2026-08-ReflexerGEB_exp`](2026-08-ReflexerGEB_exp/analysis.md) | ReflexerGEB — Ethereum / fork 25,883,378 (attack−1) / 2026-09-01 | 5.943599831844387377 ETH (~$14K) leftover ETH-A collateral output.txt |
| [`2026-08-SandboxOFT_exp`](2026-08-SandboxOFT_exp/analysis.md) | SandboxOFT — Base / fork 50,289,411 / 2026-08-21 | This tx mints 10,000,000 unbacked SAND. Campaign: ~$49B face value across 400+ txs; ~$670k realized |
| [`2026-08-StrongBlockGovernanceTakeover_exp`](2026-08-StrongBlockGovernanceTakeover_exp/analysis.md) | StrongBlockGovernanceTakeover — Ethereum mainnet | ~$72K — 32,695.76 STRONG + 383,447.17 STRNGR |
| [`2026-08-TectonicTonicOracleManipulation_exp`](2026-08-TectonicTonicOracleManipulation_exp/analysis.md) | TectonicTonicOracleManipulation — Cronos (chainId 25) | ~$75M (PeckShield ~$74M; researcher Weilin Li ~$66M then +~$8M → ~$75M). PoC drains 55M USDC + 45M USDT from t… |
| [`2026-08-TermFinanceGovernanceTakeover_exp`](2026-08-TermFinanceGovernanceTakeover_exp/analysis.md) | TermFinanceGovernanceTakeover — Ethereum mainnet (chainId 1) / fork block 25,816,048 (pre-tx #1) / 23… | ~$8.5M — this PoC reproduces 2,841.743517563533112109 WETH (~$6.86M at ~$2,414/ETH). A second executor later d… |
| [`2026-08-USM_FUM_exp`](2026-08-USM_FUM_exp/analysis.md) | USM_FUM — Ethereum / 25,716,150 (fork 25,716,149) / 2026-08-09 | ~70.83 ETH (~$160K) drained from the USM ETH pool; PoC profit 70.831554410317728328 WETH |
| [`2026-08-UnistreetsLaunchpadFactory_exp`](2026-08-UnistreetsLaunchpadFactory_exp/analysis.md) | UnistreetsLaunchpadFactory — Ethereum mainnet | ~$17.7K — 17,743.907229 USDC + ~0.007209570881911319 WETH (+ seven illiquid launch memecoins) |
| [`2026-08-UnknownHack_exp`](2026-08-UnknownHack_exp/analysis.md) | UnknownHack — Base (chainId 8453) / fork 50,289,411 / 22 Aug 2026 | 10,000,000 SAND minted unbacked in this tx (10000000000000000000000000 wei, output.txt:9). Campaign printed ~$… |
| [`2026-08-ZKPantherGovernanceUpgrade_exp`](2026-08-ZKPantherGovernanceUpgrade_exp/analysis.md) | ZKPantherGovernanceUpgrade — Base (chainId 8453), fork block 49,625,945 (post CREATE upgrade/drain) | ~5.12M ZKP (~$15.6k at ~$0.003/ZKP) + ~0.123 ETH; team: Base zone not yet in production, no end-user funds |
| [`2026-09-BeatXswapVestingOracle_exp`](2026-09-BeatXswapVestingOracle_exp/analysis.md) | BeatXswapVestingOracle — BNB Smart Chain (chainId 56) | ~2.98M–3.07M BTX (~$63.7k–$77.5k). Live attacker net 63,704.84 USDT. Teaching PoC drains 163,432.97 BTX from t… |
| [`2026-09-BonfireSwap_exp`](2026-09-BonfireSwap_exp/analysis.md) | BonfireSwap — BNB Smart Chain / attack block 122,003,954 (fork parent 122,003,953 ou… | Full incident ~66.08 WBNB (~$47–50K) across ~41 holders. This PoC, the five largest victims, realizes 58.78093… |
| [`2026-09-CozyFinance_exp`](2026-09-CozyFinance_exp/analysis.md) | CozyFinance — Optimism / fork 156,364,034 / 2026-09 | ~$160K USDC.e. PoC: Set drained 158,148.088467 USDC.e; attacker net 165,718.768963 USDC.e (bond refunds) outpu… |
| [`2026-09-DAOstack_exp`](2026-09-DAOstack_exp/analysis.md) | DAOstack — Ethereum mainnet / attack block 26,059,090 (fork parent 26,059,089 out… | 4.025 ETH, the avatar's entire treasury. Attacker balance log goes from 0 to 4.025577021548053172 ETH output.t… |
| [`2026-09-DHC_exp`](2026-09-DHC_exp/analysis.md) | DHC — BNB Chain / fork 120,055,459 (parent of block 120,055,460) / 2026-09-0… | On-chain 71,851.02 USDT. PoC reconstruction 71,100.63 USDT (single-pair dump vs original multi-venue) output.t… |
| [`2026-09-DoinGud_exp`](2026-09-DoinGud_exp/analysis.md) | DoinGud — Polygon / attack block 94,170,781 (fork parent 94,170,780 output.txt:5… | 35,380.154566 USDC net output.txt:591. Two payouts of 35,486.935717 minus the 35,593.716868 flash-swap repayme… |
| [`2026-09-EnsoFinance_exp`](2026-09-EnsoFinance_exp/analysis.md) | EnsoFinance — Ethereum / fork 25,934,826 / 2026-09-09 | Headline ~5.6 ETH spot of UNI/AAVE/MKR pulled, net of 0.683 WETH spent on FARM. PoC realizes 5.277209113875295… |
| [`2026-09-EtherFiVedaAtomicQueue_exp`](2026-09-EtherFiVedaAtomicQueue_exp/analysis.md) | EtherFiVedaAtomicQueue — Ethereum (chainId 1) / fork 25,952,623 / 11 Sep 2026 | 14.445541086626480232 liquidETH + 7.047848 USDC in the PoC (14445541086626480232 wei + 7047848 USDC wei, outpu… |
| [`2026-09-Flamincome_exp`](2026-09-Flamincome_exp/analysis.md) | Flamincome — Ethereum mainnet (chainId 1) / fork 25,990,442 (parent of the exploit… | 344,751.209366 USDT net attacker profit, from 597,352.101480 USDT gross loss of the Strategy's real backing (A… |
| [`2026-09-GDCToken_exp`](2026-09-GDCToken_exp/analysis.md) | GDCToken — BSC (chainId 56) / attack block 121,253,214 / fork 121,253,213 / 2026-… | Pair drained 38.075473326480291171 WBNB (~$27k). PoC attacker profit 35.153338226531554776 WBNB after a 0.2 WB… |
| [`2026-09-GaslessReservoirEnabler_exp`](2026-09-GaslessReservoirEnabler_exp/analysis.md) | GaslessReservoirEnabler — Polygon / attack block 94,199,850 (fork parent 94,199,849) / 2026-09-2… | This tx: 8.7199 WETH from 466 victims (~$23.8K at the fork-block price; the ~$23K alert). This PoC drains the… |
| [`2026-09-InternetToken_exp`](2026-09-InternetToken_exp/analysis.md) | InternetToken — Base / attack block 51,593,878 (fork parent 51,593,877 output.txt:17)… | Mint 925,411,678.379023085745037207 INT, dump 161,265,976.195260022578593802 INT for 5.846988019325688317 WETH… |
| [`2026-09-LPBonus_exp`](2026-09-LPBonus_exp/analysis.md) | LPBonus — BSC (chainId 56) / fork 124,759,920 (parent of the attack block, pre-m… | Final attacker USDT balance 92,633.859396071632955691 (≈ $92.6k). The exploit's net new USDT, realized by sell… |
| [`2026-09-Likwid_exp`](2026-09-Likwid_exp/analysis.md) | Likwid — BSC (chain id 56) / exploit block 122,525,331, fork parent 122,525,330… | 74.310377807370642618 BNB taken from LikwidVault in this transaction (reported ~74.31 BNB). Attacker BNB befor… |
| [`2026-09-MUS_exp`](2026-09-MUS_exp/analysis.md) | MUS — Ethereum (chainId 1) / fork 26,087,602 at the pre-tx-138 state (presta… | 0.400167773791578324 ETH net over-extraction for one fresh deposit-withdraw cycle — reproduced to the wei. The… |
| [`2026-09-Nimiq_exp`](2026-09-Nimiq_exp/analysis.md) | Nimiq — Polygon (chain id 137) / setup block 93,930,784, exploit block 93,930,… | 50,463.792096 USD of 6-decimal stables: 26,130.641710 USDC + 24,332.489269 USDT0 + 0.661117 USDC.e. Victim bal… |
| [`2026-09-NotionalFinance_exp`](2026-09-NotionalFinance_exp/analysis.md) | NotionalFinance — Ethereum / fork 25,900,219 / 2026-09-03 | $1.727M — 69,257.372677950923155658 DAI + 1,658,524.864122 USDC (exact) output.txt |
| [`2026-09-OMNI404Erc404Rounding_exp`](2026-09-OMNI404Erc404Rounding_exp/analysis.md) | OMNI404Erc404Rounding — Ethereum (chainId 1) | ~2.4–3.02 WETH. Main tx +2.427 WETH; three drain() follow-ups in the same block. Teaching PoC 1.342 WETH (outp… |
| [`2026-09-ORB_exp`](2026-09-ORB_exp/analysis.md) | ORB — BSC (chain id 56) / exploit block 121,296,110, fork parent 121,296,109… | 45.302221034270454423 BNB net to the attacker after repaying every flash-loan and Venus leg. That is the ORB/W… |
| [`2026-09-OrderFactory_exp`](2026-09-OrderFactory_exp/analysis.md) | OrderFactory — Ethereum / fork 25,933,638 / 2026-09-09 | Incident ~24.7 ETH. This tx: 20.247 ETH from 5 buyers (10.05 + 5.05 + 3.05 + 1.547 + 0.55) output.txt |
| [`2026-09-PancakeV3SwapHelper_exp`](2026-09-PancakeV3SwapHelper_exp/analysis.md) | PancakeV3SwapHelper — BSC (chainId 56) / block 123,534,292 / 2026-09-23 08:37:28 UTC (block… | 1.648868884526157960 BNB after the live tx fee (1,132,330 gas × 0.05 gwei = 0.0000566165 BNB). The PoC logs th… |
| [`2026-09-PrimeFinance_exp`](2026-09-PrimeFinance_exp/analysis.md) | PrimeFinance — HyperEVM (chain id 999) / exploit block 46,060,987, fork parent 46,060… | 425.521620381705945356 WHYPE borrowed out of the lending reserve (aWHYPE balance after the borrow is 0). PoC n… |
| [`2026-09-Reddio_exp`](2026-09-Reddio_exp/analysis.md) | Reddio — Ethereum / fork 25,912,200 / 2026-09-05 | 9.253090281137114614 ETH (~$23K; reported ~9.25 ETH) output.txt |
| [`2026-09-RouterDrain_exp`](2026-09-RouterDrain_exp/analysis.md) | RouterDrain — BNB Chain / fork 120,524,633 / 2026-09-07 | Incident ~62.28 WBNB from 29 victims. This PoC drains a representative 3 (OCEAN, Kandura, SATURN) in full outp… |
| [`2026-09-RsETHSafeModule_exp`](2026-09-RsETHSafeModule_exp/analysis.md) | RsETHSafeModule — Ethereum (chain id 1) / example tx block 25,980,525, fork parent 25,98… | 2,899.999999999997756821 aEthrsETH pulled from the victim Safe (~2,900 rsETH, reported ~$7.73M–$7.8M). Safe be… |
| [`2026-09-SKYDAO_exp`](2026-09-SKYDAO_exp/analysis.md) | SKYDAO — BNB Chain / fork parent 124,921,241 output.txt:13 / fork block.timesta… | 183,482.883991401873856911 USDT leaves the SKYDAO/USDT pair output.txt:256. One wei of USDT remains output.txt… |
| [`2026-09-SecuredFi_exp`](2026-09-SecuredFi_exp/analysis.md) | SecuredFi — Ethereum / fork 25,914,191 then vm.roll(25914192) / 2026-09 | Incident ~$104K across bots. This PoC: 0.89899004 WBTC (~$72K) from TokenVault output.txt |
| [`2026-09-SpiralHookV2_exp`](2026-09-SpiralHookV2_exp/analysis.md) | SpiralHookV2 — Ethereum (chainId 1) / live attack block 25,974,146 (7 txs) / fork par… | 10.707280986613435410 ETH net. 54 ETH buys 141,059.241329869479115783 SPIRAL; six same-block borrows pull 64.7… |
| [`2026-09-Startale_exp`](2026-09-Startale_exp/analysis.md) | Startale — Ethereum (chainId 1) / fork parent 25,987,505 / alert 2026-09-16 | 32.555561 USDC swept from 3 reconstructed pre-funded accounts. Attacker USDC 0 → 32.555561 (output.txt:369, ou… |
| [`2026-09-SymbiosisBridgeV2SyBtc_exp`](2026-09-SymbiosisBridgeV2SyBtc_exp/analysis.md) | SymbiosisBridgeV2SyBtc — BNB Chain / fork 121,198,121 / 2026-09 | Headline ~$336k realized (4.39 WBTC dumped on Ethereum Uni V4). This PoC reproduces the BSC-side unbounded syB… |
| [`2026-09-TheRedVillage_exp`](2026-09-TheRedVillage_exp/analysis.md) | TheRedVillage — Polygon (chainId 137) / fork 94,200,340 (parent of the setup tx) / dra… | 31.426018474517367982 WETH swept to the attacker EOA output.txt:10, output.txt:11. Matches the on-chain post-d… |
| [`2026-09-UnifiFakeLpRewards_exp`](2026-09-UnifiFakeLpRewards_exp/analysis.md) | UnifiFakeLpRewards — BNB Chain / fork 121,045,766 / 2026-09 | ~5.86 BNB. PoC realizes 5.859108237446175701 BNB; controller native 15.024751453223642762 → 9.1656407095118028… |
| [`2026-09-YamFinance_exp`](2026-09-YamFinance_exp/analysis.md) | YamFinance — Ethereum (chainId 1) / fork 25,884,984 (YAM already bought, not yet de… | 48.085375043290366770 WETH and 763.101265318097645247 UMA to the attacker. MAR 23.499119440368500920 WETH + th… |
| [`2026-09-ZentraFinance_exp`](2026-09-ZentraFinance_exp/analysis.md) | ZentraFinance — Citrea (chainId 4114, Bitcoin Type-2 zkEVM) / fork 12,428,144 / 9 Sept… | ~$140,000 ctUSD. PoC extracts 139,999.999999 ctUSD; zctUSD vault 147,152.479895 → 7,152.479896 (output.txt) |
| [`2026-10-AlpsCon_exp`](2026-10-AlpsCon_exp/analysis.md) | AlpsCon — BNB Chain (chain id 56) / fork block 128,315,187, one block before the… | On-chain net 152,295.3625 USDC to the attacker EOA (header of test/AlpsCon_exp.sol). The standalone reconstruc… |
| [`2026-10-Argent_exp`](2026-10-Argent_exp/analysis.md) | Argent — Ethereum / 2026-10-19 per the test header. The committed anvil_state.j… | 50,655.918487 USDC = 48,778.499253 (e545) + 1,877.419234 (5a79). Those are assertApproxEqAbs targets (±0.1 USD… |
| [`2026-10-BiFi_exp`](2026-10-BiFi_exp/analysis.md) | BiFi — Ethereum mainnet (chain id 1) / fork parent 26,210,254, vm.roll to pro… | 165,575.149730 USDT surplus after a 40,499,999.999997 USDT Morpho flash loan is repaid in full, swapped to 68.… |
| [`2026-10-BitBayStableVault_exp`](2026-10-BitBayStableVault_exp/analysis.md) | BitBayStableVault — Polygon (chainId 137) / fork parent 95,204,941, attack block 95,204,94… | 14,824.576943690080233925 DAI net on the exploit contract (final DAI − working capital) output.txt:1550, outpu… |
| [`2026-10-EtherVista_exp`](2026-10-EtherVista_exp/analysis.md) | EtherVista — Ethereum mainnet (chainId 1) / fork parent 26,152,258 / drain block ti… | 7.477952467865157795 |
| [`2026-10-FenceTranchePool_exp`](2026-10-FenceTranchePool_exp/analysis.md) | FenceTranchePool — Avalanche / fork block 98,731,442 = 2026-10-27 23:56:40 UTC, day index… | 1,013,353.611686 USDC (1013353611686), the pool's entire balance, on the second draw output.txt:357, output.tx… |
| [`2026-10-FlashLoopAdapter_exp`](2026-10-FlashLoopAdapter_exp/analysis.md) | FlashLoopAdapter — Ethereum / fork parent 26,098,263, vm.roll 26,098,264, vm.warp 1,790,8… | 114.096151469674448809 WETH left on the attacker after repaying a 1,400 WETH Morpho flash output.txt:7, output… |
| [`2026-10-GoldPesa_exp`](2026-10-GoldPesa_exp/analysis.md) | GoldPesa — Base / fork parent 52,078,501 output.txt:12 / vm.warp 1,790,946,351 =… | 114,999.999186 USDC taken from the V4 PoolManager when the attacker burns their own unsettled WETH/USDC positi… |
| [`2026-10-KolanHook_exp`](2026-10-KolanHook_exp/analysis.md) | KolanHook — Ethereum mainnet (chain id 1) / fork parent 26,197,503 / 15 October 20… | Attacker ETH after the flash loan is repaid: 1.280491451506671761 output.txt:7, output.txt:342. Before-balance… |
| [`2026-10-MALT_exp`](2026-10-MALT_exp/analysis.md) | MALT — Polygon / fork parent 94,869,209 output.txt:362 / router deadline uses… | 13,440.581562307921517594 |
| [`2026-10-MakerDAOFlipKeeper_exp`](2026-10-MakerDAOFlipKeeper_exp/analysis.md) | MakerDAOFlipKeeper — Ethereum mainnet (chain id 1) / exploit block 26,131,471, fork parent… | 200 ETH exactly (200 WETH unwrapped). output.txt:196. Alert figure ~$538K. Not a Maker core loss |
| [`2026-10-SafeApprovalSquat_exp`](2026-10-SafeApprovalSquat_exp/analysis.md) | SafeApprovalSquat — Avalanche / fork parent 98,603,854, attack block 98,603,855 output.txt… | The Safe's entire balance of four tokens output.txt:357. 3,078,123.681646 USDC (3078123681646, 6 decimals). 35… |
| [`2026-10-SetProtocolETHMACOAPY_exp`](2026-10-SetProtocolETHMACOAPY_exp/analysis.md) | SetProtocolETHMACOAPY — Ethereum mainnet (chain id 1) / tx1 block 26,132,514, fork parent 26,1… | 4.047988247781965824 WETH on this tx output.txt:416. The test header records a second tx two blocks later, fro… |
| [`2026-10-SetProtocol_exp`](2026-10-SetProtocol_exp/analysis.md) | SetProtocol — Ethereum mainnet (chain id 1) / exploit block 26,131,887, fork parent… | 5.083148662083682304 WETH pulled out of the rebalancing set after repaying the flash loan output.txt:341. That… |
| [`2026-10-SliceFundsModule_exp`](2026-10-SliceFundsModule_exp/analysis.md) | SliceFundsModule — Base (chainId 8453) / attack block 52,866,122, fork 52,866,121 / 20 Oc… | 8.716935563284127413 ETH and 19,820.734001 USDC to the exploit contract (output.txt:6–output.txt:7). On-chain… |
| [`2026-10-TIPMine_exp`](2026-10-TIPMine_exp/analysis.md) | TIPMine — BNB Chain (chain id 56) / fork block 128,188,933 / 17 October 2026, 14… | Reconstructed profit 706.253909658913182860 SOL output.txt:12, output.txt:395. On-chain the EOA received 667.2… |
| [`2026-10-UNCXSmartTokenVesting_exp`](2026-10-UNCXSmartTokenVesting_exp/analysis.md) | UNCXSmartTokenVesting — Ethereum (chainId 1) / fork parent 26,191,744, attack block 26,191,745… | This transaction keeps, after every flash loan is repaid: 55,601,598.708417972560603048 EDGEN, 9,055,847.63788… |
| [`2026-10-X100Senate_exp`](2026-10-X100Senate_exp/analysis.md) | X100Senate — Ethereum / fork parent 26,263,021 / block.timestamp 1,792,851,107 = 20… | 4,749,726.037865 USDT output.txt:357, output.txt:872. The test says the historical tx netted 4,749,726.10 USDT… |
| [`2026-10-X7Finance_exp`](2026-10-X7Finance_exp/analysis.md) | X7Finance — Ethereum mainnet (chainId 1) / fork parent 26,146,921, attack block 26… | 6.780267629238261652 ETH on the attacker after repaying a 26.96317 WETH Aave V3 flash loan (+0.05% premium) ou… |
| [`2026-10-Yapeswap_exp`](2026-10-Yapeswap_exp/analysis.md) | Yapeswap — Ethereum (chainId 1) / fork block 26,202,000 / incident 25 Oct 2026 | Reported about $21.9K (SlowMist, 25 Oct 2026), including Yearn positions this PoC does not unwind. This reprod… |
| [`2026-10-ZkLinkNovaBridge_exp`](2026-10-ZkLinkNovaBridge_exp/analysis.md) | ZkLinkNovaBridge — Ethereum (chainId 1) / attack block 26,294,188, fork 26,294,187 / 28 O… | Reported about $783K across two exploit transactions. This PoC is the first transaction only. It delivers 22.4… |
| [`2026-11-Aramid_exp`](2026-11-Aramid_exp/analysis.md) | Aramid — Base / fork block 60,542,657 / 2026-11-21 | 1,596,801,600 aVOI released by claiming one authorized transfer 16 times. The signed recipient then sells it f… |
| [`2026-11-BiswapPoolV3_exp`](2026-11-BiswapPoolV3_exp/analysis.md) | BiswapPoolV3 — BNB Chain, block 135526419 (one block before the transaction), 2026-11… | ~$51K (SlowMist). Seedless reproduction: 50159.241217964610283528 BUSD. Suite log, including a 10,000 wei unsp… |
| [`2026-11-ChainGames_exp`](2026-11-ChainGames_exp/analysis.md) | ChainGames — Polygon / fork block 97,338,783 / 2026-11-15 | 36,007,148.334503496028863428 CHAIN pulled from the StakeManager, matching the exploit transfer to the wei. Re… |
| [`2026-11-CoreVault_exp`](2026-11-CoreVault_exp/analysis.md) | CoreVault — BNB Chain / fork block 131,507,809 / 2026-11-03 | 259.092783959966824034 BNB leaves InsurancePool. The attacker keeps 160.257898629710162994 BNB after unwinding… |
| [`2026-11-EyeOnTheSky_exp`](2026-11-EyeOnTheSky_exp/analysis.md) | EyeOnTheSky — BNB Chain, block 136510890 (one block before the transaction), 2026-11… | ~$68.7K. The receipt and this reconstruction both move 124.702548070145220571 WBNB. |
| [`2026-11-GDC_exp`](2026-11-GDC_exp/analysis.md) | GDC — BNB Chain / fork block 132,546,182 / 2026-11-09 | 37.745954125452158109 BNB to the seller in this reconstruction. The pair loses 51.225608092426029503 WBNB. The… |
| [`2026-11-MORE_exp`](2026-11-MORE_exp/analysis.md) | MORE — Flow EVM / fork block 85,326,750 / 2026-11-16 | 4,547,469.353476318970231022 WFLOW to the attacker in this transaction. The aWFLOW reserve falls by 5,924,534.… |
| [`2026-11-Pennysia_exp`](2026-11-Pennysia_exp/analysis.md) | Pennysia — Ethereum mainnet / fork block 26,399,313 / 2026-11-12 | 5,000 USDC from one wallet that had already approved the settlement contract. The incident transaction also to… |
| [`2026-11-Premia_exp`](2026-11-Premia_exp/analysis.md) | Premia — Arbitrum / fork block 520,166,284 / 2026-11-01 | WBTC call vault 3.64410382 WBTC, WETH call vault 43.472545677315167985 WETH, ARB call vault 46,215.42861632882… |
| [`2026-11-SVT_exp`](2026-11-SVT_exp/analysis.md) | SVT — BNB Chain, block 135822760 (one block before the transaction), 2026-11… | ~$56.7K. Playground gain 102.437753057556076163 WBNB. Suite log 102.437715467240565497 WBNB. Pool WBNB left: u… |
| [`2026-11-TENDRIL_exp`](2026-11-TENDRIL_exp/analysis.md) | TENDRIL — BNB Chain / fork block 131,653,426 / 2026-11-04 | 308,959.367543173232679069 USDT left on the exploit after repaying a 30,641,402 USDT flash take. The pair's US… |
| [`2026-11-Unifund_exp`](2026-11-Unifund_exp/analysis.md) | Unifund — Ethereum mainnet / fork block 26,388,566 / 2026-11 | 0.655850116316355546 ETH net to the attacker after repaying a 12 WETH Balancer flash loan. The core loses 4.62… |
| [`2026-11-sBOLD_exp`](2026-11-sBOLD_exp/analysis.md) | sBOLD — Ethereum mainnet / fork block 26,441,928 / 2026-11-18 | 4.219135442551128639 WETH, 5.768363658222702678 wstETH, and 0.388632737229426117 rETH on one representative tr… |
| [`2026-12-PeakDeFi_exp`](2026-12-PeakDeFi_exp/analysis.md) | PeakDeFi — Ethereum mainnet / fork block 26,556,846 / 2026-12-02 | ~$33.8K of cycle-19 referral commission drained from the fund. The attacker kept 15,218.952321 USDC plus 1.068… |

## Notes

- The rewrites are summaries/paraphrases in our own words of the linked articles, with all
  figures, addresses and transaction hashes preserved; the linked originals remain authoritative.
- Where an article is no longer served at its original host, an archived URL is given as well.
- Transaction hashes listed in the tables come from the registry entries and are cited in the
  articles themselves where applicable.
