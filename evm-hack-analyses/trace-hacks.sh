#!/usr/bin/env bash
# ===========================================================================
# trace-hacks.sh — replay all 1,020 attack transactions of txhashes.csv with
#                  `cast run`, chain by chain, and keep the traces in a repo.
#
#   ./trace-hacks.sh                       # run everything not done yet
#   ./trace-hacks.sh --repo git@github.com:you/evm-hack-traces.git
#   ./trace-hacks.sh --limit 20            # 20 txs then stop
#   ./trace-hacks.sh --net bnb-mainnet     # one chain only
#   ./trace-hacks.sh --only Indexed        # slugs matching a substring
#   ./trace-hacks.sh --dry-run             # show commands, touch nothing
#   ./trace-hacks.sh --preflight           # test every RPC before starting
#   ./trace-hacks.sh --force               # redo txs already traced
#
# Input  : txhashes.csv  (slug,chain,net,tx_index,role,txhash,origin)
# Output : <out>/<slug>.log, <slug>.2.log, …  (stdout+stderr of cast, verbatim)
#          <out>/_index.csv                   (one row per attempt)
#
# RPC: every chain uses the multichain Alchemy key below, url pattern
#      https://<net>.g.alchemy.com/v2/<key>   (net = column `net`)
#      four chains are not on Alchemy and use a public endpoint instead:
#      fantom-mainnet, blast-mainnet, moonriver-mainnet, hedera-mainnet.
#      Any chain can be overridden with  RPC_<NET>=https://...  e.g.
#      RPC_FANTOM_MAINNET=https://my-archive-node  (net upper-cased, - -> _).
#
# Resume: a txhash already recorded in _index.csv as ok / no-archive / not-found
#      is skipped (--force redoes it). rate-limit / timeout / fail / no-rpc are
#      retried next run. Ctrl-C is safe at any time.
#
# Git:   with --repo, <out> becomes its own git repo; every --commit-every
#      traces (default 50) it commits, and it pushes if a remote is set.
#      That is what gives you "a few hours later: a repo full of traces".
# ===========================================================================
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
CSV="$HERE/txhashes.csv"
OUT="$HERE/log-trace"
REPO=""
COMMIT_EVERY=${COMMIT_EVERY:-50}
ALCHEMY_KEY="${ALCHEMY_KEY:-WqhCk5T_nDcejq-szWp1M}"
LIMIT=0; START_AT=1; ONLY=""; ONLY_NET=""
RETRIES=${RETRIES:-3}; SLEEP=${SLEEP:-1}; TX_TIMEOUT=${TX_TIMEOUT:-600}
DRY=0; FORCE=0; PREFLIGHT=0

usage() { sed -n '2,45p' "$0" | sed 's/^# \{0,1\}//'; exit 0; }

while [ $# -gt 0 ]; do
  case "$1" in
    --csv) CSV="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --repo) REPO="$2"; shift 2 ;;
    --commit-every) COMMIT_EVERY="$2"; shift 2 ;;
    --limit) LIMIT="$2"; shift 2 ;;
    --start) START_AT="$2"; shift 2 ;;
    --only) ONLY="$2"; shift 2 ;;
    --net) ONLY_NET="$2"; shift 2 ;;
    --retries) RETRIES="$2"; shift 2 ;;
    --sleep) SLEEP="$2"; shift 2 ;;
    --timeout) TX_TIMEOUT="$2"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --force) FORCE=1; shift ;;
    --preflight) PREFLIGHT=1; shift ;;
    -h|--help) usage ;;
    *) echo "unknown option: $1 (--help)" >&2; exit 2 ;;
  esac
done

[ -f "$CSV" ] || { echo "csv not found: $CSV" >&2; exit 2; }
mkdir -p "$OUT"
IDX="$OUT/_index.csv"
[ -f "$IDX" ] || printf 'run_at,slug,net,tx_index,txhash,status,gas_used,exit_code,seconds,log\n' > "$IDX"

TIMEOUT_BIN=""
command -v timeout  >/dev/null 2>&1 && TIMEOUT_BIN="timeout"
command -v gtimeout >/dev/null 2>&1 && TIMEOUT_BIN="gtimeout"
if [ "$DRY" -eq 0 ] && ! command -v cast >/dev/null 2>&1; then
  echo "cast not found — install Foundry: curl -L https://foundry.paradigm.xyz | bash && foundryup" >&2
  exit 2
