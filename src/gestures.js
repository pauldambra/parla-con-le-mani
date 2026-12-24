import { LANDMARK } from './puppet.js'

// Each gesture is defined once, as a puppet pose over time (seconds).
// The poses generate the training data and animate the on-screen puppet.
// Units and angles are described in puppet.js. `where` is how far the pinned
// landmark may wander between performers. `variants` are added to the pose for
// people who hold it another way round. `holdable` gestures still count when kept
// still. `cue` is when a performance may start, for gestures that only make sense
// if you see a particular moment.

const wave = (t, hz) => Math.sin(t * hz * 2 * Math.PI)
const ease = (x) => x * x * (3 - 2 * x)
const ramp = (x) => ease(Math.min(1, Math.max(0, x)))
const mix = (a, b, k) => a + (b - a) * k

const POINTING = { curl: [0.05, 0.85, 0.9, 0.9], fan: 1, thumb: 'tucked' }
const PURSED = { curl: [0.47, 0.5, 0.49, 0.44], fan: 0.85, thumb: 'pinch' }

const BACIO_HZ = 0.75

export const GESTURES = [
    {
        id: 'che-vuoi',
        emoji: '🤌',
        italian: 'Ma che vuoi?!',
        translations: ['What do you WANT from me?!', 'What on earth are you talking about?', 'Excuse me, pineapple on WHAT?'],
        how: 'Bunch all your fingertips together, point them up, and bob your hand from the wrist.',
        holdable: true,
        where: [2.2, 2.6],
        variants: [{ twist: 1, roll: -0.6 }, { twist: -0.8, roll: -0.3 }],
        pose: (t) => ({
            ...PURSED,
            // Seen edge on, with the wrist leaning back so the fingertips point up.
            twist: 1.6,
            tilt: 0.3 * wave(t, 1.8),
            roll: 0.8,
            pin: { landmark: LANDMARK.WRIST, at: [-1.7, 4.2 + 0.35 * wave(t, 1.8)] },
        }),
    },
    {
        id: 'perfetto',
        emoji: '👌',
        italian: 'Perfetto!',
        translations: ['Absolutely perfect.', 'Not one note. Flawless.', 'Precisely like Nonna used to make.'],
        how: 'Make a ring with thumb and index finger, then draw a slow straight line across the air.',
        holdable: true,
        where: [1.2, 1.4],
        variants: [{ twist: -1 }, { twist: 1 }],
        pose: (t) => ({
            curl: [0.42, 0.2, 0.12, 0.06],
            fan: 1.2,
            thumb: 'ring',
            twist: 0.5,
            tilt: 0.1,
            roll: 0.1,
            pin: { landmark: LANDMARK.WRIST, at: [-1.8 + 1.0 * wave(t, 0.45), 4.0] },
        }),
    },
    {
        id: 'buonissimo',
        emoji: '😋',
        italian: 'Buonissimo!',
        translations: ['This is DELICIOUS.', 'I will be needing the recipe. And seconds.', 'My compliments to the chef.'],
        how: 'Poke your index finger into your cheek and twist it like a screwdriver.',
        touchesFace: true,
        where: [0.15, 0.15],
        pose: (t) => ({
            ...POINTING,
            twist: 2.7 + 0.65 * wave(t, 1.6),
            tilt: -0.15,
            roll: 0.95,
            pin: { landmark: LANDMARK.INDEX_TIP, at: [-0.85, 1.05] },
        }),
    },
    {
        id: 'chissenefrega',
        emoji: '🤷',
        italian: 'Chi se ne frega!',
        translations: ['I could not care less.', 'And this is my problem because...?', 'Tell it to someone who cares.'],
        how: 'Brush the backs of your fingers forward from under your chin.',
        touchesFace: true,
        where: [0.2, 0.2],
        pose: (t) => {
            const flick = ramp(((t * 1.1) % 1) * 1.7 - 0.35)
            return {
                curl: [0.25, 0.25, 0.26, 0.28].map((c) => mix(c, 0.05, flick)),
                fan: 1,
                thumb: 'up',
                twist: 2.9,
                tilt: mix(-0.3, 1.0, flick),
                roll: 0.95,
                pin: { landmark: LANDMARK.MIDDLE_TIP, at: [mix(0, -0.7, flick), mix(1.85, 2.3, flick)] },
            }
        },
    },
    {
        id: 'corna',
        emoji: '🤘',
        italian: 'Facciamo le corna!',
        translations: ['Begone, bad luck!', 'Warding off the evil eye, one moment.', 'Do NOT jinx this.'],
        how: 'Stick out index and little finger, fold the rest. Pointing down keeps bad luck away.',
        holdable: true,
        where: [1.8, 1.8],
        variants: [{ roll: Math.PI - 0.1, twist: Math.PI }, { twist: Math.PI }, { roll: Math.PI - 0.1 }],
        pose: (t) => ({
            curl: [0.05, 0.85, 0.85, 0.06],
            fan: 1.2,
            thumb: 'tucked',
            twist: 0.1,
            tilt: 0.1 + 0.1 * wave(t, 1.2),
            roll: 0.1,
            pin: { landmark: LANDMARK.MIDDLE_BASE, at: [-1.9, 3.0] },
        }),
    },
    {
        id: 'bacio',
        emoji: '😘',
        italian: "Un bacio allo chef!",
        translations: ["Chef's kiss. Magnifico.", 'Exquisite. I may weep.', 'So good it deserves a kiss.'],
        how: 'Kiss your bunched fingertips, then throw your hand open and away.',
        cue: [0.12 / BACIO_HZ, 0.28 / BACIO_HZ],
        touchesFace: true,
        where: [0.15, 0.15],
        pose: (t) => {
            const phase = (t * BACIO_HZ) % 1
            // The fingertips stay on the lips until 0.3 of the way through.
            const release = ramp((phase - 0.3) * 4) * (1 - ramp((phase - 0.85) * 7))
            return {
                curl: PURSED.curl.map((c) => mix(c, 0.05, release)),
                fan: mix(PURSED.fan, 1.4, release),
                thumb: release < 0.4 ? 'pinch' : 'out',
                twist: 2.8,
                tilt: mix(-0.1, 0.4, release),
                roll: 0.6,
                pin: { landmark: LANDMARK.MIDDLE_TIP, at: [mix(-0.05, -1.7, release), mix(1.1, 0.7, release)] },
            }
        },
    },
    {
        id: 'occhio',
        emoji: '👁️',
        italian: 'Occhio!',
        translations: ['Watch out. That one is sly.', 'Keep your eyes open...', 'I see what you are doing.'],
        how: 'Put your index finger just under your eye and tug the skin down a little.',
        touchesFace: true,
        holdable: true,
        where: [0.12, 0.1],
        pose: (t) => ({
            ...POINTING,
            twist: 2.7,
            tilt: -0.1,
            roll: 0.5,
            pin: { landmark: LANDMARK.INDEX_TIP, at: [-0.52, 0.36 + 0.07 * wave(t, 0.8)] },
        }),
    },
    {
        id: 'niente',
        emoji: '🫳',
        italian: "Non c'è niente!",
        translations: ['There is nothing left. Nothing!', 'All gone. The panettone is finished.', 'Nope. Zero. Niente.'],
        how: 'Make an L with thumb and index finger, then rock it from side to side by twisting your wrist.',
        where: [1.4, 1.1],
        pose: (t) => ({
            curl: [0.05, 0.8, 0.85, 0.85],
            fan: 1,
            thumb: 'out',
            twist: 0.4 + 0.9 * wave(t, 1.5),
            tilt: 0.05,
            roll: 0.05,
            pin: { landmark: LANDMARK.WRIST, at: [-1.9, 4.1] },
        }),
    },
]

// The model needs a way to say "that is just a hand".
export const NOTHING = 'nothing'
export const LABELS = [...GESTURES.map((g) => g.id), NOTHING]
