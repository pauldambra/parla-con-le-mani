import '@fontsource-variable/bodoni-moda/wght-italic.css'
import './style.css'
import { createBrain } from './brain.js'
import { openCamera } from './camera.js'
import { GESTURES, NOTHING } from './gestures.js'
import { teach } from './lessons.js'
import { createListener } from './listener.js'
import { createExercise, gradeFor } from './school.js'
import { drawLights, drawPuppetHead } from './lights.js'
import { openPuppetShow } from './puppet-show.js'
import netUrl from './net.wasm?url'
import weightsUrl from './weights.bin?url'

const PICK_A_GESTURE = 'Pick a gesture to see how it goes.'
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
let mode = 'translate'
let exercise = null
let finished = false
const marks = new Map()
const teacher = openPuppetShow()
const teacherContext = $('teacher').getContext('2d')

function recallLessons() {
    const lessons = JSON.parse(localStorage.getItem(LESSONS_KEY) ?? 'null')
    brain.weights.set(lessons ?? new Float32Array(trainedWeights))
    $('forget').hidden = !lessons
}

const gestureCalled = (id) => GESTURES.find((g) => g.id === id)

function caption(title, line) {
    $('italian').textContent = title
    $('translation').textContent = line
}

function say(id, t) {
    if (id && id !== spoken.id) {
        const { italian, translations } = gestureCalled(id)
        caption(italian, translations[Math.floor(Math.random() * translations.length)])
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

function drawPuppet(context, { face, hands, t }) {
    context.clearRect(0, 0, context.canvas.width, context.canvas.height)
    drawPuppetHead(context, face)
    hands.forEach((hand) => drawLights(context, hand, t))
}

function explain({ score, sawHand, mistakenFor }) {
    if (!sawHand) {
        return 'I could not see your hand. Keep all of it in the picture.'
    }
    if (score < 70 && mistakenFor) {
        return `That looked more like "${gestureCalled(mistakenFor).italian}" ${exercise.gesture.how}`
    }
    return score < 90 ? exercise.gesture.how : 'Bravissimo.'
}

function finishExercise(result) {
    finished = true
    const { id } = exercise.gesture
    const { title, remark } = gradeFor(result.score)
    marks.set(id, Math.max(result.score, marks.get(id) ?? 0))
    caption(title, `${result.score} out of 100. ${remark}`)
    showMarks()
    $('how').textContent = explain(result)
    $('again').hidden = $('next').hidden = false
    if (marks.size === GESTURES.length) {
        const average = Math.round([...marks.values()].reduce((sum, mark) => sum + mark, 0) / marks.size)
        $('how').textContent += ` School report: ${average} out of 100 on average. ${gradeFor(average).title}`
    }
}

function runExercise(t) {
    drawPuppet(teacherContext, teacher.read(t))
    if (finished) {
        return
    }
    const state = exercise.see(t, listener.readings())
    $('meter').hidden = state.phase !== 'try'
    if (state.phase === 'watch') {
        caption(exercise.gesture.italian, `Watch the puppet. Your turn in ${state.secondsLeft}`)
    } else if (state.phase === 'try') {
        caption(exercise.gesture.italian, `Your turn! ${state.secondsLeft}`)
        $('meter').firstElementChild.style.transform = `scaleX(${state.chance})`
    } else {
        finishExercise(state)
    }
}

function showMarks() {
    for (const button of $('gestures').children) {
        const mark = mode === 'learn' ? marks.get(button.dataset.id) : undefined
        button.querySelector('.mark').textContent = mark ?? ''
    }
}

function nextGesture() {
    const after = GESTURES.indexOf(exercise?.gesture) + 1
    const inOrder = [...GESTURES.slice(after), ...GESTURES.slice(0, after)]
    return inOrder.find(({ id }) => !marks.has(id)) ?? inOrder[0]
}

function setMode(chosenMode) {
    mode = chosenMode
    const learning = mode === 'learn'
    for (const button of $('modes').children) {
        button.setAttribute('aria-pressed', button.dataset.mode === mode)
    }
    $('teacher').hidden = !learning
    $('gestures').querySelector(`[data-id=${NOTHING}]`).hidden = learning
    $('teach').hidden = $('again').hidden = $('next').hidden = $('meter').hidden = true
    $('forget').hidden = learning || !localStorage.getItem(LESSONS_KEY)
    spoken = { id: null, at: 0 }
    say(null, now())
    showMarks()
    if (learning) {
        choose(nextGesture())
    } else {
        exercise = chosen = null
        pressGesture(null)
        $('how').textContent = PICK_A_GESTURE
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
    if (source.request) {
        drawPuppet(context, frame)
    } else {
        context.clearRect(0, 0, width, height)
        frame.hands.forEach((hand) => drawLights(context, hand, t))
    }
    const heard = listener.see(frame)
    const lesson = recordings && listener.raisedHand()
    if (lesson) {
        recordings.push(lesson)
    }
    if (exercise) {
        runExercise(t)
    } else {
        say(recordings ? null : heard.includes(spoken.id) ? spoken.id : heard[0], t)
    }
    requestAnimationFrame(tick)
}

function pressGesture(id) {
    for (const button of $('gestures').children) {
        button.setAttribute('aria-pressed', button.dataset.id === id)
    }
}

function choose(gesture) {
    chosen = gesture
    $('how').textContent = gesture.how
    pressGesture(gesture.id)
    if (mode === 'learn') {
        teacher.request(gesture.id)
        exercise = createExercise(gesture, now())
        finished = false
        $('subtitle').hidden = false
        $('again').hidden = $('next').hidden = true
    } else {
        source.request?.(gesture.id)
        $('teach').hidden = Boolean(source.request)
    }
}

// Nothing else can be picked while a lesson for the model is being recorded.
function lockControls(locked) {
    document.querySelectorAll('#controls button').forEach((button) => (button.disabled = locked))
}

async function recordLesson() {
    const { id, italian } = chosen
    lockControls(true)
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
    lockControls(false)
}

function start(opened, firstMode) {
    source = opened
    const choices = source.request ? GESTURES : [...GESTURES, JUST_TALKING]
    $('gestures').replaceChildren(
        ...choices.map((gesture) => {
            const button = document.createElement('button')
            const emoji = document.createElement('span')
            emoji.textContent = gesture.emoji
            const mark = document.createElement('b')
            mark.className = 'mark'
            button.append(emoji, gesture.italian, mark)
            button.dataset.id = gesture.id
            button.onclick = () => choose(gesture)
            return button
        })
    )
    $('welcome').hidden = true
    $('controls').hidden = false
    $('modes').hidden = Boolean(source.request)
    if (!source.request) {
        setMode(firstMode)
    }
    tick()
}

const CAMERA_PROBLEMS = {
    NotAllowedError: 'The camera is blocked. Allow it in your browser settings, then try again.',
    NotFoundError: 'No camera found. Plug one in, or watch the puppet.',
}

$('use-puppet').onclick = () => start(openPuppetShow())
async function startCamera(button, firstMode) {
    const label = button.textContent
    const buttons = [$('use-camera'), $('use-school')]
    buttons.forEach((b) => (b.disabled = true))
    button.textContent = 'Warming up...'
    $('problem').textContent = ''
    try {
        start(await openCamera($('video')), firstMode)
    } catch (error) {
        console.error(error)
        $('problem').textContent = CAMERA_PROBLEMS[error.name] ?? `Could not start: ${error.message}`
        buttons.forEach((b) => (b.disabled = false))
        button.textContent = label
    }
}
$('use-camera').onclick = () => startCamera($('use-camera'), 'translate')
$('use-school').onclick = () => startCamera($('use-school'), 'learn')
$('modes').onclick = ({ target }) => target.dataset.mode && setMode(target.dataset.mode)
$('again').onclick = () => choose(exercise.gesture)
$('next').onclick = () => choose(nextGesture())
$('teach').onclick = recordLesson
$('forget').onclick = () => {
    localStorage.removeItem(LESSONS_KEY)
    recallLessons()
    $('how').textContent = 'Forgotten. Back to the original training.'
}
recallLessons()
