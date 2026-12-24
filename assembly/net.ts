// One hidden layer, softmax output, trained by backpropagation. That is the whole brain.

const INPUTS: i32 = 206
const HIDDEN: i32 = 40
const OUTPUTS: i32 = 9

const input = new StaticArray<f32>(INPUTS)
const hidden = new StaticArray<f32>(HIDDEN)
const output = new StaticArray<f32>(OUTPUTS)

const HIDDEN_BIAS: i32 = INPUTS * HIDDEN
const OUTPUT_WEIGHTS: i32 = HIDDEN_BIAS + HIDDEN
const OUTPUT_BIAS: i32 = OUTPUT_WEIGHTS + HIDDEN * OUTPUTS
const WEIGHTS: i32 = OUTPUT_BIAS + OUTPUTS
const weights = new StaticArray<f32>(WEIGHTS)

export function inputPointer(): usize { return changetype<usize>(input) }
export function outputPointer(): usize { return changetype<usize>(output) }
export function weightsPointer(): usize { return changetype<usize>(weights) }
export function inputCount(): i32 { return INPUTS }
export function hiddenCount(): i32 { return HIDDEN }
export function outputCount(): i32 { return OUTPUTS }
export function weightCount(): i32 { return WEIGHTS }

export function predict(): void {
  for (let h = 0; h < HIDDEN; h++) {
    let sum: f32 = weights[HIDDEN_BIAS + h]
    for (let i = 0; i < INPUTS; i++) sum += input[i] * weights[h * INPUTS + i]
    hidden[h] = Mathf.tanh(sum)
  }
  let highest: f32 = -Infinity
  for (let o = 0; o < OUTPUTS; o++) {
    let sum: f32 = weights[OUTPUT_BIAS + o]
    for (let h = 0; h < HIDDEN; h++) sum += hidden[h] * weights[OUTPUT_WEIGHTS + o * HIDDEN + h]
    output[o] = sum
    highest = max(highest, sum)
  }
  let total: f32 = 0
  for (let o = 0; o < OUTPUTS; o++) {
    output[o] = Mathf.exp(output[o] - highest)
    total += output[o]
  }
  for (let o = 0; o < OUTPUTS; o++) output[o] /= total
}

// Nudges the weights towards `label` for the current input. Returns the loss before the nudge.
export function learn(label: i32, rate: f32): f32 {
  predict()
  const loss: f32 = -Mathf.log(max(output[label], 1e-7))
  for (let h = 0; h < HIDDEN; h++) {
    let blame: f32 = 0
    for (let o = 0; o < OUTPUTS; o++) {
      const error: f32 = output[o] - (o == label ? 1 : 0)
      const at = OUTPUT_WEIGHTS + o * HIDDEN + h
      blame += error * weights[at]
      weights[at] -= rate * error * hidden[h]
    }
    const step: f32 = rate * blame * (1 - hidden[h] * hidden[h])
    for (let i = 0; i < INPUTS; i++) weights[h * INPUTS + i] -= step * input[i]
    weights[HIDDEN_BIAS + h] -= step
  }
  for (let o = 0; o < OUTPUTS; o++) weights[OUTPUT_BIAS + o] -= rate * (output[o] - (o == label ? 1 : 0))
  return loss
}
