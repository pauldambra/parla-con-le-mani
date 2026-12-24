import { readFile, writeFile } from 'node:fs/promises'
import { createBrain } from '../src/brain.js'
import { LABELS } from '../src/gestures.js'
import { perform, seededRandom } from '../src/performers.js'

const STEPS = 150_000
const random = seededRandom(1225)
const brain = await createBrain(await readFile(new URL('../src/net.wasm', import.meta.url)))
brain.randomise(random)

let loss = 0
for (let step = 1; step <= STEPS; step++) {
    const label = LABELS[Math.floor(random() * LABELS.length)]
    loss += brain.learn(perform(label, random), label, 0.015 * (1 - step / STEPS) + 0.0003)
    if (step % 25_000 === 0) {
        console.log(`${step} performances, loss ${(loss / 25_000).toFixed(3)}`)
        loss = 0
    }
}
await writeFile(new URL('../src/weights.bin', import.meta.url), new Uint8Array(brain.weights.slice().buffer))
