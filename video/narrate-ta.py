"""Speak the timed Tamil cues with locally provisioned Piper assets."""

import json
from pathlib import Path
import sys
import wave


def main():
    manifest = Path(sys.argv[1])
    voice_dir = Path(sys.argv[2])
    runtime_dir = voice_dir / "runtime"
    model_path = voice_dir / "ta_IN-rasa_female-medium.onnx"
    config_path = model_path.with_suffix(".onnx.json")
    if not runtime_dir.is_dir() or not model_path.is_file() or not config_path.is_file():
        raise SystemExit("Tamil voice assets are missing. See video/README.md for the local setup.")

    sys.path.insert(0, str(runtime_dir))
    from piper_tts import PiperVoice, SynthesisConfig

    voice = PiperVoice.load(model_path, config_path=config_path)
    synthesis = SynthesisConfig(sentence_silence=0.2)
    for cue in json.loads(manifest.read_text(encoding="utf-8")):
        with wave.open(cue["path"], "wb") as wav_file:
            voice.synthesize_wav(cue["text"], wav_file, syn_config=synthesis)


if __name__ == "__main__":
    main()
