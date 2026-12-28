// Replay the original card engine in Node, then hand its decisions, draws,
// saves and final rewards to real Godot. No browser or visual driver involved.
import { newGame, beginChallengeShot, shoot } from '../v1/src/game.js'
import { orangeCards, startChallenge, challengeView, choose } from '../v1/src/orange.js'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const lines = []
for (let id = 1; id <= orangeCards.length; ++id) {
  for (let run = 0; run < 12; ++run) {
    let seed = 17 + id * 87 + run * 101
    const draws = []
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const value = seed / 2 ** 32
      draws.push(value)
      return value
    }
    const g = newGame(run === 11 ? 10 : 4, run % 3, undefined, random)
    g.active = run % 4
    const p = g.players[g.active]
    p.trail = [137, 126, 115, 104, 93, 82, 71, 60, 49]
    p.cell = 38
    if (run % 2) {
      p.pressure = true
      p.waved = run % 4 === 1
      p.doubled = ['orange']
      g.players[(g.active + 1) % g.players.length].powers.shield = 1
    }
    if (run === 6) p.makes = 4
    g.phase = 'card'
    g.path = [49, 38]
    g.dice = [1, 1]
    const initial = structuredClone(g)
    draws.length = 0
    assert.ok(startChallenge(g, id, random))
    const steps = []
    while (!g.challenge.done) {
      assert.ok(steps.length < 200)
      const view = challengeView(g)
      const shot = g.challenge.shot
      const made = run % 4 === 0 || (run % 4 !== 1 && (run + steps.length) % 2 === 0)
      const response = shot ? { made, swish: made && run % 3 !== 0, banked: made && run % 3 === 0 }
        : view.choices[(steps.length + run) % view.choices.length].value
      steps.push({response, shot, legacy:structuredClone(g.challenge), stage: view.privacy?.stage,
        choices: view.choices.map(x => x.value), dice: view.dice})
      if (shot) {
        assert.ok(beginChallengeShot(g))
        assert.ok(shoot(g, response, random))
      } else assert.ok(choose(g, response, random))
    }
    lines.push(JSON.stringify({initial,id,run,draws,steps,players:g.players,passTo:g.passTo,dice:g.challenge.dice,final:g.challenge,
      reveal:g.challenge.privacy?.rows.map(({player,choice,win,outcome})=>({player,choice,win,outcome}))}))
  }
}
writeFileSync('build/cards.jsonl',lines.join('\n'))
