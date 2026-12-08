#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

PROJECT="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT"

MESSAGE="${1:-RR Auto Developer update}"

fail() {
  echo
  echo "❌ ERROR: $1"
  echo "Commit/Push रोकियो।"
  exit 1
}

echo "================================"
echo " RR COMMUNITY NEPAL AUTO RUNNER"
echo "================================"

# 1. Branch verification
BRANCH="$(git branch --show-current)"
[ "$BRANCH" = "main" ] || fail "main branch मा हुनुहुन्न।"

# 2. GitHub remote verification
REMOTE="$(git remote get-url origin)"
case "$REMOTE" in
  https://github.com/rrcommunitynepal-maker/RR_COMMUNITY_NEPAL.git|git@github.com:rrcommunitynepal-maker/RR_COMMUNITY_NEPAL.git)
    ;;
  *)
    fail "अपरिचित GitHub remote: $REMOTE"
    ;;
esac

# 3. Git identity verification
[ -n "$(git config user.name || true)" ] || fail "Git user.name सेट छैन।"
[ -n "$(git config user.email || true)" ] || fail "Git user.email सेट छैन।"

# 4. JavaScript syntax check
echo
echo "===== JAVASCRIPT CHECK ====="
while IFS= read -r -d '' file; do
  echo "Checking: $file"
  node --check "$file" || fail "JavaScript त्रुटि: $file"
done < <(find . -type f \( -name '*.js' -o -name '*.mjs' \) \
  -not -path './.git/*' \
  -not -path './node_modules/*' \
  -not -path './.check_scripts/*' -print0)

# 5. JSON validation
echo
echo "===== JSON CHECK ====="
while IFS= read -r -d '' file; do
  echo "Checking: $file"
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' "$file" \
    || fail "JSON त्रुटि: $file"
done < <(find . -type f -name '*.json' \
  -not -path './.git/*' \
  -not -path './node_modules/*' -print0)

# 6. Stage project changes
echo
echo "===== STAGING CHANGES ====="
git add -A

# 7. Block sensitive files
if git diff --cached --name-only | grep -Ei \
  '(^|/)(\.env($|\.)|\.clasp\.json$|.*service.?account.*\.json$|.*private.?key.*|.*\.pem$|.*\.p12$|.*secret.*)' ; then
  git reset
  fail "सम्भावित गोप्य फाइल staging मा भेटियो।"
fi

# 8. Whitespace / patch check
echo
echo "===== PATCH CHECK ====="
git diff --cached --check || {
  git reset
  fail "Patch whitespace जाँच असफल।"
}

# 9. Stop if no changes
if git diff --cached --quiet; then
  echo "कुनै नयाँ परिवर्तन छैन।"
  exit 0
fi

echo
echo "===== CHANGE SUMMARY ====="
git diff --cached --stat

# 10. Commit
echo
echo "===== COMMIT ====="
git commit -m "$MESSAGE" || fail "Commit असफल।"

# 11. Push
echo
echo "===== GITHUB PUSH ====="
git push origin main || fail "Push असफल। स्थानीय Commit सुरक्षित छ।"

echo
echo "================================"
echo "✅ CHECK PASSED"
echo "✅ COMMIT CREATED"
echo "✅ GITHUB PUSH SUCCESSFUL"
echo "================================"
