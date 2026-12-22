import fs from 'node:fs'

const SYSTEM_COMMIT_RE = /^(?:Merge|Revert|fixup!|squash!|amend!)\s+\S/
const SUBJECT_RE = /^[ \t]*([^\s#][^\r\n]*)/m
const CONVENTIONAL_COMMIT_RE =
  /^🦩 (?:feat|fix|chore|refactor|test|docs|style|perf|build|ci)(?:\([a-z0-9-]+\))?!?: \S/u

const commitMsgPath = process.argv[2]
if (!commitMsgPath) {
  console.error('Expected a commit message file.')
  process.exit(1)
}

const message = fs.readFileSync(commitMsgPath, 'utf8')
const subject = SUBJECT_RE.exec(message)?.[1]?.trimEnd() ?? ''

if (!SYSTEM_COMMIT_RE.test(subject) && !CONVENTIONAL_COMMIT_RE.test(subject)) {
  console.error(`Invalid commit message: "${subject}"`)
  console.error(
    'Commit subject must match "🦩 <type>(<scope>)?: <description>" (types: feat, fix, chore, refactor, test, docs, style, perf, build, ci).',
  )
  process.exit(1)
}
