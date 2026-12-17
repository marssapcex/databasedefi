#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# trace-hacks.sh — replay every attack transaction listed in txhashes.csv
#                  with `cast run` and save the full trace on disk.
#
# It does ONE thing:  cast run <txhash> --rpc-url <rpc of that chain>
# and writes stdout+stderr verbatim to log-trace/<slug>[.N].log
# No parsing of the trace, no scoring, no analysis.
#
#   export ALCHEMY_KEY=xxxxxxxx        # one multichain key, all EVM chains
#   ./trace-hacks.sh                   # run everything that is not done yet
#   ./trace-hacks.sh --limit 20        # do 20 txs and stop
#   ./trace-hacks.sh --only Parity     # only slugs matching a substring
#   ./trace-hacks.sh --net bnb-mainnet # only one chain
#   ./trace-hacks.sh --dry-run         # print the commands, touch nothing
#   ./trace-hacks.sh --force           # re-trace even if already ok
#
# RPC resolution order, per row:
#   1. RPC_<NET>            e.g. RPC_BNB_MAINNET=https://bsc-dataseed.binance.org
#                           (net is the `net` column, upper-cased, - -> _)
#   2. ALCHEMY_KEY          -> https://<net>.g.alchemy.com/v2/<ALCHEMY_KEY>
#   3. ETH_RPC              -> used for eth-mainnet rows only
#   4. nothing              -> row is written to _index.csv as "no-rpc" and skipped
#
# State lives in log-trace/_index.csv. A txhash already recorded there as
# "ok", "no-archive" or "not-found" is skipped (use --force to redo it), so you
# can Ctrl-C and re-run at any time. Rows that failed for a transient reason
# (rate-limit / timeout / fail / no-rpc) are retried on the next run.
#
# Exit code: 0 if every attempted row ended "ok", 1 otherwise.
# ---------------------------------------------------------------------------
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
CSV="$HERE/txhashes.csv"
OUT="$HERE/log-trace"
LIMIT=0
START_AT=1
ONLY=""
ONLY_NET=""
RETRIES=${RETRIES:-3}
SLEEP=${SLEEP:-2}
TX_TIMEOUT=${TX_TIMEOUT:-600}
DRY=0
FORCE=0

usage() { sed -n '2,40p' "$0" | sed 's/^# \{0,1\}//'; exit 0; }

while [ $# -gt 0 ]; do
  case "$1" in
    --csv)      CSV="$2"; shift 2 ;;
    --out)      OUT="$2"; shift 2 ;;
    --limit)    LIMIT="$2"; shift 2 ;;
    --start)    START_AT="$2"; shift 2 ;;
    --only)     ONLY="$2"; shift 2 ;;
    --net)      ONLY_NET="$2"; shift 2 ;;
    --retries)  RETRIES="$2"; shift 2 ;;
    --sleep)    SLEEP="$2"; shift 2 ;;
    --timeout)  TX_TIMEOUT="$2"; shift 2 ;;
    --dry-run)  DRY=1; shift ;;
    --force)    FORCE=1; shift ;;
    -h|--help)  usage ;;
    *) echo "unknown option: $1 (try --help)" >&2; exit 2 ;;
  esac
done

[ -f "$CSV" ] || { echo "csv not found: $CSV" >&2; exit 2; }
mkdir -p "$OUT"
IDX="$OUT/_index.csv"
[ -f "$IDX" ] || printf 'run_at,slug,net,tx_index,txhash,status,gas_used,exit_code,seconds,log\n' > "$IDX"

TIMEOUT_BIN=""
command -v timeout >/dev/null 2>&1 && TIMEOUT_BIN="timeout"
command -v gtimeout >/dev/null 2>&1 && TIMEOUT_BIN="gtimeout"
if [ "$DRY" -eq 0 ] && ! command -v cast >/dev/null 2>&1; then
  echo "cast not found in PATH — install Foundry first (https://getfoundry.sh)" >&2
  exit 2
fi

# already-done check: txhash + status ok in the index
is_done() {
  [ "$FORCE" -eq 1 ] && return 1
  awk -F, -v h="$1" '$5==h && ($6=="ok"||$6=="no-archive"||$6=="not-found"){f=1} END{exit(f?0:1)}' "$IDX"
}

rpc_for() {  # $1 = net
  local net="$1" var val
  var="RPC_$(printf '%s' "$net" | tr 'a-z-' 'A-Z_')"
  val="$(env | sed -n "s/^${var}=//p" | head -n 1)"
  if [ -n "$val" ]; then printf '%s' "$val"; return 0; fi
  if [ -n "${ALCHEMY_KEY:-}" ]; then printf '%s' "https://${net}.g.alchemy.com/v2/${ALCHEMY_KEY}"; return 0; fi
  if [ "$net" = "eth-mainnet" ] && [ -n "${ETH_RPC:-}" ]; then printf '%s' "$ETH_RPC"; return 0; fi
  return 1
}

