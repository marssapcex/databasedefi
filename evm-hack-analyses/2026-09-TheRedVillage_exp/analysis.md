# 2026-09 — TheRedVillage: The Red Village — a public request forwarder is a confused deputy that upgrades a UUPS proxy to attacker code

**Incident summary:** The Red Village's Polygon back end routes requests through PolygonTRVRouter.forwardRequest(zone, service, data). The function is public and forwards data verbatim to the service it resolves — with the router as the msg.sender of the forwarded call. The router is a privileged actor: it holds the _authorizeUpgrade role on the SeasonService UUPS proxy. So the attacker calls forwardRequest("Season", "SeasonService", upgradeTo(maliciousImpl)) output.txt:37. The router dutifully calls SeasonService.upgradeTo(maliciousImpl) output.txt:43; _authorizeUpgrade checks hasRole(msg.sender = router, …, "_authorizeUpgrade"), which is true output.txt:49-50, and the proxy's implementation slot is overwritten with the attacker's contract output.txt:55. This is a textbook confused deputy: the attacker supplies the intent, a trusted party supplies the authority. The upgraded SeasonService, executing in the proxy's storage/identity, holds the proxy's transferERC20In / transferERC20Out roles on TRVZooKeeper. It loops transferERC20In(WETH, player_i, amount_i) over 299 wallets that had approved ZooKeeper out

**Loss: 31.426018474517367982 WETH swept to the attacker EOA output.txt:10, output.txt:11. Matches the on-chain post-drain balance exactly (block 94,200,868). ≈ $80.7K.** Bug class: **vuln/access-control/confused-deputy · vuln/access-control/missing-authorization · vuln/proxy/unauthorized-upgrade**.

| Field | Value |
|---|---|
| Date | Polygon (chainId 137) / fork 94,200,340 (parent of the setup tx) / drain block 94,200,868 timestamp 1,790,006,389 = 2026-09-21 15:59:49 UTC |
| Chain / block | Polygon (chainId 137) / fork 94,200,340 (parent of the setup tx) / drain block 94,200,868 timestamp 1,790,006,389 = 2026-09-21 15:59:49 UTC |
| Vulnerable contract | PolygonTRVRouter (public forwardRequest) 0xc97dCb0492412bFBBf47332F1B1b49e177e8f15C + SeasonService UUPS proxy 0xb172E15974FEAAe221EbC0860B578Dd7B6B06b77 (_authorizeUpgrade trusts the router). Both UNVERIFIED |
| Attacker | 0xa566592CB94475BaF5B46Ce373A260dfC9d0dF3F |
| Attack tx | 0x3730141adea0cd5a64824c0a541c4405256b4054ac54d8c1de65fe6ba210dd35 (block 94,200,868) |
| Loss | 31.426018474517367982 WETH swept to the attacker EOA output.txt:10, output.txt:11. Matches the on-chain post-drain balance exactly (block 94,200,868). ≈ $80.7K |
| Bug class | vuln/access-control/confused-deputy · vuln/access-control/missing-authorization · vuln/proxy/unauthorized-upgrade |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-TheRedVillage_exp/TheRedVillage_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-TheRedVillage_exp" (rewrite)

The Red Village's Polygon back end routes requests through PolygonTRVRouter.forwardRequest(zone, service, data). The function is public and forwards data verbatim to the service it resolves — with the router as the msg.sender of the forwarded call. The router is a privileged actor: it holds the _authorizeUpgrade role on the SeasonService UUPS proxy. So the attacker calls forwardRequest("Season", "SeasonService", upgradeTo(maliciousImpl)) output.txt:37. The router dutifully calls SeasonService.upgradeTo(maliciousImpl) output.txt:43; _authorizeUpgrade checks hasRole(msg.sender = router, …, "_authorizeUpgrade"), which is true output.txt:49-50, and the proxy's implementation slot is overwritten with the attacker's contract output.txt:55. This is a textbook confused deputy: the attacker supplies the intent, a trusted party supplies the authority. The upgraded SeasonService, executing in the proxy's storage/identity, holds the proxy's transferERC20In / transferERC20Out roles on TRVZooKeeper. It loops transferERC20In(WETH, player_i, amount_i) over 299 wallets that had approved ZooKeeper out

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-TheRedVillage_exp`: loss 31.426018474517367982 WETH swept to the attacker EOA output.txt:10, output.txt:11. Matches the on-chain post-drain balance exactly (block 94,200,868). ≈ $80.7K; date Polygon (chainId 137) / fork 94,200,340 (parent of the setup tx) / drain block 94,200,868 timestamp 1,790,006,389 = 2026-09-21 15:59:49 UTC.
- Registry classes: `vuln/access-control/confused-deputy · vuln/access-control/missing-authorization · vuln/proxy/unauthorized-upgrade`.
