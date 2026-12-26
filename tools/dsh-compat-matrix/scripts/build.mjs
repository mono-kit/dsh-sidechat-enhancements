#!/usr/bin/env node
/** Copy the plain-ESM runner sources into the publishable lib/ output. */
import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = join(packageRoot, 'src')
const outputDir = join(packageRoot, 'lib')

rmSync(outputDir, { recursive: true, force: true })
mkdirSync(outputDir, { recursive: true })
cpSync(sourceDir, outputDir, { recursive: true })
for (const executable of ['cli.mjs', 'publish.mjs']) {
  chmodSync(join(outputDir, executable), 0o755)
}
console.log(`built ${readdirSync(outputDir).filter(name => name.endsWith('.mjs')).length} files in lib/`)
