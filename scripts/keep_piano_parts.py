import io
import sys
import zipfile
from xml.etree import ElementTree

PIANO_SOUNDS = ("keyboard.piano", "keyboard.fortepiano")
ELECTRIC_PIANO_SOUND = "keyboard.piano.electric"
KEYBOARD_SOUND = "keyboard"
PIANO_PROGRAMS = range(1, 5)
KEYBOARD_PROGRAMS = {*range(5, 10), *range(17, 23), 24}
OCTAVE = 12
STEP_SEMITONES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
ZIP_SIGNATURE = b"PK\x03\x04"
CONTAINER_PATH = "META-INF/container.xml"


def read_score(data: bytes) -> bytes:
    if not data.startswith(ZIP_SIGNATURE):
        return data

    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        container = ElementTree.fromstring(archive.read(CONTAINER_PATH))
        rootfile = container.find(".//{*}rootfile")
        full_path = None if rootfile is None else rootfile.get("full-path")

        if not full_path:
            raise SystemExit(f"{CONTAINER_PATH} names no rootfile")

        return archive.read(full_path)


def in_family(sound: str, family: str) -> bool:
    return sound == family or sound.startswith(f"{family}.")


def read_sounds(score_part: ElementTree.Element) -> list[str]:
    return [
        (sound.text or "").strip()
        for sound in score_part.iter("instrument-sound")
    ]


def read_programs(score_part: ElementTree.Element) -> list[int]:
    texts = [
        (program.text or "").strip()
        for program in score_part.iter("midi-program")
    ]
    return [int(text) for text in texts if text.isdigit()]


def has_piano_sound(score_part: ElementTree.Element) -> bool:
    return any(
        sound != ELECTRIC_PIANO_SOUND
        and any(in_family(sound, family) for family in PIANO_SOUNDS)
        for sound in read_sounds(score_part)
    )


def has_piano_program(score_part: ElementTree.Element) -> bool:
    return any(
        program in PIANO_PROGRAMS for program in read_programs(score_part)
    )


def has_keyboard_sound(score_part: ElementTree.Element) -> bool:
    return any(
        in_family(sound, KEYBOARD_SOUND) for sound in read_sounds(score_part)
    )


def has_keyboard_program(score_part: ElementTree.Element) -> bool:
    return any(
        program in KEYBOARD_PROGRAMS for program in read_programs(score_part)
    )


PART_RULES = (
    has_piano_sound,
    has_piano_program,
    has_keyboard_sound,
    has_keyboard_program,
)


def read_number(element: ElementTree.Element, tag: str) -> int:
    text = (element.findtext(tag) or "0").strip()
    return round(float(text))


def read_pitches(part: ElementTree.Element | None) -> list[int]:
    if part is None:
        return []

    pitches, transpose = [], 0

    for element in part.iter():
        if element.tag == "transpose":
            transpose = read_number(element, "chromatic") + OCTAVE * (
                read_number(element, "octave-change")
            )
        elif element.tag == "pitch":
            step = STEP_SEMITONES[(element.findtext("step") or "C").strip()]
            octave = read_number(element, "octave")
            alter = read_number(element, "alter")
            pitches.append(OCTAVE * (octave + 1) + step + alter + transpose)

    return pitches


def is_playable(part: ElementTree.Element | None, pitches: list[int]) -> bool:
    return (
        part is not None
        and bool(pitches)
        and next(part.iter("unpitched"), None) is None
    )


def select_melody(
    candidates: list[ElementTree.Element],
    pitches: dict[ElementTree.Element, list[int]],
) -> ElementTree.Element:
    most = max(len(pitches[score_part]) for score_part in candidates)
    busy = [
        score_part
        for score_part in candidates
        if 2 * len(pitches[score_part]) >= most
    ]
    return max(
        busy,
        key=lambda score_part: (
            sum(pitches[score_part]) / len(pitches[score_part])
        ),
    )


def select_parts(
    score_parts: list[ElementTree.Element],
    parts: dict[str | None, ElementTree.Element],
) -> list[ElementTree.Element]:
    pitches = {
        score_part: read_pitches(parts.get(score_part.get("id")))
        for score_part in score_parts
    }
    candidates = [
        score_part
        for score_part in score_parts
        if is_playable(parts.get(score_part.get("id")), pitches[score_part])
    ]

    if not candidates:
        raise SystemExit("the score has no part with pitched notes")

    for rule in PART_RULES:
        selected = [
            score_part for score_part in candidates if rule(score_part)
        ]

        if selected:
            return selected

    return [select_melody(candidates, pitches)]


def keep_piano_parts(root: ElementTree.Element) -> None:
    if root.tag != "score-partwise":
        raise SystemExit(
            f"only score-partwise MusicXML is supported, got <{root.tag}>"
        )

    part_list = root.find("part-list")

    if part_list is None:
        raise SystemExit("the score has no <part-list>")

    score_parts = part_list.findall("score-part")

    if not score_parts:
        raise SystemExit("the score has no <score-part>")

    parts = {part.get("id"): part for part in root.findall("part")}
    selected = select_parts(score_parts, parts)
    removed_ids = set()

    for score_part in score_parts:
        if score_part not in selected:
            removed_ids.add(score_part.get("id"))
            part_list.remove(score_part)

    for part in root.findall("part"):
        if part.get("id") in removed_ids:
            root.remove(part)


def main() -> None:
    root = ElementTree.fromstring(read_score(sys.stdin.buffer.read()))
    keep_piano_parts(root)
    sys.stdout.buffer.write(
        ElementTree.tostring(root, encoding="utf-8", xml_declaration=True)
    )


if __name__ == "__main__":
    main()
