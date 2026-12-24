// Draws a tracked hand as a string of Christmas lights.

const STRINGS = [
    [0, 1, 2, 3, 4],
    [0, 5, 6, 7, 8],
    [5, 9, 10, 11, 12],
    [9, 13, 14, 15, 16],
    [13, 17, 18, 19, 20],
    [0, 17],
]
const BULBS = ['#ff4d3d', '#ffc53d', '#3ddc84', '#4da3ff', '#ff7ad9']

export function drawLights(context, hand, t) {
    const { height } = context.canvas
    const at = (i) => [hand[i][0] * height, hand[i][1] * height]
    const palm = Math.hypot(...[0, 1, 2].map((axis) => hand[0][axis] - hand[9][axis])) * height

    context.lineCap = context.lineJoin = 'round'
    context.strokeStyle = '#0f5132'
    context.lineWidth = palm * 0.07
    for (const string of STRINGS) {
        context.beginPath()
        string.forEach((i) => context.lineTo(...at(i)))
        context.stroke()
    }
    hand.forEach((_, i) => {
        const glow = 0.65 + 0.35 * Math.sin(t * 5 + i * 1.9)
        context.fillStyle = BULBS[i % BULBS.length]
        context.shadowColor = context.fillStyle
        context.shadowBlur = palm * 0.4 * glow
        context.beginPath()
        context.arc(...at(i), palm * (0.07 + 0.02 * glow), 0, Math.PI * 2)
        context.fill()
    })
    context.shadowBlur = 0
}

export function drawPuppetHead(context, { rightEye, leftEye, mouth }) {
    const { width, height } = context.canvas
    const [rx, ry, lx, ly, mx, my] = [...rightEye, ...leftEye, ...mouth].map((v) => v * height)
    const eyes = lx - rx
    const shape = (colour, draw) => {
        context.fillStyle = colour
        context.beginPath()
        draw()
        context.fill()
    }
    shape('#31506b', () => context.ellipse(mx, my + eyes * 5, eyes * 3, eyes * 3.4, 0, 0, Math.PI * 2))
    shape('#e3a984', () => context.rect(mx - eyes * 0.45, my, eyes * 0.9, eyes * 1.6))
    shape('#f0bd97', () => context.ellipse(mx, my - eyes * 0.55, eyes * 1.12, eyes * 1.45, 0, 0, Math.PI * 2))
    shape('#c8202f', () => {
        context.moveTo(mx - eyes * 1.15, my - eyes * 1.45)
        context.quadraticCurveTo(mx, my - eyes * 3.4, mx + eyes * 1.5, my - eyes * 1.9)
        context.lineTo(mx + eyes * 1.15, my - eyes * 1.4)
    })
    shape('#fff', () => context.roundRect(mx - eyes * 1.25, my - eyes * 1.65, eyes * 2.5, eyes * 0.42, eyes * 0.2))
    shape('#fff', () => context.arc(mx + eyes * 1.5, my - eyes * 1.9, eyes * 0.24, 0, Math.PI * 2))
    shape('#22160f', () => [context.arc(rx, ry, eyes * 0.09, 0, 7), context.closePath(), context.arc(lx, ly, eyes * 0.09, 0, 7)])
    shape('#22160f', () => {
        context.moveTo(mx, my - eyes * 0.3)
        context.quadraticCurveTo(mx + eyes * 0.5, my - eyes * 0.35, mx + eyes * 0.75, my - eyes * 0.4)
        context.quadraticCurveTo(mx + eyes * 0.4, my, mx, my - eyes * 0.12)
        context.quadraticCurveTo(mx - eyes * 0.4, my, mx - eyes * 0.75, my - eyes * 0.4)
        context.quadraticCurveTo(mx - eyes * 0.5, my - eyes * 0.35, mx, my - eyes * 0.3)
    })
    shape('#a33b36', () => context.ellipse(mx, my + eyes * 0.08, eyes * 0.22, eyes * 0.09, 0, 0, Math.PI * 2))
}
