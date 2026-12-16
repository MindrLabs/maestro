[English](README.md) · [한국어](README.ko.md) · [中文](README.zh.md)

# Maestro

MusicXML 악보의 피아노 파트를 VirtuosoNet으로 표현력 있는 피아노 MIDI로 연주하고 그랜드 피아노 소리로 들려주는 model-compose 워크플로와 브라우저 에디터입니다.

![Maestro 데모](docs/demo.gif)

## 의존성

| 의존성 | 버전 |
| :---: | :---: |
| Python | 3.12 |
| [uv](https://github.com/astral-sh/uv) | ✗ |
| [model-compose](https://github.com/hanyeol/model-compose) | `5db7e668` 커밋 |
| Node.js, `npm` | 20.19 이상 20.x 또는 22.12 이상 |
| NVIDIA GPU, CUDA | 12.4 |

Node.js는 `PATH`에 있어야 합니다. GPU가 없으면 `VIRTUOSO_NET_DEVICE=cpu`로 VirtuosoNet을 CPU에서 돌릴 수 있지만 느립니다.

## 빠른 시작

이 리포지터리 클론:

```bash
git clone https://github.com/MindrLabs/maestro.git
cd maestro
```

패키지 설치:

```bash
uv sync
```

실행:

```bash
uv run model-compose up
```

API 주소는 <http://localhost:8080/api>, 핫 리로드되는 에디터 개발 서버 주소는 <http://localhost:5173>입니다. 첫 실행은 npm 패키지와 VirtuosoNet 런타임(`.venv/virtuoso-net`)을 설치하고 체크포인트를 내려받아 느립니다. 처음 피아노 소리로 바꿀 때는 피아노 사운드뱅크를 `vendor/accurate-salamander/`에 내려받습니다.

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

| 입력 필드 | 설명 | 워크플로 | 선택 |
| --- | --- | :---: | :---: |
| `score` | `.musicxml`·`.mxl`·`.xml` 악보 파일입니다. 피아노 파트만 남겨 연주하고 없으면 건반 악기 파트나 멜로디 파트를 연주합니다. | `perform` | ✗ |
| `composer` | `Bach`·`Balakirev`·`Beethoven`·`Brahms`·`Chopin`·`Debussy`·`Glinka`·`Haydn`·`Liszt`·`Mozart`·`Prokofiev`·`Rachmaninoff`·`Ravel`·`Schubert`·`Schumann`·`Scriabin` 중 하나이고 기본값은 `Chopin`입니다. | `perform` | ✓ |
| `bool_pedal` | 켜면 페달을 밟았는지 뗐는지만 기록합니다. 기본값은 `false`입니다. | `perform` | ✓ |
| `midi` | 피아노 소리로 바꿀 MIDI 파일입니다. | `listen` | ✗ |

| 응답 | 설명 |
| --- | --- |
| `perform` | 연주한 MIDI를 base64로 인코딩한 문자열 |
| `listen` | 리버브를 입힌 48 kHz WAV 오디오 |

## 환경 구성

| 변수 | 설명 | 기본값 |
| :---: | --- | :---: |
| `PYTHON` | 악보의 피아노 파트만 남기고 MIDI를 피아노 소리로 바꿀 Python입니다. Windows에서는 `uv run`으로 실행해도 `python`이 기본 설치본으로 잡히므로 `.env`에 `PYTHON=./.venv/Scripts/python.exe`를 적습니다. | `python` |
| `VIRTUOSO_NET_DEVICE` | VirtuosoNet을 돌릴 장치입니다. | `cuda` |
| `VIRTUOSO_NET_MAX_CONCURRENT_COUNT` | 동시에 연주할 악보 수입니다. 연주들이 한 번만 올라간 모델을 나눠 쓰고 값만큼 동시에 추론합니다. `0`이면 제한이 없습니다. | `1` |
| `PIANO_SOUNDBANK` | 피아노 사운드뱅크 폴더입니다. 비어 있으면 처음 피아노 소리로 바꿀 때 내려받습니다. | `vendor/accurate-salamander` |
| `NPM` | 에디터 개발 서버를 설치하고 띄울 `npm`입니다. Windows에서는 `.env`에 `NPM=npm.cmd`를 적습니다. | `npm` |
| `PORT` | HTTP API 포트입니다. | `8080` |
| `WEB_PORT` | 핫 리로드되는 에디터 개발 서버 포트입니다. | `5173` |

## 파이프라인

```text
keep-piano-parts(피아노 파트, 없으면 건반 악기 파트, 그것도 없으면 멜로디 파트 하나)
  ↓
perform(작곡가 스타일로 VirtuosoNet 연주)
  ↓
MIDI
  ↓
piano-renderer(sfizz와 Accurate-Salamander로 연주한 뒤 리버브)
  ↓
48 kHz WAV
```

## 참고 사항

- 첫 listen은 사운드뱅크를 이 저장소의 GitHub 릴리스에서 받고 안 되면 archive.org에서 받으며 어느 쪽이든 받은 파일의 SHA-1을 확인합니다.
- `VIRTUOSO_NET_MAX_CONCURRENT_COUNT`보다 많이 동시에 보낸 요청은 model-compose가 차례로 처리합니다.
- 사운드뱅크는 압축을 푼 샘플이라 용량이 크므로 필요 없으면 `vendor/accurate-salamander/`를 직접 지우세요.

## 라이선스

| 저작물 | 저작자 | 라이선스 |
| :---: | :---: | :---: |
| Maestro | Mindr Labs | [MIT](LICENSE) |
| [Accurate-Salamander](https://www.ir.isas.jaxa.jp/~cyamauch/AccurateSalamander/) | Chisato Yamauchi | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano) | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

사운드뱅크는 Salamander Grand Piano를 리마스터한 Accurate-Salamander입니다. 사용하는 악보의 라이선스도 지켜 주세요.
