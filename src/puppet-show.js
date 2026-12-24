import { FACE, handLandmarks } from './puppet.js'
import { GESTURES } from './gestures.js'

const SIZE = [1280, 720]
const VIEW_HEIGHT = 8.2 // face units from top to bottom of the stage
const SECONDS_EACH = 5

const place = ([x, y, z = 0]) => [x / VIEW_HEIGHT + SIZE[0] / SIZE[1] / 2, (y + 1.7) / VIEW_HEIGHT, z / VIEW_HEIGHT]
export const PUPPET_FACE = Object.fromEntries(Object.entries(FACE).map(([name, point]) => [name, place(point).slice(0, 2)]))

// Performs every gesture in turn, or one on request, in the same frames the camera produces.
export function openPuppetShow() {
    let request = null
    return {
        size: () => SIZE,
        request: (id) => (request = id),
        read(t) {
            const gesture = GESTURES.find((g) => g.id === request) ?? GESTURES[Math.floor(t / SECONDS_EACH) % GESTURES.length]
            return { t, face: PUPPET_FACE, hands: [handLandmarks(gesture.pose(t)).map(place)] }
        },
    }
}
