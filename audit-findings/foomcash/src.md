FoomCash — the verification key, as deployed

Provenance. The verifier's Solidity is not published; the contracts are immutable and unverified on
the explorers, and no repository was released. What *is* public and exact is the verifying key, because
it sits in the contract's bytecode and storage and is readable by anyone — and the published PoC
(DK27ss/FoomClub-1.6M-PoC, file FoomExploit.sol) hard-codes it as literal constants. §2 and §3 below
are those lines, reproduced verbatim. §4 is analysis, not code: what those numbers mean.

  §1  deployments
  §2  the verification key, verbatim from the exploit contract
  §3  the entry point and its public-input vector, verbatim
  §4  why the constants are the whole vulnerability

================================================================================
§1  Deployments
================================================================================

  Ethereum   lottery  0x239AF915abcD0a5DCB8566e863088423831951f8
             verifier 0xc043865fb4D542E2bc5ed5Ed9A2F0939965671A6
             token    0xd0D56273290D339aaF1417D9bfa1bb8cFe8A0933   (FOOM)
  Base       lottery  0xdb203504ba1fea79164AF3CeFFBA88C59Ee8aAfD
             verifier 0x02c30D32A92a3C338bc43b78933D293dED4f68C6
             token    0x02300aC24838570012027E0A90D3FEcCEF3c51d2

  The two verifiers were identical in the only way that mattered: `gamma2 == delta2`.

================================================================================
§2  The verification key — FoomExploit.sol, verbatim
================================================================================

    uint256 constant P = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    uint256 constant ALPHA_X = 16428432848801857252194528405604668803277877773566238944394625302971855135431;
    uint256 constant ALPHA_Y = 16846502678714586896801519656441059708016666274385668027902869494772365009666;

    uint256 constant BETA_X1 = 3182164110458002340215786955198810119980427837186618912744689678939861918171;
    uint256 constant BETA_X2 = 16348171800823588416173124589066524623406261996681292662100840445103873053252;
    uint256 constant BETA_Y1 = 4920802715848186258981584729175884379674325733638798907835771393452862684714;
    uint256 constant BETA_Y2 = 19687132236965066906216944365591810874384658708175106803089633851114028275753;

    uint256 constant IC0_X = 18034728625187359240665687008203446290525175909013610993380285560790626416205;
    uint256 constant IC0_Y = 4838911559208885749525813755160034705362283044332640132147474767273110276364;

    uint256 constant IC1_X = 20645225571373678250368938393184144061643217843784195126034630470613271045128;
    uint256 constant IC1_Y = 6288099123069650552200194646860554847870547844848526797688131113668253881456;

    uint256 constant IC2_X = 4852905862447562718278474935403876771227407113171832528653029050154354910538;
    uint256 constant IC2_Y = 10065332012865665165743435938337559973984855860539738446902174508538633784913;

    uint256 constant IC3_X = 16534893255917854017020795101427343900183846939280659911923075937160731921404;
    uint256 constant IC3_Y = 19951628886467480903880394947569247180415085617787513331070867180467687700363;

    uint256 constant IC4_X = 18732305876480415018530597970140394989870247575757726629755216678954111960954;
    uint256 constant IC4_Y = 9232068287814360066272749902975933578271857215778307427653520408208786597393;

`P` is the BN254 base-field modulus. α is a G1 point, β a G2 point (x1, x2, y1, y2 — the quadratic
extension), and IC0…IC4 the G1 points that weight the five public inputs.

================================================================================
§3  The call, and the public-input vector — verbatim
================================================================================

    interface IFoomLottery {
        function collect(
            uint256[2] calldata _pA,
            uint256[2][2] calldata _pB,
            uint256[2] calldata _pC,
            uint256 _root,
            uint256 _nullifierHash,
            address _recipient,
            address _relayer,
            uint256 _fee,
            uint256 _refund,
            uint256 _denomination,
            uint256 _anonSet
        ) external;

        function lastRoot() external view returns (bytes32);
    }

Five public inputs reach the verifier: `[root, nullifierHash, denomination, recipient, …]`. In the
exploit those are `[root, nullifier, 7, uint160(recipient), 0]` — see poc.md.

================================================================================
§4  Why the constants are the vulnerability
================================================================================

The verifier is the standard snarkjs Groth16 template: it computes
`vk_x = IC0 + root·IC1 + nullifier·IC2 + 7·IC3 + recipient·IC4`, then checks

    e(A, B) = e(α, β) · e(vk_x, γ) · e(C, δ)

Nothing is wrong with that code. It is wrong in what `γ` and `δ` were set to: both are the BN254 G2
generator, i.e. `γ = 1·G2` and `δ = 1·G2`. The template's own comment marks `delta2` as the field a
Phase 2 contribution must randomise, and that contribution never ran.

With `γ = δ`:

    e(vk_x, γ) · e(C, δ) = e(vk_x, G2) · e(C, G2) = e(vk_x + C, G2)

so `C = −vk_x` (the point `(vkxX, P - vkxY)`, computed with the `0x06`/`0x07` precompiles) sends the
entire public-input factor to the identity, and `A = α`, `B = β` makes the left side equal the α/β
term. The verifier accepts. It accepts for *any* root, *any* nullifier, *any* recipient.

The essential detail, and the reason this is in the same family as the Bonzo/Supra case: the accepting
proof contains no witness, no deposit, no secret. Every number in it comes from the public verifying
key. A verifier that was supposed to answer "does this caller own an unspent note?" was, by
construction, answering "is `e(O, G2)` equal to 1?".
