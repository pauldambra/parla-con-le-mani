import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { before, test } from 'node:test'
import { createBrain } from '../src/brain.js'
import { GESTURES } from '../src/gestures.js'
import { createListener } from '../src/listener.js'
import { openPuppetShow } from '../src/puppet-show.js'
import { createExercise, gradeFor, TRY_SECONDS, WATCH_SECONDS } from '../src/school.js'

const load = (name) => readFile(new URL(`../src/${name}`, import.meta.url))
let brain

before(async () => {
    brain = await createBrain(await load('net.wasm'))
    const bytes = await load('weights.bin')
    brain.weights.set(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4))
})

// Runs a whole exercise at 25 frames a second. `answer` gives the hand readings at time t.
function sit(gesture, answer) {
    const exercise = createExercise(gesture, 0)
    const phases = []
    let state
    for (let t = 0; t <= WATCH_SECONDS + TRY_SECONDS + 0.1; t += 1 / 25) {
        state = exercise.see(t, answer(t))
        if (phases.at(-1) !== state.phase) phases.push(state.phase)
    }
    return { ...state, phases }
}

function perform(performed) {
    const show = openPuppetShow()
    const listener = createListener(brain)
    return (t) => {
        show.request(performed(t))
        listener.see(show.read(t))
        return listener.readings()
    }
}

for (const gesture of GESTURES) {
    test(`gives the puppet top marks for ${gesture.id}`, () => {
        assert.ok(sit(gesture, perform(() => gesture.id)).score >= 90)
    })
}

test('fails the wrong gesture and says which one it saw', () => {
    const [cheVuoi, perfetto] = GESTURES
    const { score, mistakenFor } = sit(cheVuoi, perform(() => perfetto.id))
    assert.ok(score < 40, `scored ${score}`)
    assert.equal(mistakenFor, perfetto.id)
})

const reading = (chance, label = 'corna') => [{ label, confidence: chance, chances: { corna: chance } }]
const corna = GESTURES.find((g) => g.id === 'corna')
const during = (from, to, chance) => (t) => reading(t - WATCH_SECONDS >= from && t - WATCH_SECONDS < to ? chance : 0)

const cases = [
    ['a steady performance', () => reading(0.8), 80],
    ['one good second among bad ones', during(3, 4.2, 0.9), 90],
    ['practice before the turn starts', (t) => reading(t < WATCH_SECONDS ? 1 : 0), 0],
    ['the better of two hands', () => [...reading(0.1), ...reading(0.7)], 70],
    ['no hands', () => [], 0],
]
for (const [name, answer, expected] of cases) {
    test(`scores ${name}`, () => {
        const result = sit(corna, answer)
        assert.deepEqual(result.phases, ['watch', 'try', 'result'])
        assert.equal(result.score, expected)
    })
}

test('a fluke of a few frames does not count', () => {
    assert.ok(sit(corna, during(2, 2.2, 1)).score <= 25)
})

test('knows when it never saw a hand', () => {
    assert.equal(sit(corna, () => []).sawHand, false)
    assert.equal(sit(corna, () => reading(0)).sawHand, true)
})

test('stops early once the gesture is nailed', () => {
    const exercise = createExercise(corna, 0)
    exercise.see(0, [])
    let state
    for (let t = WATCH_SECONDS; t < WATCH_SECONDS + 2; t += 1 / 25) state = exercise.see(t, reading(1))
    assert.equal(state.phase, 'result')
})

test('grades run from tourist trap to native', () => {
    const titles = [0, 39, 40, 69, 70, 89, 90, 100].map((score) => gradeFor(score).title)
    assert.equal(new Set(titles).size, 4)
    assert.equal(titles[0], titles[1])
    assert.equal(titles[6], titles[7])
})
