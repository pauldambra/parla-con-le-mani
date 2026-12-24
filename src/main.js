import '@fontsource-variable/bodoni-moda/wght-italic.css'
import './style.css'
import { createBrain } from './brain.js'
import { openCamera } from './camera.js'
import { GESTURES, NOTHING } from './gestures.js'
import { teach } from './lessons.js'
import { createListener } from './listener.js'
import { drawLights, drawPuppetHead } from './lights.js'
import { openPuppetShow, PUPPET_FACE } from './puppet-show.js'
import netUrl from './net.wasm?url'
import weightsUrl from './weights.bin?url'

const SUBTITLE_SECONDS = 2.5
const COUNTDOWN_SECONDS = 3
const RECORDING_SECONDS = 6
const JUST_TALKING = {
    id: NOTHING,
    emoji: '🖐️',
    italian: 'Just my hands',
    how: 'If it hears things you never said, record yourself waving about normally.',
}

const $ = (id) => document.getElementById(id)
const now = () => performance.now() / 1000
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000))
const bytes = async (url) => (await fetch(url)).arrayBuffer()

const [net, trainedWeights] = await Promise.all([bytes(netUrl), bytes(weightsUrl)])
// Lessons build on one training run, so they do not carry over to the next.
const LESSONS_KEY = `lessons-${new Float32Array(trainedWeights)[0]}`
const brain = await createBrain(net)
const listener = createListener(brain)
const context = $('canvas').getContext('2d')

let source = null
let chosen = null
let recordings = null
let spoken = { id: null, at: 0 }

function recallLessons() {
    const lessons = JSON.parse(localStorage.getItem(LESSONS_KEY) ?? 'null')
    brain.weights.set(lessons ?? new Float32Array(trainedWeights))
    $('forget').hidden = !lessons
}

function say(id, t) {
    if (id && id !== spoken.id) {
        const { italian, translations } = GESTURES.find((g) => g.id === id)
        $('italian').textContent = italian
        $('translation').textContent = translations[Math.floor(Math.random() * translations.length)]
    }
    if (id) {
        spoken = { id, at: t }
    } else if (t - spoken.at > SUBTITLE_SECONDS) {
        spoken = { id: null, at: t }
    }
    $('subtitle').hidden = !spoken.id
    for (const button of $('gestures').children) {
        button.classList.toggle('spoken', button.dataset.id === spoken.id)
    }
}

function tick() {
    const t = now()
    const { canvas } = context
    const [width, height] = source.size()
    if (canvas.width !== width || canvas.height !== height) {
        Object.assign(canvas, { width, height })
    }
    const frame = source.read(t)
    context.clearRect(0, 0, width, height)
    if (source.request) {
        drawPuppetHead(context, PUPPET_FACE)
    }
    for (const hand of frame.hands) {
        drawLights(context, hand, t)
    }
    const heard = listener.see(frame)
    const lesson = recordings && listener.raisedHand()
    if (lesson) {
        recordings.push(lesson)
    }
    say(recordings ? null : heard.includes(spoken.id) ? spoken.id : heard[0], t)
    requestAnimationFrame(tick)
}

function choose(gesture) {
    chosen = gesture
    $('how').textContent = gesture.how
    $('teach').hidden = Boolean(source.request)
    source.request?.(gesture.id)
    for (const button of $('gestures').children) {
        button.setAttribute('aria-pressed', button.dataset.id === gesture.id)
    }
}

async function recordLesson() {
    const { id, italian } = chosen
    $('teach').disabled = true
    for (let left = COUNTDOWN_SECONDS; left > 0; left--) {
        $('how').textContent = `Get ready: ${italian} ${left}...`
        await wait(1)
    }
    $('how').textContent = 'Go! Keep doing it with one hand, and move around a little.'
    recordings = []
    await wait(RECORDING_SECONDS)
    const lesson = recordings
    recordings = null
    if (lesson.length < 20) {
        $('how').textContent = 'I could not see your hand well enough. Try again with your whole hand in view.'
    } else {
        teach(brain, lesson, id, Math.random)
        localStorage.setItem(LESSONS_KEY, JSON.stringify([...brain.weights]))
        $('forget').hidden = false
        $('how').textContent = `Capito! I learned your version from ${lesson.length} examples. Try it.`
    }
    $('teach').disabled = false
}

function start(opened) {
    source = opened
    const choices = source.request ? GESTURES : [...GESTURES, JUST_TALKING]
    $('gestures').replaceChildren(
        ...choices.map((gesture) => {
            const button = document.createElement('button')
            const emoji = document.createElement('span')
            emoji.textContent = gesture.emoji
            button.append(emoji, gesture.italian)
            button.dataset.id = gesture.id
            button.onclick = () => choose(gesture)
            return button
        })
    )
    $('welcome').hidden = true
    $('controls').hidden = false
    tick()
}

const CAMERA_PROBLEMS = {
    NotAllowedError: 'The camera is blocked. Allow it in your browser settings, then try again.',
    NotFoundError: 'No camera found. Plug one in, or watch the puppet.',
}

$('use-puppet').onclick = () => start(openPuppetShow())
$('use-camera').onclick = async ({ currentTarget: button }) => {
    button.disabled = true
    button.textContent = 'Warming up...'
    $('problem').textContent = ''
    try {
        start(await openCamera($('video')))
    } catch (error) {
        console.error(error)
        $('problem').textContent = CAMERA_PROBLEMS[error.name] ?? `Could not start: ${error.message}`
        button.disabled = false
        button.textContent = 'Turn on the camera'
    }
}
$('teach').onclick = recordLesson
$('forget').onclick = () => {
    localStorage.removeItem(LESSONS_KEY)
    recallLessons()
    $('how').textContent = 'Forgotten. Back to the original training.'
}
recallLessons()
