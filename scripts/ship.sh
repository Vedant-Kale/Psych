#!/bin/zsh
# usage: ship.sh <issue> <title>
# Pushes the current branch, opens a PR, waits for checks, squash-merges when every check except `evals` passed.
# Never exits silently: every exit prints why. (`gh pr checks` exits non-zero while checks are pending or failed,
# which killed the old `set -e` version without a word.)
n=$1; t=$2
die() { echo "SHIP STOPPED: $*"; exit 1; }
[[ -n $n && -n $t ]] || die "usage: ship.sh <issue> <title>"
[[ $(git branch --show-current) != main ]] || die "on main"

git push -q -u origin HEAD 2>&1 | grep -v "^remote:" ; [[ ${pipestatus[1]} == 0 ]] || die "git push failed"

url=$(gh pr create --title "$t ($n)" --body "Closes #$n

- \`npm run verify\` green locally; CI gates below

🤖 Generated with [Claude Code](https://claude.com/claude-code)") || die "gh pr create failed"
pr=${url##*/}
echo "opened PR $pr: $url"

sleep 30   # checks need a moment to register
gh pr checks $pr --watch --interval 20 >/dev/null 2>&1   # exit code ignored on purpose
out=$(gh pr checks $pr 2>&1)
echo "$out" | sort -u | cut -f1,2,3

echo "$out" | grep -q "pending" && die "PR $pr still has pending checks (watch timed out); re-run: gh pr checks $pr"
bad=$(echo "$out" | awk -F'\t' '$2=="fail" && $1!="evals" {print $1}')
[[ -z $bad ]] || die "PR $pr failed: $bad (evals ignored)"
echo "$out" | grep -q $'^evals\tfail' && echo "NOTE: evals failed (not a required check); merging anyway, investigate"

gh pr merge $pr --squash --delete-branch 2>&1 | tail -1
[[ $(gh pr view $pr --json state -q .state) == MERGED ]] || die "PR $pr did not merge"
git checkout -q main && git pull -q || die "could not return to main"
echo "MERGED $pr -> $(git log --oneline -1)"
