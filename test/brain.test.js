import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { beforeEach, test } from 'node:test'
import { createBrain } from '../src/brain.js'
import { FEATURE_COUNT, toFeatures } from '../src/features.js'
import { GESTURES, LABELS, NOTHING } from '../src/gestures.js'
import { CONFIDENT } from '../src/interpreter.js'
import { teach } from '../src/lessons.js'
import { FACE, handLandmarks } from '../src/puppet.js'
import { perform, seededRandom } from '../src/performers.js'

const load = (name, folder = 'src') => readFile(new URL(`../${folder}/${name}`, import.meta.url))
let brain

beforeEach(async () => {
    brain = await createBrain(await load('net.wasm'))
    const bytes = await load('weights.bin')
    brain.weights.set(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4))
})

for (const label of LABELS) {
    test(`recognises ${label} from performers it has never met`, () => {
        const random = seededRandom(99)
        const seen = {}
        for (let i = 0; i < 400; i++) {
            const { label: guess } = brain.read(perform(label, random))
            seen[guess] = (seen[guess] ?? 0) + 1
        }
        assert.ok(seen[label] >= 360, `expected at least 90%, got ${JSON.stringify(seen)}`)
    })
}

test('features do not depend on how big the performer is or where they stand', () => {
    const frames = perform('buonissimo', seededRandom(3))
    const move = ([x, y, z = 0]) => [x * 0.1 + 0.7, y * 0.1 + 0.3, z * 0.1]
    const moved = frames.map(({ t, hand, face }) => ({
        t,
        hand: hand.map(move),
        face: face && Object.fromEntries(Object.entries(face).map(([k, p]) => [k, move(p).slice(0, 2)])),
    }))
    const [a, b] = [toFeatures(frames), toFeatures(moved)]
    assert.equal(a.length, FEATURE_COUNT)
    a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-4))
})

test('learns a personal version of a gesture without forgetting the rest', () => {
    const random = seededRandom(7)
    const personal = () => perform(NOTHING, seededRandom(42))
    teach(brain, [personal()], 'corna', random)
    assert.equal(brain.read(personal()).label, 'corna')
    const correct = Array.from({ length: 450 }, (_, i) => LABELS[i % LABELS.length]).filter(
        (label) => brain.read(perform(label, random)).label === label
    ).length
    assert.ok(correct >= 400, `only ${correct}/450 still right`)
})

test('never hears a gesture that touches the face when there is no face', () => {
    const random = seededRandom(11)
    const faceGestures = GESTURES.filter((g) => g.touchesFace).map((g) => g.id)
    const heard = Array.from({ length: 600 }, () => {
        const frames = perform(NOTHING, random).map((frame) => ({ ...frame, face: null }))
        return brain.read(frames).label
    }).filter((label) => faceGestures.includes(label))
    assert.ok(heard.length <= 6, `heard ${heard.length}/600: ${heard}`)
})

// A laptop webcam sees the hand close to the lens (so it looks big) and up near the face.
const bunchedHand = ({ x, y, size, bob, twist, roll }) =>
    Array.from({ length: 26 }, (_, i) => {
        const t = i / 25
        const wave = Math.sin(t * 1.8 * 2 * Math.PI)
        const at = [x, y + bob * wave]
        const pose = { curl: [0.36, 0.36, 0.37, 0.4], fan: 0, thumb: 'pinch', twist, tilt: 0.1 + bob * wave, roll, pin: { landmark: 12, at } }
        const hand = handLandmarks(pose).map((p) => p.map((v, axis) => (axis < 2 ? at[axis] + (v - at[axis]) * size : v * size)))
        return { t, hand, face: FACE }
    })

for (const bob of [0, 0.1, 0.3]) {
    test(`a bunched hand near the face is che-vuoi, not a kiss (bob ${bob})`, () => {
        const heard = {}
        for (const x of [-2.5, -1.5, -0.8, 0.8, 1.5]) {
            for (const y of [0, 1.1, 2.2, 3.2]) {
                for (const size of [1, 1.4, 1.7]) {
                    for (const [twist, roll] of [[2.6, 0.15], [1.5, 0.6], [0.6, 0.4]]) {
                        const { label } = brain.read(bunchedHand({ x, y, size, bob, twist, roll }))
                        heard[label] = (heard[label] ?? 0) + 1
                    }
                }
            }
        }
        assert.ok(heard['che-vuoi'] >= 162, `expected 90% of 180, got ${JSON.stringify(heard)}`)
    })
}

// Real MediaPipe output for big emoji on a fake webcam, the closest thing here to real hands.
for (const { emoji, label, frames } of JSON.parse(await load('tracked-emoji.json', 'test'))) {
    test(`reads a tracked ${emoji} as ${label}`, () => {
        const guess = brain.read(frames)
        assert.equal(guess.confidence >= CONFIDENT ? guess.label : NOTHING, label)
    })
}
