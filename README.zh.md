[English](README.md) · [한국어](README.ko.md) · [中文](README.zh.md)

# Maestro

这是一个 model-compose 工作流和浏览器编辑器，用 VirtuosoNet 把 MusicXML 乐谱中的钢琴声部演奏成富有表现力的钢琴 MIDI，并用三角钢琴的音色播放出来。

![Maestro 演示](docs/demo.gif)

## 依赖

| 依赖 | 版本 |
| :---: | :---: |
| Python | 3.12 |
| [uv](https://github.com/astral-sh/uv) | ✗ |
| [model-compose](https://github.com/hanyeol/model-compose) | `5db7e668` 提交 |
| Node.js、`npm` | 20.19 及以上的 20.x 或 22.12 及以上 |
| NVIDIA GPU、CUDA | 12.4 |

Node.js 必须在 `PATH` 中。没有 GPU 时可以用 `VIRTUOSO_NET_DEVICE=cpu` 让 VirtuosoNet 在 CPU 上运行，但速度较慢。

## 快速开始

克隆此仓库：

```bash
git clone https://github.com/MindrLabs/maestro.git
cd maestro
```

安装依赖包：

```bash
uv sync
```

运行：

```bash
uv run model-compose up
```

API 地址为 <http://localhost:8080/api>，热重载的编辑器开发服务器地址为 <http://localhost:5173>。第一次运行会安装 npm 依赖包和 VirtuosoNet 运行时（`.venv/virtuoso-net`）并下载检查点，所以比较慢。第一次把 MIDI 转成钢琴声音时会把钢琴音色库下载到 `vendor/accurate-salamander/`。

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

| 输入字段 | 说明 | 工作流 | 可选 |
| --- | --- | :---: | :---: |
| `score` | `.musicxml`、`.mxl`、`.xml` 乐谱文件。只演奏其中的钢琴声部，没有时演奏键盘声部或旋律声部。 | `perform` | ✗ |
| `composer` | `Bach`、`Balakirev`、`Beethoven`、`Brahms`、`Chopin`、`Debussy`、`Glinka`、`Haydn`、`Liszt`、`Mozart`、`Prokofiev`、`Rachmaninoff`、`Ravel`、`Schubert`、`Schumann`、`Scriabin` 之一，默认值 `Chopin`。 | `perform` | ✓ |
| `bool_pedal` | 开启后踏板只记录踩下或松开。默认值 `false`。 | `perform` | ✓ |
| `midi` | 要转成钢琴声音的 MIDI 文件。 | `listen` | ✗ |

| 响应 | 说明 |
| --- | --- |
| `perform` | 演奏出的 MIDI 经 base64 编码后的字符串 |
| `listen` | 加了混响的 48 kHz WAV 音频 |

## 环境配置

| 变量 | 说明 | 默认值 |
| :---: | --- | :---: |
| `PYTHON` | 只保留乐谱钢琴声部并把 MIDI 转成钢琴声音的 Python。在 Windows 上即使通过 `uv run` 运行，`python` 也会指向虚拟环境的基础解释器，所以要在 `.env` 里写上 `PYTHON=./.venv/Scripts/python.exe`。 | `python` |
| `VIRTUOSO_NET_DEVICE` | 运行 VirtuosoNet 的设备。 | `cuda` |
| `VIRTUOSO_NET_MAX_CONCURRENT_COUNT` | 同时演奏的乐谱数。各次演奏共用只加载一次的模型，按这个数同时推理。为 `0` 时不设上限。 | `1` |
| `PIANO_SOUNDBANK` | 钢琴音色库目录。为空时会在第一次把 MIDI 转成钢琴声音时下载。 | `vendor/accurate-salamander` |
| `NPM` | 安装并启动编辑器开发服务器的 `npm`。在 Windows 上要在 `.env` 里写上 `NPM=npm.cmd`。 | `npm` |
| `PORT` | HTTP API 使用的端口。 | `8080` |
| `WEB_PORT` | 热重载的编辑器开发服务器使用的端口。 | `5173` |

## 流程

```text
keep-piano-parts（钢琴声部，没有时取键盘声部，再没有时取一条旋律声部）
  ↓
perform（按作曲家风格用 VirtuosoNet 演奏）
  ↓
MIDI
  ↓
piano-renderer（用 sfizz 和 Accurate-Salamander 演奏后加混响）
  ↓
48 kHz WAV
```

## 注意事项

- 首次 listen 会从本仓库的 GitHub Release 下载音色库，失败时改从 archive.org 下载，无论哪种都会校验下载文件的 SHA-1。
- 同时发来的请求超过 `VIRTUOSO_NET_MAX_CONCURRENT_COUNT` 时，多出的部分由 model-compose 依次处理。
- 音色库是解压后的采样，占用空间很大，不需要时请自行删除 `vendor/accurate-salamander/`。

## 许可协议

| 作品 | 作者 | 许可协议 |
| :---: | :---: | :---: |
| Maestro | Mindr Labs | [MIT](LICENSE) |
| [Accurate-Salamander](https://www.ir.isas.jaxa.jp/~cyamauch/AccurateSalamander/) | Chisato Yamauchi | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

音色库是对 Salamander Grand Piano 重新母带处理的 Accurate-Salamander。也请遵守所用乐谱的许可协议。
