import { NOTHING } from './gestures.js'

export const WATCH_SECONDS = 4
export const TRY_SECONDS = 8
const STEADY_SECONDS = 1
const NAILED = 95

const GRADES = [
    { from: 90, title: 'Nato a Napoli!', remark: 'Are you sure you are not from Naples?' },
    { from: 70, title: 'Quasi italiano!', remark: 'Nonna nods, slowly.' },
    { from: 40, title: 'Turista!', remark: 'Brave. The waiter will answer you in English.' },
    { from: 0, title: 'Mamma mia...', remark: 'Nonna has left the room.' },
]
export const gradeFor = (score) => GRADES.find(({ from }) => score >= from)

// The best second of the attempt, out of 100, so a lucky frame is not enough.
function bestSteadySecond(samples) {
    let best = 0
    let first = 0
    let sum = 0
    samples.forEach(({ t, chance }, last) => {
        sum += chance
        while (t - samples[first].t > STEADY_SECONDS) {
            sum -= samples[first++].chance
        }
        if (first > 0) {
            best = Math.max(best, sum / (last - first + 1))
        }
    })
    return Math.round(best * 100)
}

function mostCommon(labels) {
    const counts = new Map()
    labels.forEach((label) => counts.set(label, (counts.get(label) ?? 0) + 1))
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

// One go at copying the puppet: watch, try, result.
export function createExercise(gesture, startedAt) {
    const tryFrom = startedAt + WATCH_SECONDS
    const samples = []
    let result = null

    return {
        gesture,
        // Takes the current reading of each visible hand.
        see(t, readings) {
            if (t < tryFrom) {
                return { phase: 'watch', secondsLeft: Math.ceil(tryFrom - t) }
            }
            if (result) {
                return result
            }
            const chance = Math.max(0, ...readings.map(({ chances }) => chances[gesture.id]))
            samples.push({ t, chance, labels: readings.map(({ label }) => label) })
            const score = bestSteadySecond(samples)
            if (score < NAILED && t < tryFrom + TRY_SECONDS) {
                return { phase: 'try', secondsLeft: Math.ceil(tryFrom + TRY_SECONDS - t), chance }
            }
            const labels = samples.flatMap((sample) => sample.labels)
            result = {
                phase: 'result',
                score,
                sawHand: labels.length > 0,
                mistakenFor: mostCommon(labels.filter((label) => label !== gesture.id && label !== NOTHING)),
            }
            return result
        },
    }
}
