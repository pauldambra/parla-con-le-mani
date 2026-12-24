import { FaceDetector, HandLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

const MODELS = 'https://storage.googleapis.com/mediapipe-models'
const HAND_MODEL = `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`
const FACE_MODEL = `${MODELS}/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite`
// A hand in front of the mouth often hides the face from the detector for a moment.
const REMEMBER_FACE_SECONDS = 1.5

export async function loadTracker() {
    const wasm = { wasmLoaderPath, wasmBinaryPath }
    const options = (modelAssetPath) => ({ baseOptions: { modelAssetPath, delegate: 'GPU' }, runningMode: 'VIDEO' })
    const hands = await HandLandmarker.createFromOptions(wasm, { ...options(HAND_MODEL), numHands: 2 })
    const faces = await FaceDetector.createFromOptions(wasm, options(FACE_MODEL))
    let face = null
    let faceSeenAt = 0

    // Reads the hands and face from a picture, in units of the picture's height.
    return function track(picture, width, height, t) {
        const aspect = width / height
        const [detection] = faces.detectForVideo(picture, t * 1000).detections
        if (detection) {
            const [rightEye, leftEye, , mouth] = detection.keypoints.map(({ x, y }) => [x * aspect, y])
            face = { rightEye, leftEye, mouth }
            faceSeenAt = t
        } else if (t - faceSeenAt > REMEMBER_FACE_SECONDS) {
            face = null
        }
        const { landmarks } = hands.detectForVideo(picture, t * 1000)
        return { t, face, hands: landmarks.map((hand) => hand.map(({ x, y, z }) => [x * aspect, y, z * aspect])) }
    }
}

export async function openCamera(video) {
    const [stream, track] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' } }),
        loadTracker(),
    ])
    video.srcObject = stream
    await video.play()
    return {
        size: () => [video.videoWidth, video.videoHeight],
        read: (t) => track(video, video.videoWidth, video.videoHeight, t),
    }
}
