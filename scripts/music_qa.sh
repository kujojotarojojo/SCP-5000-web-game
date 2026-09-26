#!/bin/bash
# 音乐 QA：逐曲播放并采样分析器（峰值/RMS），验证可听性、无削波、循环持续
set -e
S="agent-browser --session musicqa"

# 安装同步采样函数
$S eval "window.__qaSample = () => { const an = window.__qa_an; const buf = new Uint8Array(an.fftSize); an.getByteTimeDomainData(buf); let peak = 0, sumSq = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i]-128)/128; const av = Math.abs(v); if (av > peak) peak = av; sumSq += v*v; } return peak.toFixed(3) + ' ' + Math.sqrt(sumSq/buf.length).toFixed(4); }; 'sampler installed'" > /dev/null

# 曲目清单（10 新 + 3 存量对照）
TRACKS="cafe deadcity market datacore statues coast tunnel bossrush finalboss cards title boss wild"

RESULT_FILE=/tmp/music_qa.txt
> "$RESULT_FILE"

for T in $TRACKS; do
  $S eval "window.__scp5000_audio.playMusic('$T'); 'playing $T'" > /dev/null
  sleep 0.9   # 等交叉淡化（0.4s）完成
  MAXPEAK=0; SUMRMS=0; N=0
  for i in $(seq 1 10); do
    OUT=$($S eval "window.__qaSample()" 2>/dev/null | tr -d '"' | tail -1)
    PEAK=$(echo "$OUT" | awk '{print $1}')
    RMS=$(echo "$OUT" | awk '{print $2}')
    [ -z "$PEAK" ] && continue
    MAXPEAK=$(awk -v a="$MAXPEAK" -v b="$PEAK" 'BEGIN{print (b>a)?b:a}')
    SUMRMS=$(awk -v a="$SUMRMS" -v b="$RMS" 'BEGIN{print a+b}')
    N=$((N+1))
    sleep 0.33
  done
  AVGRMS=$(awk -v s="$SUMRMS" -v n="$N" 'BEGIN{printf "%.4f", s/n}')
  echo "$T peak=$MAXPEAK avgRMS=$AVGRMS samples=$N" | tee -a "$RESULT_FILE"
done

echo ""
echo "=== QA 判定 ==="
awk '{
  ok = 1; msg = ""
  if ($2 == "" ) { ok = 0; msg = "NO DATA" }
  split($2, p, "="); split($3, r, "=")
  peak = p[2]; rms = r[2]
  if (peak < 0.02) { ok = 0; msg = msg " SILENT?" }
  if (peak > 0.995) { ok = 0; msg = msg " CLIPPING?" }
  if (rms < 0.0005) { ok = 0; msg = msg " TOO_QUIET?" }
  printf "%-12s peak=%-6s rms=%-8s %s\n", $1, peak, rms, (ok ? "PASS" : "FAIL:" msg)
}' "$RESULT_FILE"