log_name() {  # $1 slug, $2 tx_index
  if [ "$2" -le 1 ]; then printf '%s.log' "$1"; else printf '%s.%s.log' "$1" "$2"; fi
}

classify() {  # $1 = log file, $2 = exit code
  local f="$1" c="$2"
  if [ "$c" -eq 0 ] && [ -s "$f" ]; then printf 'ok'; return; fi
  if grep -qiE 'Transaction successfully executed' "$f"; then printf 'ok'; return; fi
  if grep -qiE 'missing trie node|required historical state|historical state .*not available|state .*not available|archive node|no state available' "$f"; then
    printf 'no-archive'; return
  fi
  if [ "$c" -eq 124 ] || [ "$c" -eq 137 ]; then printf 'timeout'; return; fi
  if grep -qiE 'rate limit|too many requests|429|compute units|capacity' "$f"; then
    printf 'rate-limit'; return
  fi
  if grep -qiE 'transaction not found|tx not found|not found|could not find' "$f"; then
    printf 'not-found'; return
  fi
  if grep -qiE 'unauthorized|invalid api key|forbidden|403|401' "$f"; then
    printf 'no-rpc'; return
  fi
  printf 'fail'
}

run_cast() {  # globals: txhash, rpc, log
  if [ -n "$TIMEOUT_BIN" ]; then
    "$TIMEOUT_BIN" "$TX_TIMEOUT" cast run "$txhash" --rpc-url "$rpc" > "$log" 2>&1
  else
    cast run "$txhash" --rpc-url "$rpc" > "$log" 2>&1
  fi
}

TOTAL=$(awk -F, 'NR>1 && $6!="" && $8=="ok"{n++} END{print n+0}' "$CSV")
echo "rows with a txhash: $TOTAL   csv: $CSV   out: $OUT"
[ "$DRY" -eq 1 ] && echo "*** dry run — nothing is executed or written ***"

n=0; n_ok=0; n_skip=0; n_bad=0; n_norpc=0
while IFS=, read -r slug chain net tx_index role txhash origin status; do
  [ "$slug" = "slug" ] && continue
  [ -z "${txhash:-}" ] && continue
  [ "${status:-}" = "ok" ] || continue
  [ -n "$ONLY" ] && case "$slug" in *"$ONLY"*) ;; *) continue ;; esac
  [ -n "$ONLY_NET" ] && [ "$net" != "$ONLY_NET" ] && continue

  if is_done "$txhash"; then
    n_skip=$((n_skip + 1))
    continue
  fi
  n=$((n + 1))
  [ "$n" -lt "$START_AT" ] && continue
  if [ "$LIMIT" -gt 0 ] && [ "$n" -gt "$LIMIT" ]; then break; fi

  log="$OUT/$(log_name "$slug" "$tx_index")"
  if ! rpc="$(rpc_for "$net")"; then
    n_norpc=$((n_norpc + 1))
    printf '%s,%s,%s,%s,%s,no-rpc,,,%s,%s\n' "$(date -u +%FT%TZ)" "$slug" "$net" "$tx_index" "$txhash" "0" "$(log_name "$slug" "$tx_index")" >> "$IDX"
    echo "[$n/$TOTAL] $slug #$tx_index  NO-RPC ($net)"
    continue
  fi

  if [ "$DRY" -eq 1 ]; then
    echo "[$n/$TOTAL] cast run $txhash --rpc-url $(printf '%s' "$rpc" | sed -E 's#(/v2/)[^/]+#\1***#; s#(apikey=)[^&]+#\1***#')  > ${log#$HERE/}"
    continue
  fi

  attempt=1
  while :; do
    t0=$(date +%s)
    run_cast; code=$?
    secs=$(( $(date +%s) - t0 ))
    status="$(classify "$log" "$code")"
    case "$status" in ok|no-archive|not-found|no-rpc) break ;; esac
    if [ "$attempt" -ge "$RETRIES" ]; then break; fi
    echo "        retry $attempt/$RETRIES in $((attempt * 10))s ($status)"; sleep $((attempt * 10))
    attempt=$((attempt + 1))
  done

  gas="$(grep -oE 'Gas used: [0-9]+' "$log" | tail -n 1 | grep -oE '[0-9]+')"
  printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' "$(date -u +%FT%TZ)" "$slug" "$net" "$tx_index" "$txhash" "$status" "${gas:-}" "$code" "$secs" "$(log_name "$slug" "$tx_index")" >> "$IDX"
  if [ "$status" = "ok" ]; then n_ok=$((n_ok + 1)); else n_bad=$((n_bad + 1)); fi
  echo "[$n/$TOTAL] $slug #$tx_index  $status  ${gas:-?} gas  ${secs}s"
  [ "$SLEEP" -gt 0 ] && sleep "$SLEEP"
done < "$CSV"

echo
echo "done: ok=$n_ok fail=$n_bad skipped=$n_skip no-rpc=$n_norpc  (index: $IDX)"
[ "$n_bad" -eq 0 ] && [ "$n_norpc" -eq 0 ]
