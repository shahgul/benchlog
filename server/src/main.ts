import { buildApp } from './app.ts'
import { ConfigError, loadConfig } from './config.ts'

let config
try {
  config = loadConfig(process.env)
} catch (error) {
  if (!(error instanceof ConfigError)) throw error
  console.error(`Benchlog will not start: ${error.message}`)
  process.exit(1)
}

const app = await buildApp(config, { log: (line) => console.log(line) })
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close().then(() => process.exit(0)))
}
await app.listen({ port: config.port, host: config.host })
console.log(`Benchlog is listening on ${config.host}:${config.port}. Agent access is ${config.agentTokenHash ? 'on' : 'off'}.`)