fi

# ---------- chain -> rpc ---------------------------------------------------
rpc_for() {
  local net="$1" var val
  var="RPC_$(printf '%s' "$net" | tr 'a-z-' 'A-Z_')"
  val="$(env | sed -n "s/^${var}=//p" | head -n 1)"
  [ -n "$val" ] && { printf '%s' "$val"; return 0; }
  case "$net" in
    fantom-mainnet)    printf '%s' "https://rpc.ftm.tools"; return 0 ;;
    blast-mainnet)     printf '%s' "https://rpc.blast.io"; return 0 ;;
    moonriver-mainnet) printf '%s' "https://rpc.api.moonriver.moonbeam.network"; return 0 ;;
    hedera-mainnet)    printf '%s' "https://mainnet.hashio.io/api"; return 0 ;;
    "")                return 1 ;;
    *)                 printf '%s' "https://${net}.g.alchemy.com/v2/${ALCHEMY_KEY}"; return 0 ;;
  esac
}

is_done() {
  [ "$FORCE" -eq 1 ] && return 1
  awk -F, -v h="$1" '$5==h && ($6=="ok"||$6=="no-archive"||$6=="not-found"){f=1} END{exit(f?0:1)}' "$IDX"
}

log_name() { if [ "$2" -le 1 ]; then printf '%s.log' "$1"; else printf '%s.%s.log' "$1" "$2"; fi; }

classify() {
  local f="$1" c="$2"
  if [ "$c" -eq 0 ] && [ -s "$f" ]; then printf 'ok'; return; fi
  grep -qiE 'Transaction successfully executed' "$f" && { printf 'ok'; return; }
  grep -qiE 'missing trie node|required historical state|historical state .*not available|state .*not available|no state available|archive' "$f" && { printf 'no-archive'; return; }
  if [ "$c" -eq 124 ] || [ "$c" -eq 137 ]; then printf 'timeout'; return; fi
  grep -qiE 'rate limit|too many requests|429|compute unit|capacity' "$f" && { printf 'rate-limit'; return; }
  grep -qiE 'transaction not found|tx not found|could not find|not found' "$f" && { printf 'not-found'; return; }
  grep -qiE 'unauthorized|invalid api key|forbidden|403|401|method .*not (found|supported)|does not exist|could not detect network' "$f" && { printf 'no-rpc'; return; }
  printf 'fail'
}

mask() { printf '%s' "$1" | sed -E 's#(/v2/)[^/]+#\1***#; s#(apikey=)[^&]+#\1***#'; }

git_sync() {  # $1 = message
  [ -z "$REPO" ] && return 0
  git -C "$OUT" rev-parse --git-dir >/dev/null 2>&1 || git -C "$OUT" init -q
  if git -C "$OUT" remote get-url origin >/dev/null 2>&1; then
    [ "$(git -C "$OUT" remote get-url origin)" = "$REPO" ] || git -C "$OUT" remote set-url origin "$REPO"
  else
    git -C "$OUT" remote add origin "$REPO"
  fi
  git -C "$OUT" add -A >/dev/null 2>&1
  git -C "$OUT" -c user.name="${GIT_NAME:-trace-bot}" -c user.email="${GIT_EMAIL:-trace@local}" \
      commit -q -m "$1" >/dev/null 2>&1
  if git -C "$OUT" remote get-url origin >/dev/null 2>&1; then
    git -C "$OUT" push -q -u origin HEAD >/dev/null 2>&1 \
      || echo "  (push skipped: no access yet — commit is local in $OUT)" >&2
  fi
}

# ---------- inventory ------------------------------------------------------
TOTAL=$(awk -F, 'NR>1 && $6!=""{n++} END{print n+0}' "$CSV")
NETS=$(awk -F, 'NR>1 && $6!=""{print $3}' "$CSV" | sort | uniq -c | sort -rn)
echo "txs in csv: $TOTAL   out: $OUT   index: $IDX"
echo "$NETS" | awk '{printf "  %5d  %s\n",$1,$2}'
[ "$DRY" -eq 1 ] && echo "*** dry run: nothing is executed, nothing is written ***"

