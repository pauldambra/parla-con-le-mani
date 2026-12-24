import { hasEnoughHistory } from './features.js'
import { createInterpreter } from './interpreter.js'
import { LANDMARK } from './puppet.js'

const FORGET_SECONDS = 0.3
const LONGEST_JUMP = 0.35 // picture heights a wrist can move between frames

// Follows each hand separately. The tracker lists hands in any order, so each one
// is matched to the closest hand from the frame before.
export function createListener(brain) {
    let followed = []
    let now = 0

    return {
        // Takes { t, face, hands } and returns the gestures being performed.
        see({ t, face, hands }) {
            now = t
            followed = followed.filter((f) => t - f.t <= FORGET_SECONDS)
            const pairs = hands
                .flatMap((hand) => {
                    const wrist = hand[LANDMARK.WRIST]
                    return followed.map((f) => ({ hand, f, gap: Math.hypot(wrist[0] - f.wrist[0], wrist[1] - f.wrist[1]) }))
                })
                .filter(({ gap }) => gap <= LONGEST_JUMP)
                .sort((a, b) => a.gap - b.gap)
            const matches = new Map()
            for (const { hand, f } of pairs) {
                if (!matches.has(hand) && ![...matches.values()].includes(f)) {
                    matches.set(hand, f)
                }
            }
            return hands
                .map((hand) => {
                    let match = matches.get(hand)
                    if (!match) {
                        match = { interpreter: createInterpreter(brain) }
                        followed.push(match)
                    }
                    Object.assign(match, { t, wrist: hand[LANDMARK.WRIST] })
                    return match.interpreter.see({ t, face, hand })
                })
                .filter(Boolean)
        },
        // The latest raw guess for each hand in view.
        readings: () => followed.filter((f) => f.t === now).flatMap((f) => f.interpreter.reading() ?? []),
        // The recent frames of the highest hand, once there are enough to learn from.
        raisedHand() {
            const [highest] = [...followed].sort((a, b) => a.wrist[1] - b.wrist[1])
            const frames = highest?.interpreter.frames() ?? []
            return hasEnoughHistory(frames) ? frames : null
        },
    }
}
