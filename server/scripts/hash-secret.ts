// Prints the values to put in the server's environment.
//   node scripts/hash-secret.ts password   reads the password from a hidden prompt or stdin
//   node scripts/hash-secret.ts token      makes a new agent token
import { randomBytes } from 'node:crypto'
import { hashPassword, newAgentToken, sha256 } from '../src/auth.ts'

const USAGE = 'Usage: node scripts/hash-secret.ts password | token (never put the password on the command line)'
const MIN_LENGTH = 12

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function prompt(label: string): Promise<string> {
  const input = process.stdin
  process.stderr.write(label)
  input.setRawMode(true)
  input.setEncoding('utf8')
  input.resume()
  return new Promise((done) => {
    let value = ''
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\u0003') {
          input.setRawMode(false)
          fail('\nCancelled.')
        } else if (char === '\r' || char === '\n') {
          input.off('data', onData)
          input.setRawMode(false)
          input.pause()
          process.stderr.write('\n')
          return done(value)
        } else if (char === '\b' || char === '\u007f') {
          value = value.slice(0, -1)
        } else if (char >= ' ') {
          value += char
        }
      }
    }
    input.on('data', onData)
  })
}

async function readPassword(): Promise<string> {
  if (process.stdin.isTTY) {
    const first = await prompt('Password: ')
    if ((await prompt('Again: ')) !== first) fail('The two passwords differ.')
    return first
  }
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  // PowerShell pipes can add a byte-order mark and a line ending.
  return Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '').replace(/\r?\n$/, '')
}

const [command, ...rest] = process.argv.slice(2)
if (rest.length) fail(USAGE)

if (command === 'password') {
  const password = await readPassword()
  if (password.length < MIN_LENGTH || /[\r\n]/.test(password)) fail(`Use one line of at least ${MIN_LENGTH} characters.`)
  console.log(`BENCHLOG_PASSWORD_HASH=${await hashPassword(password)}`)
  console.log(`BENCHLOG_SESSION_SECRET=${randomBytes(32).toString('base64url')}`)
} else if (command === 'token') {
  const token = newAgentToken()
  console.log(`Agent token, shown only now. Give it to the agent as BENCHLOG_AGENT_TOKEN:\n${token}\n`)
  console.log(`BENCHLOG_AGENT_TOKEN_HASH=${sha256(token)}`)
} else {
  fail(USAGE)
}