if [ "$PREFLIGHT" -eq 1 ]; then
  echo "preflight (cast chain-id per chain):"
  for n in $(echo "$NETS" | awk '{print $2}'); do
    u="$(rpc_for "$n")"; rid="$(cast chain-id --rpc-url "$u" 2>&1 | head -n 1)"
    case "$rid" in
      [0-9]*) echo "  ok    $n -> $rid" ;;
      *)      echo "  FAIL  $n -> $(printf '%s' "$rid" | cut -c1-90)" ;;
    esac
  done
  echo
fi

n=0; n_ok=0; n_bad=0; n_skip=0; n_norpc=0; t_start=$(date +%s)
while IFS=, read -r slug chain net tx_index role txhash origin; do
  [ "$slug" = "slug" ] && continue
  [ -z "${txhash:-}" ] && continue
  [ -n "$ONLY" ] && case "$slug" in *"$ONLY"*) ;; *) continue ;; esac
  [ -n "$ONLY_NET" ] && [ "$net" != "$ONLY_NET" ] && continue
  if is_done "$txhash"; then n_skip=$((n_skip + 1)); continue; fi
  n=$((n + 1))
  [ "$n" -lt "$START_AT" ] && continue
  if [ "$LIMIT" -gt 0 ] && [ "$n" -gt "$LIMIT" ]; then break; fi

  log="$OUT/$(log_name "$slug" "$tx_index")"
  if ! rpc="$(rpc_for "$net")"; then
    n_norpc=$((n_norpc + 1))
    printf '%s,%s,%s,%s,%s,no-rpc,,,0,%s\n' "$(date -u +%FT%TZ)" "$slug" "$net" "$tx_index" "$txhash" "$(log_name "$slug" "$tx_index")" >> "$IDX"
    echo "[$n/$TOTAL] $slug #$tx_index  NO-RPC ($net)"
    continue
  fi

  if [ "$DRY" -eq 1 ]; then
    echo "[$n/$TOTAL] cast run $txhash --rpc-url $(mask "$rpc")  > $(log_name "$slug" "$tx_index")"
    continue
  fi

  attempt=1
  while :; do
    t0=$(date +%s)
    if [ -n "$TIMEOUT_BIN" ]; then
      "$TIMEOUT_BIN" "$TX_TIMEOUT" cast run "$txhash" --rpc-url "$rpc" > "$log" 2>&1
    else
      cast run "$txhash" --rpc-url "$rpc" > "$log" 2>&1
    fi
    code=$?; secs=$(( $(date +%s) - t0 ))
    status="$(classify "$log" "$code")"
    case "$status" in ok|no-archive|not-found|no-rpc) break ;; esac
    [ "$attempt" -ge "$RETRIES" ] && break
    echo "         retry $attempt/$RETRIES in $((attempt * 10))s ($status)"
    sleep $((attempt * 10)); attempt=$((attempt + 1))
  done

  gas="$(grep -oE 'Gas used: [0-9]+' "$log" | tail -n 1 | grep -oE '[0-9]+')"
  printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' "$(date -u +%FT%TZ)" "$slug" "$net" "$tx_index" \
      "$txhash" "$status" "${gas:-}" "$code" "$secs" "$(log_name "$slug" "$tx_index")" >> "$IDX"
  [ "$status" = "ok" ] && n_ok=$((n_ok + 1)) || n_bad=$((n_bad + 1))
  el=$(( $(date +%s) - t_start )); done_n=$((n_ok + n_bad))
  eta=""; [ "$done_n" -gt 0 ] && eta=$(( el * (TOTAL - n) / done_n / 60 ))
  echo "[$n/$TOTAL] $slug #$tx_index  $status  ${gas:-?} gas  ${secs}s  (eta ~${eta}m)"
  [ "$COMMIT_EVERY" -gt 0 ] && [ $((done_n % COMMIT_EVERY)) -eq 0 ] && \
      git_sync "traces: $done_n done ($n_ok ok / $n_bad other)"
  [ "$SLEEP" -gt 0 ] && sleep "$SLEEP"
done < "$CSV"

git_sync "traces: final — $n_ok ok / $n_bad other / $n_skip skipped"
echo
echo "done: ok=$n_ok other=$n_bad skipped=$n_skip no-rpc=$n_norpc"
echo "index: $IDX"
[ "$n_bad" -eq 0 ] && [ "$n_norpc" -eq 0 ]
