import { LABELS } from './gestures.js'
import { toFeatures } from './features.js'

export async function createBrain(wasmBytes) {
    const { instance } = await WebAssembly.instantiate(wasmBytes)
    const net = instance.exports
    const view = (pointer, length) => new Float32Array(net.memory.buffer, pointer, length)
    const input = view(net.inputPointer(), net.inputCount())
    const output = view(net.outputPointer(), net.outputCount())
    const weights = view(net.weightsPointer(), net.weightCount())

    return {
        weights,
        randomise(random) {
            const size = 1 / Math.sqrt(net.inputCount())
            weights.forEach((_, i) => (weights[i] = (random() * 2 - 1) * size))
        },
        read(frames) {
            input.set(toFeatures(frames))
            net.predict()
            const best = output.indexOf(Math.max(...output))
            return {
                label: LABELS[best],
                confidence: output[best],
                chances: Object.fromEntries(LABELS.map((label, i) => [label, output[i]])),
            }
        },
        learn(frames, label, rate) {
            input.set(toFeatures(frames))
            return net.learn(LABELS.indexOf(label), rate)
        },
    }
}
