import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createListener } from '../src/listener.js'

const handAt = (x) => Array.from({ length: 21 }, () => [x, 0.5, 0])
// Says corna for a hand that stayed on the left, bacio on the right, nothing if it jumped about.
const brain = {
    read(frames) {
        const sides = new Set(frames.map(({ hand }) => (hand[0][0] < 0.8 ? 'corna' : 'bacio')))
        return { label: sides.size === 1 ? [...sides][0] : 'nothing', confidence: 1 }
    },
}
const left = handAt(0.4)
const right = handAt(1.3)

const cases = [
    ['one hand', () => [left], ['corna']],
    ['two hands', () => [left, right], ['corna', 'bacio']],
    ['two hands listed in changing order', (i) => (i % 2 ? [left, right] : [right, left]), ['corna', 'bacio']],
    ['two hands seen one at a time', (i) => (i % 2 ? [left] : [right]), ['corna', 'bacio']],
    ['no hands', () => [], []],
]
for (const [name, hands, expected] of cases) {
    test(`follows ${name}`, () => {
        const listener = createListener(brain)
        const heard = new Set()
        for (let i = 0; i < 60; i++) {
            const now = listener.see({ t: i / 25, face: null, hands: hands(i) })
            if (i > 50) now.forEach((id) => heard.add(id))
        }
        assert.deepEqual(heard, new Set(expected))
    })
}
