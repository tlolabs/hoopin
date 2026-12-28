import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {ensureImported,godot,run} from './godot.js'

run(process.execPath,['scripts/build.js','--package'])
run(process.execPath,['test/oracle.js'])
for (const suite of ['shots','rules','oracle','storage','framing','integration']) {
  const report = godot(['--script','tests/'+suite+'.gd'])
  assert.match(report,/Failures 0\b/,'Missing final report for '+suite)
}
run(process.execPath,['test/web.js'])

// Test the shipped pack independently of the source and editor caches.
godot(['--main-pack',resolve('build/export/hoopin.pck'),'--quit-after','8'])
const stage = mkdtempSync(resolve('build/verify-'))
try {
  const project = stage+'/source'
  const hosted = stage+'/site'
  run('unzip',['-oq','Hoopin-v2-Godot.zip','-d',project])
  run('unzip',['-oq','Hoopin-DreamHost.zip','-d',hosted])
  assert.deepEqual(readdirSync(hosted).sort(),readdirSync('dist/web').sort())
  for (const file of readdirSync(hosted)) {
    assert.ok(readFileSync(hosted+'/'+file).equals(readFileSync('dist/web/'+file)),file)
  }
  assert.ok(!readdirSync(project).includes('.godot'))
  ensureImported(project)
  godot(['--quit-after','8'],{project})
  const report = godot(['--script','tests/integration.gd'],{project})
  assert.match(report,/Failures 0\b/,'Source archive did not boot the live game')
  console.log('Passed export boot, hosted ZIP comparison and cold Godot project import.')
} finally {
  // Only the directory created above, never the existing game or editor cache.
  rmSync(stage,{recursive:true,force:true})
}
