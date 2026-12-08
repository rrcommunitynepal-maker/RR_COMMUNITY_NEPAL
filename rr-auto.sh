#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

cd "$(dirname "$0")"

MESSAGE="${1:-RR Auto Developer update}"

fail() {
  echo
  echo "❌ ERROR: $1"
  echo "Commit/Push रोकियो।"
  exit 1
}

echo "===== RR AUTO DEVELOPER ====="

# Do not accidentally commit unrelated working changes
if [ "${RR_APPLY_MODE:-0}" != "1" ] && [ -n "$(git status --porcelain)" ]; then
  fail "Working tree सफा छैन। पहिले परिवर्तन जाँच गर्नुहोस्।"
fi


# Branch check
[ "$(git branch --show-current)" = "main" ] || fail "main branch चाहिन्छ।"

# Remote check
REMOTE="$(git remote get-url origin)"
case "$REMOTE" in
  https://github.com/rrcommunitynepal-maker/RR_COMMUNITY_NEPAL.git|git@github.com:rrcommunitynepal-maker/RR_COMMUNITY_NEPAL.git) ;;
  *) fail "GitHub remote गलत छ।" ;;
esac

# Git identity
[ -n "$(git config user.name || true)" ] || fail "Git username छैन।"
[ -n "$(git config user.email || true)" ] || fail "Git email छैन।"

# JavaScript syntax
echo
echo "===== JAVASCRIPT CHECK ====="
while IFS= read -r -d '' file; do
  echo "Checking: $file"
  node --check "$file" || fail "JavaScript error: $file"
done < <(find . -type f \( -name '*.js' -o -name '*.mjs' \) \
  -not -path './.git/*' \
  -not -path './node_modules/*' \
  -not -path './.check_scripts/*' -print0)

# JSON validation (private clasp config excluded)
echo
echo "===== JSON CHECK ====="
while IFS= read -r -d '' file; do
  echo "Checking: $file"
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' "$file" \
    || fail "JSON error: $file"
done < <(find . -type f -name '*.json' \
  ! -name '.clasp.json' \
  -not -path './.git/*' \
  -not -path './node_modules/*' -print0)

# HTML local link check
echo
echo "===== HTML WEBSITE CHECK ====="
python rr-test.py || fail "HTML website test failed."

# Stage changes
echo
echo "===== STAGING ====="
git add -A

# Block sensitive staged files
if git diff --cached --name-only | grep -Ei \
  '(^|/)(\.env($|\.)|\.clasp\.json$|.*service.?account.*\.json$|.*credentials.*|.*private.?key.*|.*\.pem$|.*\.p12$|.*\.jks$|.*\.keystore$|.*secret.*)' ; then
  fail "सम्भावित गोप्य फाइल staging मा भेटियो।"
fi

# Patch check
echo
echo "===== PATCH CHECK ====="
git diff --cached --check || fail "Patch check असफल।"

# No changes
if git diff --cached --quiet; then
  echo "कुनै नयाँ परिवर्तन छैन।"
  exit 0
fi

echo
echo "===== CHANGE SUMMARY ====="
git diff --cached --stat

# Commit
echo
echo "===== COMMIT ====="
git commit -m "$MESSAGE" || fail "Commit असफल।"

# Push
echo
echo "===== GITHUB PUSH ====="
git push origin main || fail "Push असफल। Commit स्थानीय रूपमा सुरक्षित छ।"

echo
echo "✅ ALL CHECKS PASSED"
echo "✅ COMMIT SUCCESSFUL"
echo "✅ GITHUB PUSH SUCCESSFUL"
