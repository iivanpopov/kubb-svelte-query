import fs from 'node:fs'

const COMMIT_PREFIX = '🦩 '
const SYSTEM_COMMIT_RE = /^(?:Merge|Revert|fixup!|squash!|amend!)\s+\S/
const SUBJECT_RE = /^[ \t]*([^\s#][^\r\n]*)/m
const EXISTING_PREFIX_RE = /^(?:🦩[ \t]*)+/u

const commitMsgPath = process.argv[2]
if (!commitMsgPath) process.exit(0)

const currentMessage = fs.readFileSync(commitMsgPath, 'utf8')
const nextMessage = currentMessage.replace(SUBJECT_RE, (line: string, subject: string) => {
  if (SYSTEM_COMMIT_RE.test(subject)) return line
  const cleaned = subject.replace(EXISTING_PREFIX_RE, '')
  return SYSTEM_COMMIT_RE.test(cleaned) ? cleaned : `${COMMIT_PREFIX}${cleaned}`
})

if (nextMessage !== currentMessage) fs.writeFileSync(commitMsgPath, nextMessage)
