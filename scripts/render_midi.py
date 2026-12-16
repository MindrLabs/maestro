import argparse
import base64
import hashlib
import http.client
import io
import shutil
import sys
import tempfile
import urllib.request
import wave
import zipfile
from pathlib import Path
from typing import BinaryIO

import mido
import numpy as np
from pysfizz import _sfizz

SOUNDBANK_URLS = (
    "https://github.com/MindrLabs/maestro/releases/download/"
    "soundbank-accurate-salamander-v6.2e/"
    "AccurateSalamanderGrandPianoV6.2e_48khz24bit_flac.zip",
    "https://archive.org/download/"
    "httpswww.ir.isas.jaxa.jpcyamauchaccuratesalamander/old/"
    "AccurateSalamanderGrandPianoV6.2e_48khz24bit_flac.zip",
)
SOUNDBANK_SHA1 = "c071457844d47a780367f16cc6f7e0197bf3a062"
DOWNLOAD_CHUNK_SIZE = 2**20
DOWNLOAD_TIMEOUT = 60.0
SOUNDBANK_PARTS = ("48khz24bit/", "sfz_live/", "README.txt")
SFZ_NAME = "sfz_live/Accurate-SalamanderGrandPiano_flat.Recommended.sfz"

SAMPLE_RATE = 48000
BLOCK_SIZE = 2048
SAMPLE_QUALITY = 2
VOICES = 256
TAIL_SECONDS = 4.0
SOUND_CONTROLS = {
    20: 64,
    21: 64,
    22: 64,
    23: 127,
}

REVERB_SECONDS = 2.4
REVERB_DECAY = 2.9
REVERB_LEVEL = 0.3
REVERB_SEED = 7
REVERB_BLOCK_SIZE = 2**16
PEAK_LEVEL = 10 ** (-1 / 20)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--soundbank", default="vendor/accurate-salamander")
    return parser.parse_args()


def copy_with_sha1(url: str, target: BinaryIO) -> str:
    digest = hashlib.sha1()

    with urllib.request.urlopen(url, timeout=DOWNLOAD_TIMEOUT) as response:
        while chunk := response.read(DOWNLOAD_CHUNK_SIZE):
            digest.update(chunk)
            target.write(chunk)

    return digest.hexdigest()


def fetch_archive(target: BinaryIO) -> None:
    failures = []

    for url in SOUNDBANK_URLS:
        target.seek(0)
        target.truncate()

        try:
            sha1 = copy_with_sha1(url, target)
        except (OSError, http.client.HTTPException) as error:
            failures.append(f"{url}: {error}")
            continue

        if sha1 == SOUNDBANK_SHA1:
            return

        failures.append(f"{url}: sha1 {sha1} is not {SOUNDBANK_SHA1}")

    raise SystemExit(
        "could not download the piano soundbank:\n" + "\n".join(failures)
    )


def fetch_soundbank(folder: Path) -> None:
    if folder.exists() and any(folder.iterdir()):
        raise SystemExit(
            f"{folder} has no {SFZ_NAME}, "
            "so empty it or pass another --soundbank"
        )

    print(f"downloading the piano soundbank to {folder}", file=sys.stderr)
    folder.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(dir=folder.parent))

    try:
        with tempfile.TemporaryFile() as download:
            fetch_archive(download)

            with zipfile.ZipFile(download) as archive:
                for name in archive.namelist():
                    if name.startswith(SOUNDBANK_PARTS):
                        archive.extract(name, staging)

        if folder.exists():
            folder.rmdir()

        staging.rename(folder)
    except BaseException:
        shutil.rmtree(staging, ignore_errors=True)
        raise


def load_synth(folder: Path) -> _sfizz.Synth:
    sfz = folder / SFZ_NAME

    if not sfz.is_file():
        fetch_soundbank(folder)

    synth = _sfizz.Synth(SAMPLE_RATE, BLOCK_SIZE)
    synth.enable_freewheeling()
    synth.set_sample_quality(SAMPLE_QUALITY)
    synth.set_num_voices(VOICES)

    if not synth.load_sfz_file(str(sfz)):
        raise SystemExit(f"sfizz could not load {sfz}")

    for control, value in SOUND_CONTROLS.items():
        synth.cc(0, control, value)

    return synth


def read_events(midi: bytes) -> list[tuple[int, mido.Message]]:
    events, seconds = [], 0.0

    for message in mido.MidiFile(file=io.BytesIO(midi)):
        seconds += message.time

        if message.type in ("note_on", "note_off", "control_change"):
            events.append((round(seconds * SAMPLE_RATE), message))

    if not any(message.type == "note_on" for _, message in events):
        raise SystemExit("the MIDI file has no notes")

    return events


def send(synth: _sfizz.Synth, delay: int, message: mido.Message) -> None:
    if message.type == "control_change":
        synth.cc(delay, message.control, message.value)
    elif message.type == "note_on" and message.velocity > 0:
        synth.note_on(delay, message.note, message.velocity)
    else:
        synth.note_off(delay, message.note, 0)


def synthesize(
    synth: _sfizz.Synth, events: list[tuple[int, mido.Message]]
) -> np.ndarray:
    end = events[-1][0] + int(TAIL_SECONDS * SAMPLE_RATE)
    blocks, index = [], 0

    for start in range(0, end, BLOCK_SIZE):
        while index < len(events) and events[index][0] < start + BLOCK_SIZE:
            at, message = events[index]
            send(synth, at - start, message)
            index += 1

        blocks.append(np.asarray(synth.render_block()))

    return np.concatenate(blocks, axis=1)


def impulse_response() -> np.ndarray:
    length = int(REVERB_SECONDS * SAMPLE_RATE)
    seconds = np.arange(length) / SAMPLE_RATE
    noise = np.random.default_rng(REVERB_SEED).standard_normal((2, length))
    response = noise * np.exp(-REVERB_DECAY * seconds)
    return response / np.sqrt(np.sum(response**2, axis=1, keepdims=True))


def add_reverb(dry: np.ndarray) -> np.ndarray:
    response = impulse_response()
    length = dry.shape[1] + response.shape[1] - 1
    size = 1 << (REVERB_BLOCK_SIZE + response.shape[1] - 2).bit_length()
    spectrum = np.fft.rfft(response, size)
    mixed = np.pad(dry, ((0, 0), (0, length - dry.shape[1])))

    for start in range(0, dry.shape[1], REVERB_BLOCK_SIZE):
        block = dry[:, start : start + REVERB_BLOCK_SIZE]
        wet = np.fft.irfft(np.fft.rfft(block, size) * spectrum, size)
        end = min(length, start + size)
        mixed[:, start:end] += REVERB_LEVEL * wet[:, : end - start]

    return mixed


def normalize(audio: np.ndarray) -> np.ndarray:
    peak = np.max(np.abs(audio))
    return audio if peak == 0 else audio * (PEAK_LEVEL / peak)


def encode_wav(audio: np.ndarray) -> bytes:
    pcm = (np.clip(audio.T, -1, 1) * 32767).astype("<i2")
    buffer = io.BytesIO()

    with wave.open(buffer, "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(SAMPLE_RATE)
        output.writeframes(pcm.tobytes())

    return buffer.getvalue()


def main() -> None:
    args = parse_args()
    synth = load_synth(Path(args.soundbank))
    dry = synthesize(synth, read_events(sys.stdin.buffer.read()))
    audio = encode_wav(normalize(add_reverb(dry)))
    sys.stdout.write(base64.b64encode(audio).decode("ascii"))


if __name__ == "__main__":
    main()
