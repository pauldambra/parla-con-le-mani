// A puppet hand with the same 21 landmarks MediaPipe reports.
// Face units: origin between the eyes, 1 = distance between the eyes, y points down.

export const LANDMARK = { WRIST: 0, THUMB_TIP: 4, INDEX_BASE: 5, INDEX_TIP: 8, MIDDLE_BASE: 9, MIDDLE_TIP: 12, RING_TIP: 16, PINKY_BASE: 17, PINKY_TIP: 20 }

export const FACE = { rightEye: [-0.5, 0], leftEye: [0.5, 0], mouth: [0, 1.1] }

const HAND_SCALE = 1.45 // wrist to middle knuckle, in eye distances
const FINGERS = [
    { base: [0.27, 0.97], bones: [0.46, 0.27, 0.22] },
    { base: [0.0, 1.0], bones: [0.5, 0.31, 0.23] },
    { base: [-0.23, 0.94], bones: [0.46, 0.29, 0.23] },
    { base: [-0.44, 0.83], bones: [0.36, 0.21, 0.2] },
]

// Hand space: x towards the thumb, y along the fingers, z out of the palm.
function finger({ base, bones }, curl, fan) {
    const joints = [[base[0], base[1], 0]]
    const reach = bones[0] + bones[1] + bones[2]
    let angle = 0
    let travelled = 0
    let [, y, z] = joints[0]
    bones.forEach((bone, i) => {
        angle += curl * [1.45, 1.75, 1.0][i]
        travelled += bone
        y += bone * Math.cos(angle)
        z += bone * Math.sin(angle)
        joints.push([base[0] * (1 + ((fan - 1) * travelled) / reach), y, z])
    })
    return joints
}

const THUMB_TARGETS = {
    out: () => [1.2, 0.85, 0.1],
    up: () => [0.72, 1.3, 0.1],
    tucked: () => [-0.05, 0.85, 0.42],
    pinch: (fingers) => fingers[0][3].map((v, i) => (v + fingers[1][3][i]) / 2 + [0.06, -0.06, 0.02][i]),
    ring: (fingers) => fingers[0][3].map((v, i) => v + [0.03, -0.05, 0.02][i]),
}

function thumb(tip) {
    const root = [0.42, 0.34, 0.12]
    const knuckle = [0.6, 0.68, 0.28]
    const joint = tip.map((v, i) => knuckle[i] + (v - knuckle[i]) * 0.55 + [0.04, 0, 0.03][i])
    return [root, knuckle, joint, tip]
}

const rotate = (a, b, angle) => [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)]

// pose: { curl: [index, middle, ring, pinky], fan, thumb, twist, tilt, roll, pin: { landmark, at } }
//   twist turns the wrist like a doorknob (0 = palm to camera), tilt leans the fingers
//   towards the camera, roll spins the hand clockwise on screen.
export function handLandmarks(pose) {
    const fingers = FINGERS.map((f, i) => finger(f, pose.curl[i], pose.fan))
    const joints = [[0, 0, 0], ...thumb(THUMB_TARGETS[pose.thumb](fingers)), ...fingers.flat()]
    const onScreen = joints.map(([x, y, z]) => {
        ;[x, z] = rotate(x, z, pose.twist)
        ;[y, z] = rotate(y, z, pose.tilt)
        ;[x, y] = rotate(x, y, -pose.roll)
        return [x * HAND_SCALE, -y * HAND_SCALE, -z * HAND_SCALE]
    })
    const pinned = onScreen[pose.pin.landmark]
    return onScreen.map(([x, y, z]) => [x - pinned[0] + pose.pin.at[0], y - pinned[1] + pose.pin.at[1], z])
}
