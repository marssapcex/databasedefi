# 2026-09 — Nimiq: Nimiq HTLC handlers — OpenGSN execute() ignores the signature and opens an HTLC as the liquidity wallet

**Incident summary:** Nimiq's Polygon swap handlers custody HTLCs for USDC, USDT0, and bridged USDC.e. The liquidity wallet had approved both handlers for unlimited token. A direct open() would pull tokens from msg.sender only after checkOpen. The gasless path does not. OpenGSN's RelayHub.relayCall calls paymaster.preRelayedCall and then forwarder.execute. The attacker registers a normal relay (1 POL stake, the hub minimum) and sets relayData.paymaster to a contract whose preRelayedCall returns success, and relayData.forwarder to the handler. The hub therefore never calls the handler's preRelayedCall, which is the only function that runs verifyCallPrivate (EIP-712 signature, nonce, allowance, recipient). execute() is onlyRelayHub and then immediately openPrivate(request.from, ...), and request.from is the victim. The PoC opens three HTLCs for the victim's full balances, deploys the precomputed CREATE2 recipient, and redeems with secret = bytes32(uint256(1)). Attacker receipts match the victim's pre-state exactly: 26,130.641710 USDC, 24,332.489269 USDT0, 0.661117 USDC.e, total 50,463.792096 [output.txt:357

**Loss: 50,463.792096 USD of 6-decimal stables: 26,130.641710 USDC + 24,332.489269 USDT0 + 0.661117 USDC.e. Victim balances go to 0; the attacker receives each balance in full [output.txt:357].** Bug class: **vuln/access-control/missing-auth · vuln/auth/signature-bypass · vuln/bridge/htlc**.

| Field | Value |
|---|---|
| Date | Polygon (chain id 137) / setup block 93,930,784, exploit block 93,930,854, fork one block before setup at 93,930,783 / 16 September 2026 |
| Chain / block | Polygon (chain id 137) / setup block 93,930,784, exploit block 93,930,854, fork one block before setup at 93,930,783 / 16 September 2026 |
| Vulnerable contract | ERC20PermitHTLCHandler (USDC) 0x0cFD862bE942846Cebad797d7c1BC6e47714959b; ERC20MetaHTLCHandler (USDT0 / USDC.e) 0xF615bD7EA00C4Cc7F39Faad0895dB5f40891359f |
| Victim / pool | Swap-liquidity wallet 0x24Cb173Ae221AeA93369f34bdcF0Ddb35b436773 (unlimited approvals to both handlers) |
| Attacker | 0x2258491525C21f334c5a2dc22CE55e55023FC45D (EIP-7702 delegated, code prefix 0xef0100) |
| Attacker contract | No separate persistent exploit contract on the incident EOA. The PoC deploys EvilPaymaster and a CREATE2 HTLCRecipient and drives the real RelayHub. Setup tx 0xb067efae73637f3564f58af7f6027afc497e81e47624b0048636085c678858c0 |
| Attack tx | 0xb2ca76dfbfe571742b4b66465b777ab1e06988a8632be1631bef9654cc64d169 |
| Loss | 50,463.792096 USD of 6-decimal stables: 26,130.641710 USDC + 24,332.489269 USDT0 + 0.661117 USDC.e. Victim balances go to 0; the attacker receives each balance in full [output.txt:357] |
| Bug class | vuln/access-control/missing-auth · vuln/auth/signature-bypass · vuln/bridge/htlc |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-Nimiq_exp/Nimiq_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-Nimiq_exp" (rewrite)

Nimiq's Polygon swap handlers custody HTLCs for USDC, USDT0, and bridged USDC.e. The liquidity wallet had approved both handlers for unlimited token. A direct open() would pull tokens from msg.sender only after checkOpen. The gasless path does not. OpenGSN's RelayHub.relayCall calls paymaster.preRelayedCall and then forwarder.execute. The attacker registers a normal relay (1 POL stake, the hub minimum) and sets relayData.paymaster to a contract whose preRelayedCall returns success, and relayData.forwarder to the handler. The hub therefore never calls the handler's preRelayedCall, which is the only function that runs verifyCallPrivate (EIP-712 signature, nonce, allowance, recipient). execute() is onlyRelayHub and then immediately openPrivate(request.from, ...), and request.from is the victim. The PoC opens three HTLCs for the victim's full balances, deploys the precomputed CREATE2 recipient, and redeems with secret = bytes32(uint256(1)). Attacker receipts match the victim's pre-state exactly: 26,130.641710 USDC, 24,332.489269 USDT0, 0.661117 USDC.e, total 50,463.792096 [output.txt:357

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-Nimiq_exp`: loss 50,463.792096 USD of 6-decimal stables: 26,130.641710 USDC + 24,332.489269 USDT0 + 0.661117 USDC.e. Victim balances go to 0; the attacker receives each balance in full [output.txt:357]; date Polygon (chain id 137) / setup block 93,930,784, exploit block 93,930,854, fork one block before setup at 93,930,783 / 16 September 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/auth/signature-bypass · vuln/bridge/htlc`.
