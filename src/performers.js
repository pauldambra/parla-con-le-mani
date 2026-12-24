import { FACE, handLandmarks } from './puppet.js'
import { GESTURES, NOTHING } from './gestures.js'
import { WINDOW_SECONDS } from './features.js'

// Synthetic Italians: every call is a different person doing the gesture a bit differently.

export function seededRandom(seed) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0
        let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
        return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32
    }
}

function dice(random) {
    const between = (low, high) => low + (high - low) * random()
    return {
        between,
        chance: (p) => random() < p,
        pick: (list) => list[Math.floor(random() * list.length)],
        around: (spread) => ((random() + random() + random()) / 1.5 - 1) * spread,
    }
}

// A hand bursting open is only a kiss if it leaves from the mouth.
function kissFromElsewhere({ between, chance }) {
    const kiss = GESTURES.find((g) => g.id === 'bacio')
    const shift = [between(-2.5, 2.5), chance(0.8) ? between(1.8, 4) : between(-3, -1.8)]
    return (t) => {
        const pose = kiss.pose(t)
        return { ...pose, pin: { ...pose.pin, at: pose.pin.at.map((v, i) => v + shift[i]) } }
    }
}

const POINTING = [0.08, 0.8, 0.8, 0.78]

function randomHand({ between, chance, pick }) {
    const fingers = pick([
        [0, 0, 0, 0],
        [0.1, 0.1, 0.1, 0.1],
        [0.3, 0.35, 0.4, 0.45],
        [0.9, 0.9, 0.9, 0.9],
        [0.55, 0.55, 0.57, 0.55],
        POINTING,
        POINTING,
        [0.05, 0.05, 0.9, 0.9],
        null,
    ])
    const start = {
        curl: fingers ?? [0, 0, 0, 0].map(() => between(0, 0.95)),
        fan: between(0.8, 1.6),
        // Pointing with the thumb out would be an L, which is niente.
        thumb: pick(fingers === POINTING ? ['up', 'tucked'] : ['out', 'up', 'tucked']),
        twist: between(-Math.PI, Math.PI),
        tilt: between(-0.8, 0.8),
        roll: between(-Math.PI, Math.PI),
    }
    const onFace = chance(0.35) && fingers !== POINTING
    const at = onFace ? [between(-1.2, 1.2), between(-0.5, 2.4)] : [between(-4, 4), between(2.6, 5.5)]
    const drift = chance(0.5) ? [between(-1.2, 1.2), between(-1.2, 1.2)] : [0, 0]
    const hz = between(0.2, 2.2)
    return (t) => {
        const sway = Math.sin(t * hz * 2 * Math.PI)
        return { ...start, pin: { landmark: 9, at: at.map((v, i) => v + drift[i] * sway) } }
    }
}

export function perform(label, random) {
    const { between, chance, pick, around } = dice(random)
    const gesture = GESTURES.find((g) => g.id === label)
    const poseAt = label === NOTHING ? (chance(0.12) ? kissFromElsewhere : randomHand)({ between, chance, pick }) : gesture.pose
    const [roamX, roamY] = gesture?.where ?? [0, 0]
    const variant = gesture?.variants && chance(0.6) ? pick(gesture.variants) : {}

    const speed = gesture?.holdable && chance(0.25) ? 0 : between(0.5, 1.35)
    const start = between(...(gesture?.cue ?? [0, 10]))
    const quirks = {
        curl: [0, 0, 0, 0].map(() => around(0.2)),
        fan: around(0.5),
        twist: around(0.8),
        tilt: around(0.55),
        roll: around(0.6),
        at: [between(-roamX, roamX), between(-roamY, roamY)],
        // Hands away from the face are nearer the camera, so they look bigger.
        size: between(0.85, gesture?.touchesFace ? 1.3 : 1.8),
        // Nobody's hand is built like the puppet's, and the tracker misjudges depth
        // by much the same amount from one frame to the next.
        depth: between(0.5, 1.2),
        joints: Array.from({ length: 21 }, () => [around(0.18), around(0.18), around(0.4)]),
    }
    const mirror = chance(0.5) ? -1 : 1
    const faceVisible = gesture?.touchesFace || chance(0.7)
    const jitter = between(0.01, 0.06)
    const fps = between(12, 30)

    const frames = []
    for (let t = 0; t <= WINDOW_SECONDS; t += 1 / fps) {
        const base = poseAt(start + t * speed)
        const pose = {
            ...base,
            curl: base.curl.map((c, i) => Math.max(0, c + quirks.curl[i])),
            fan: base.fan + quirks.fan,
            twist: (variant.twist ?? 0) + base.twist + quirks.twist,
            tilt: base.tilt + quirks.tilt,
            roll: (variant.roll ?? 0) + base.roll + quirks.roll,
            pin: { ...base.pin, at: base.pin.at.map((v, i) => v + quirks.at[i]) },
        }
        const landmarks = handLandmarks(pose)
        const pinned = landmarks[pose.pin.landmark]
        const stretch = [quirks.size, quirks.size, quirks.size * quirks.depth]
        const hand = landmarks.map((point, joint) =>
            point.map((v, axis) => {
                const wobble = quirks.joints[joint][axis] + around(jitter * (axis === 2 ? 4 : 1.5))
                const placed = pinned[axis] + (v - pinned[axis]) * stretch[axis] + wobble
                return axis === 0 ? placed * mirror : placed
            })
        )
        frames.push({ t, hand, face: faceVisible ? FACE : null })
    }
    return frames
}
