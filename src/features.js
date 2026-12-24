import { LANDMARK } from './puppet.js'

// A frame is { t, hand: 21 x [x, y, z], face: { rightEye, leftEye, mouth } | null }
// with t in seconds and all axes on the same scale. This turns the last second of
// frames into the fixed list of numbers the network reads.

export const WINDOW_SECONDS = 1
const KEYFRAME_AGES = [0.8, 0.4, 0]
const TIPS = [LANDMARK.THUMB_TIP, LANDMARK.INDEX_TIP, LANDMARK.MIDDLE_TIP, LANDMARK.RING_TIP, LANDMARK.PINKY_TIP]

const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length
const deviation = (values) => {
    const middle = mean(values)
    return Math.sqrt(mean(values.map((v) => (v - middle) ** 2)))
}
const centre = (points) => points[0].map((_, axis) => mean(points.map((p) => p[axis])))
const tips = (hand) => TIPS.map((i) => hand[i])

function faceOffsets({ hand, face }) {
    if (!face) {
        return [0, 0, 0, 0, 0, 0]
    }
    const unit = distance(face.leftEye, face.rightEye)
    return [hand[LANDMARK.INDEX_TIP], centre(tips(hand)), hand[LANDMARK.WRIST]].flatMap((point) =>
        [0, 1].map((axis) => 1.5 * Math.tanh((point[axis] - face.mouth[axis]) / unit / 1.5))
    )
}

function motion(frames, scale) {
    const wobble = (read) => Math.min(2, (3 * deviation(frames.map(read))) / scale)
    const across = (axis) => ({ hand }) => hand[LANDMARK.INDEX_BASE][axis] - hand[LANDMARK.PINKY_BASE][axis]
    const spread = ({ hand }) => {
        const middle = centre(tips(hand))
        return mean(tips(hand).map((tip) => distance(tip, middle)))
    }
    return [
        ...[0, 1].map((axis) => wobble(({ hand }) => hand[LANDMARK.WRIST][axis])),
        ...[0, 1].map((axis) => wobble(({ hand }) => centre(tips(hand))[axis])),
        ...[0, 1].map((axis) => wobble(across(axis))),
        wobble(spread),
    ]
}

export function hasEnoughHistory(frames) {
    return frames.length >= 6 && frames.at(-1).t - frames[0].t >= WINDOW_SECONDS * 0.8
}

export function toFeatures(frames) {
    const now = frames.at(-1).t
    const scale = mean(frames.map(({ hand }) => distance(hand[LANDMARK.WRIST], hand[LANDMARK.MIDDLE_BASE])))
    const keyframes = KEYFRAME_AGES.map((age) =>
        frames.reduce((best, f) => (Math.abs(now - age - f.t) < Math.abs(now - age - best.t) ? f : best))
    )
    const shape = ({ hand }) =>
        hand.slice(1).flatMap((point) => point.map((v, axis) => (v - hand[LANDMARK.WRIST][axis]) / scale))
    return Float32Array.from([
        ...keyframes.flatMap((frame) => [...shape(frame), ...faceOffsets(frame)]),
        ...motion(frames, scale),
        frames.at(-1).face ? 1 : 0,
    ])
}

export const FEATURE_COUNT = KEYFRAME_AGES.length * (20 * 3 + 6) + 7 + 1
