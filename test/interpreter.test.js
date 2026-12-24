import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createInterpreter } from '../src/interpreter.js'

const hearing = (guess) => createInterpreter({ read: (frames) => guess(frames.at(-1).t) })
const watch = (interpreter, times) => times.map((t) => interpreter.see({ t }))
const seconds = (from, to) => Array.from({ length: Math.round((to - from) * 20) }, (_, i) => from + i / 20)

const cases = [
    ['speaks once a gesture is held', () => ({ label: 'corna', confidence: 0.95 }), 'corna'],
    ['ignores guesses it is unsure of', () => ({ label: 'corna', confidence: 0.5 }), null],
    ['ignores flickering guesses', (t) => ({ label: Math.round(t * 20) % 2 ? 'corna' : 'bacio', confidence: 1 }), null],
    ['stays quiet for ordinary hands', () => ({ label: 'nothing', confidence: 1 }), null],
]
for (const [name, guess, expected] of cases) {
    test(name, () => assert.equal(watch(hearing(guess), seconds(0, 3)).at(-1), expected))
}

test('starts afresh when the hand leaves and comes back', () => {
    const interpreter = hearing(() => ({ label: 'corna', confidence: 1 }))
    watch(interpreter, seconds(0, 3))
    assert.deepEqual(new Set(watch(interpreter, seconds(5, 5.5))), new Set([null]))
})
