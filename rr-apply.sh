#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

PROJECT="$(cd "$(dirname "$0")" && pwd)"
PATCH_FILE="${1:-}"
MESSAGE="${2:-RR Auto Developer code update}"

cd "$PROJECT"

fail() {
  echo
  echo "❌ $1"
  exit 1
}

[ -n "$PATCH_FILE" ] || fail "Patch file को path दिनुहोस्।"
[ -f "$PATCH_FILE" ] || fail "Patch file भेटिएन।"

# Existing changes must be handled separately
[ -z "$(git status --porcelain)" ] || fail "पहिले Git working tree सफा गर्नुहोस्।"

echo "===== PATCH VALIDATION ====="
git apply --check "$PATCH_FILE" || fail "Patch लागू गर्न मिलेन।"

echo
echo "===== APPLYING PATCH ====="
git apply "$PATCH_FILE" || fail "Patch apply असफल।"

echo
echo "===== RUNNING AUTO TESTS ====="
if bash rr-auto.sh "$MESSAGE"; then
  rm -f -- "$PATCH_FILE"
  echo
  echo "✅ PATCH APPLIED, TESTED AND PUSHED"
else
  echo
  echo "❌ परीक्षण वा Push असफल। Patch फाइल सुरक्षित राखिएको छ।"
  exit 1
fi
