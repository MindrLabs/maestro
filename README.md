[English](README.md) · [한국어](README.ko.md) · [中文](README.zh.md)

# Maestro

A model-compose workflow and browser editor that play the piano parts of a MusicXML score as an expressive piano MIDI with VirtuosoNet and let you hear it in a grand piano sound.

![Maestro demo](docs/demo.gif)

## Dependencies

| Dependency | Version |
| :---: | :---: |
| Python | 3.12 |
| [uv](https://github.com/astral-sh/uv) | ✗ |
| [model-compose](https://github.com/hanyeol/model-compose) | commit `5db7e668` |
| Node.js, `npm` | 20.19+ (20.x) or 22.12+ |
| NVIDIA GPU, CUDA | 12.4 |

Node.js must be in your `PATH`. Without a GPU, set `VIRTUOSO_NET_DEVICE=cpu` to run VirtuosoNet on the CPU, which is slow.

## Quick Start

Clone this repository:

```bash
git clone https://github.com/MindrLabs/maestro.git
cd maestro
```

Install the packages:

```bash
uv sync
```

Run it:

```bash
uv run model-compose up
```

The API is at <http://localhost:8080/api> and the hot-reloading editor dev server at <http://localhost:5173>. The first run is slow because it installs the npm packages and the VirtuosoNet runtime (`.venv/virtuoso-net`) and downloads the checkpoint. The first listen downloads the piano soundbank into `vendor/accurate-salamander/`.

## HTTP API

```bash
curl -X POST http://localhost:8080/api/workflows/runs \
  -F workflow_id=perform -F wait_for_completion=true -F output_only=true \
  -F 'input[score]=@/path/to/score.musicxml' -F 'input[composer]=Chopin'
```

```bash
curl -X POST http://localhost:8080/api/workflows/runs \
  -F workflow_id=listen -F output_only=true \
  -F 'input[midi]=@/path/to/performance.mid' -o performance.wav
```

| Input field | Description | Workflow | Optional |
| --- | --- | :---: | :---: |
| `score` | A `.musicxml`, `.mxl` or `.xml` score file. The workflow keeps its piano parts, or the keyboard parts or one melody part when there is none, and plays them. | `perform` | ✗ |
| `composer` | One of `Bach`, `Balakirev`, `Beethoven`, `Brahms`, `Chopin`, `Debussy`, `Glinka`, `Haydn`, `Liszt`, `Mozart`, `Prokofiev`, `Rachmaninoff`, `Ravel`, `Schubert`, `Schumann` and `Scriabin`, default `Chopin`. | `perform` | ✓ |
| `bool_pedal` | When on, the workflow records the pedal only as pressed or released. Default `false`. | `perform` | ✓ |
| `midi` | The MIDI file to turn into piano sound. | `listen` | ✗ |

| Response | Description |
| --- | --- |
| `perform` | The performed MIDI as a base64 string |
| `listen` | 48 kHz WAV audio with reverb |

## Environment Configuration

| Variable | Description | Default |
| :---: | --- | :---: |
| `PYTHON` | The Python that keeps the piano parts of scores and turns MIDI into piano sound. On Windows `python` resolves to the base install even when started with `uv run`, so put `PYTHON=./.venv/Scripts/python.exe` in `.env`. | `python` |
| `VIRTUOSO_NET_DEVICE` | The device VirtuosoNet runs on. | `cuda` |
| `VIRTUOSO_NET_MAX_CONCURRENT_COUNT` | How many scores VirtuosoNet performs at once. The performances share one loaded model and run that many inferences at once. `0` means no limit. | `1` |
| `PIANO_SOUNDBANK` | The piano soundbank folder. When it is empty, the first listen downloads it. | `vendor/accurate-salamander` |
| `NPM` | The `npm` that installs and starts the editor dev server. On Windows put `NPM=npm.cmd` in `.env`. | `npm` |
| `PORT` | The port the HTTP API is served on. | `8080` |
| `WEB_PORT` | The port of the hot-reloading editor dev server. | `5173` |

## Pipeline

```text
keep-piano-parts (piano parts, else keyboard parts, else one melody part)
  ↓
perform (VirtuosoNet in the composer's style)
  ↓
MIDI
  ↓
piano-renderer (sfizz with Accurate-Salamander, then reverb)
  ↓
48 kHz WAV
```

## Notes

- The first listen downloads the soundbank from this repository's GitHub release and falls back to archive.org, and it checks the SHA-1 of the download either way.
- When more requests than `VIRTUOSO_NET_MAX_CONCURRENT_COUNT` arrive together, model-compose runs the rest in turn.
- The soundbank is unpacked samples and takes a lot of space, so delete `vendor/accurate-salamander/` yourself when you no longer need it.

## License

| Work | Author | License |
| :---: | :---: | :---: |
| Maestro | Mindr Labs | [MIT](LICENSE) |
| [Accurate-Salamander](https://www.ir.isas.jaxa.jp/~cyamauch/AccurateSalamander/) | Chisato Yamauchi | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

The soundbank is Accurate-Salamander, a remaster of the Salamander Grand Piano. Follow the licenses of the scores you use as well.
