import { LABELS } from './gestures.js'
import { perform } from './performers.js'

const STEPS = 3000
const RATE = 0.004

const mirrored = (frames) => {
    const flip = ([x, ...rest]) => [-x, ...rest]
    return frames.map(({ t, hand, face }) => ({
        t,
        hand: hand.map(flip),
        face: face && Object.fromEntries(Object.entries(face).map(([name, point]) => [name, flip(point)])),
    }))
}

// Learns somebody's own version of a gesture, rehearsing the synthetic performers
// alongside it so the other gestures are not forgotten. One hand teaches both.
export function teach(brain, recordings, label, random) {
    const pick = (list) => list[Math.floor(random() * list.length)]
    for (let step = 0; step < STEPS; step++) {
        const recording = pick(recordings)
        brain.learn(random() < 0.5 ? recording : mirrored(recording), label, RATE)
        const rehearsed = pick(LABELS)
        brain.learn(perform(rehearsed, random), rehearsed, RATE)
    }
}
