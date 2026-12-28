import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createViewerServer } from './server'

const envFile = resolve(__dirname, '../../../.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

const port = Number(process.env.VIEWER_PORT || 5000)
createViewerServer().listen(port, () => console.log(`Viewer: http://localhost:${port}`))
