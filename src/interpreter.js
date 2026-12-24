import { hasEnoughHistory, WINDOW_SECONDS } from './features.js'
import { NOTHING } from './gestures.js'

export const CONFIDENT = 0.8
const SETTLE_SECONDS = 0.35
const LONGEST_GAP_SECONDS = 0.3

// Turns a stream of frames into the gesture being performed, ignoring flickers.
export function createInterpreter(brain) {
    let frames = []
    let reading = null
    let candidate = { label: NOTHING, since: 0 }

    return {
        frames: () => frames,
        // The latest raw guess, or null when there is not enough to go on.
        reading: () => reading,
        // Returns a gesture id once it has been held long enough, otherwise null.
        see(frame) {
            if (frames.length && frame.t - frames.at(-1).t > LONGEST_GAP_SECONDS) {
                frames = []
            }
            frames = [...frames.filter((f) => frame.t - f.t <= WINDOW_SECONDS), frame]
            if (!hasEnoughHistory(frames)) {
                reading = null
                return null
            }
            reading = brain.read(frames)
            const { label, confidence } = reading
            const heard = confidence >= CONFIDENT ? label : NOTHING
            if (heard !== candidate.label) {
                candidate = { label: heard, since: frame.t }
            }
            const settled = frame.t - candidate.since >= SETTLE_SECONDS
            return settled && heard !== NOTHING ? heard : null
        },
    }
}
