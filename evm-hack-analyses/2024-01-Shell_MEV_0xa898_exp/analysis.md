# 2024-01 — SHELL MEV bots: selector `0x5f90d725(shellHolder, busdHolder, recipient, busdAmount, lpBusd, lpShell)` is **permissionless** and takes the output `recipient` as an argument — the bots hold near-infinite BUSD/SHELL approvals from their owners, so loop it with `recipient = attacker`: victims' 6,676.61 BUSD swept into SHELL, dumped: +1,250.49 BUSD

**Incident summary:** Two closed-source BSC MEV/arbitrage bots — Robot1 `0xa898b78B7cbBabacf9d179C4C46c212c0aC66F46` and Robot2 — expose a **permissionless** function with selector **`0x5f90d725(address shellHolder, address busdHolder, address recipient, uint256 busdAmount, uint256 lpBusd, uint256 lpShell)`**. It (1) pulls `busdAmount` BUSD from `busdHolder` via `transferFrom`, (2) pulls a sliver of SHELL from `shellHolder`, (3) seeds a tiny LP, (4) swaps roughly half the pulled BUSD into SHELL on the SHELL/BSC-USD PancakeSwap pair (`0x74aE…F009`), and (5) **sends the freshly-bought SHELL to the caller-supplied `recipient`** and returns leftover BUSD to the victim. Three flaws: **no access control**; **`recipient` is an attacker-chosen argument**; and the bots hold standing near-infinite approvals from the victims for BUSD (`0x55d39832…7955`) and SHELL (`0x5Df670150Be23c7BCF764E57F24D46BA88dCa621`, Solidity v0.8.19, opt off — a deflationary token with 20% sell-destroy fee, `_sellBuyDestroyFee = 2000` line 145).

Attack (BSC, block **35,273,751**, **2024-01-15**, tx `0x24f114c0ef65d39e0988d164e052ce8052fe4a4fd303399a8c1bb855e8da01e9`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0xd66a43d0a3e853b98d14268e240cf973e3fa986e`):
1. calls `0x5f90d725` in a loop with `recipient = attacker`, each iteration siphoning ~half the victim's remaining BUSD into SHELL that lands in the attacker's wallet;
2. victims drained to dust — Victim1 `0x100006d330F46e8f60359aFE62C29714e5D8438C`: **1,930.82 BUSD**; Victim2 `0xf5339777F…8317`: **4,745.79 BUSD** (6,676.61 at risk);
3. dumps accumulated **3,927.3 SHELL** back for **1,250.49 BUSD** from a 0 start (~$1K).

**Loss: ~$1K (1,250.49 BUSD).** Bug class: **missing access control + attacker-controlled recipient on a permissionless function operating over pre-granted token approvals**.

| Field | Value |
|---|---|
| Date | 2024-01-15 (block **35,273,751**) |
| Chain / block | BSC |
| Vulnerable contracts | MEV bots Robot1 `0xa898b78B…6F46`, Robot2 — selector `0x5f90d725` |
| Victims | `0x100006d3…438C` (1,930.82 BUSD); `0xf5339777…8317` (4,745.79 BUSD) |
| Tokens | BUSD `0x55d39832…7955`; SHELL `0x5Df67015…a621` (v0.8.19) |
| Attacker | EOA `0x835b45d3…c502` / contract `0xd66a43d0…986e` |
| Attack tx | `0x24f114c0ef65d39e0988d164e052ce8052fe4a4fd303399a8c1bb855e8da01e9` |
| Loss | **+1,250.49 BUSD** |
| Bug class | Permissionless `5f90d725` with attacker recipient |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Shell_MEV_0xa898_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Shell_MEV_0xa898_exp" (rewrite)

Loop `0x5f90d725(..., recipient=attacker)` drains 6,676.61 BUSD of approvals into SHELL → dump → **+1,250.49 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-Shell_MEV_0xa898_exp` forks BSC at block **35,273,751**:

- PoC: 3,927.3 SHELL dumped; attacker final **1,250.49 BUSD** (tx `0x24f114c0…01e9`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
