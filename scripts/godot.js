import {existsSync, mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'

// Use the editor binary for import, testing and release export, never the GUI.
const local = '.tools/godot/Godot.app/Contents/MacOS/Godot'
const installed = '/Applications/Godot.app/Contents/MacOS/Godot'
const editor = process.env.GODOT || [local, installed].find(p => existsSync(p)) || 'godot'
const home = resolve('build/test-home')
mkdirSync(home, {recursive:true})

export function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, {stdio:'inherit', ...options})
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(cmd + ' exited with ' + (result.signal || result.status))
}

export function godot(args, {project='godot',quiet=false}={}) {
  const result = spawnSync(editor, ['--headless','--path',resolve(project),...args], {
    encoding:'utf8', timeout:180_000, maxBuffer:12*1024*1024,
    env:{...process.env,HOME:home,USERPROFILE:home,XDG_DATA_HOME:home}
  })
  if (result.error?.code === 'ENOENT') {
    throw Error('Install Godot 4.8 with the Web release template and set GODOT to its executable.')
  }
  if (result.error) throw result.error
  const {stdout,stderr,status} = result
  // The macOS editor reports this on machines where its sandbox prevents
  // reading the system certificate store. No network is used by this build.
  const diagnostics = (stdout + '\n' + stderr).replace(/^ERROR: Condition "ret != noErr" is true\. Returning: ""\s+at: get_system_ca_certificates \(platform\/macos\/os_macos\.mm:\d+\)/gm,'')
  const failed = status !== 0 || /\b(ERROR|SCRIPT ERROR|SHADER ERROR|Parse Error|Compile Error):|Failed to load script|Failed to export project/.test(diagnostics)
  if (!quiet || failed) process.stdout.write(stdout)
  if (stderr) process.stderr.write(stderr)
  if (failed) throw Error('Godot check failed: ' + args.join(' '))
  return stdout
}

export function ensureImported(project='godot') {
  const version = godot(['--version'], {quiet:true,project}).trim()
  if (!/^4\.8(?:\.|-)/.test(version)) throw Error('Use Godot 4.8 for this export. Found ' + version)
  console.log('Importing ' + project + ' with Godot ' + version)
  godot(['--import'], {quiet:true,project})
}
