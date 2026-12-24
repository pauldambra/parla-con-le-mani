# Parla con le mani

Do an Italian hand gesture at your webcam and get subtitles. Or take lessons from a puppet
in a Santa hat, who shows you a gesture and marks your attempt.

**[Try it](https://pauldambra.dev/parla-con-le-mani/)**. Your video never leaves your computer.

## How it works

```mermaid
flowchart LR
    camera[Webcam frame] --> mediapipe[MediaPipe<br>finds hands and face]
    mediapipe --> features[Last second<br>as 206 numbers]
    features --> net[Tiny neural net<br>in WASM]
    net --> translate[Subtitles]
    net --> learn[Marks out of 100]
    puppet[Puppet poses] -. trains .-> net
    puppet -. demonstrates .-> learn
```

Everything runs in the browser. There is no server.

### 1. Find the hands

Google's [MediaPipe](https://github.com/google-ai-edge/mediapipe) finds 21 joints on each hand, plus the
eyes and mouth. We did not train this part. It turns pixels into points, which makes the rest
of the problem small enough for a tiny model.

Each hand is followed separately ([`listener.js`](src/listener.js)), so two hands do not get mixed up.

### 2. Describe the last second

A single picture is not enough: a chef's kiss is a movement. [`features.js`](src/features.js) turns the last second
of each hand into 206 numbers:

- the shape of the hand at three moments
- where it was compared with the face at those moments
- how much it moved, twisted and opened
- whether a face was visible

Positions are measured in hand sizes and eye distances, so it does not matter how big you are
or where you stand.

### 3. Name the gesture

[`net.ts`](assembly/net.ts) is a neural net written from scratch: 206 inputs, one hidden layer of 40, and 9 outputs
(eight gestures and "just a hand"). It has 8,649 weights. The code is 3.5 KB of WASM and the weights are 35 KB.

A subtitle appears only when the net is at least 80% sure and stays sure for about a third of a second.

### The training data is made up

Nobody was filmed. Each gesture is described once, as a puppet pose that changes over time
([`gestures.js`](src/gestures.js)). [`performers.js`](src/performers.js) then invents people performing it: different proportions,
speeds, angles and habits, either hand, with errors like the ones the hand tracker makes. The net
trained on 150,000 of these performances.

The catch is that the net only knows what the puppet can do. An early puppet did 🤌 with
fingers too neatly together, and the net missed real ones. The fix was to measure tracked
hands and correct the puppet.

**Teach it my version** helps with the same problem. It records you for six seconds, then trains the same
net in your browser, mixing in puppet performances so it does not forget the other gestures.

### Lessons

The poses that made the training data also animate the puppet teacher. The net does the marking:
your mark is its average confidence over your best second ([`school.js`](src/school.js)).

## What it is built with

| Part | Technology |
|---|---|
| Hand and face tracking | MediaPipe Tasks Vision (WASM, using the GPU) |
| Neural net and its training | [AssemblyScript](https://www.assemblyscript.org), compiled to WASM |
| Page | Plain JavaScript, HTML, CSS and canvas, with no framework |
| Build and tests | [Vite](https://vite.dev) and Node's built-in test runner |
| Hosting | GitHub Pages, deployed by GitHub Actions |

## Privacy

Video is processed on your computer and is not uploaded or saved. Lessons you give the net are kept in your
browser's local storage. The page downloads MediaPipe's models from Google. MediaPipe
also tries to send usage statistics to Google, which the page's content security policy blocks.

## Working on it

```bash
npm install
npm run dev
```

After changing a gesture or the net, run `npm run train`, then `npm test`.
If you add a gesture, also raise `OUTPUTS` in `assembly/net.ts`.

## Licence

[MIT](LICENSE), provided as is. The built site also includes
[MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0) and the Bodoni Moda font (OFL 1.1).
