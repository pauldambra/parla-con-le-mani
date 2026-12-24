# Parla con le mani

Do an Italian hand gesture at your webcam and get subtitles.

**[Try it](https://pauldambra.github.io/parla-con-le-mani/)**. Your video never leaves your computer.

```bash
npm install
npm run dev
```

1. MediaPipe (WASM) finds 21 hand joints and your face in each video frame.
2. `src/features.js` boils the last second down to 206 numbers.
3. `assembly/net.ts`, a tiny neural net compiled to WASM, picks the gesture.

There is no dataset. `src/gestures.js` describes each gesture as a puppet pose, and
`src/performers.js` generates thousands of slightly different people performing it.
"Teach it my version" fine-tunes the same net in the browser.

After changing a gesture or the net, run `npm run train`, then `npm test`.
If you add a gesture, also raise `OUTPUTS` in `assembly/net.ts`.

## Licence

[MIT](LICENSE), provided as is. The built site also includes
[MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0) and the Bodoni Moda font (OFL 1.1).
