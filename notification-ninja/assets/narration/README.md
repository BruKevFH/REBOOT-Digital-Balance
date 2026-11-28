# Notification Ninja character narration

These eight MP3 files contain original, short German and English game dialogue. They are pre-rendered synthesized character lines, not a human actor recording, a clone requested to impersonate somebody, or browser-selected speech. No external speech service runs when the game plays.

## Sources and processing

Generated locally with [Piper v0.0.2](https://github.com/rhasspy/piper/releases/tag/v0.0.2), using its official release assets:

- German: `voice-de-thorsten-low.tar.gz`; bundled model card identifies the [Thorsten Voice dataset](https://github.com/thorstenMueller/Thorsten-Voice) as **CC0**.
- English: `voice-en-us-kathleen-low.tar.gz`; bundled model card identifies [dataset-voice-kathleen](https://github.com/rhasspy/dataset-voice-kathleen) as **CC0**.
- Both published model cards state that their models were fine-tuned from the U.S. English Ryan low model. This is recorded for provenance; model weights, training data, Piper executable and its dependencies are not included in this game's download.

Only newly rendered dialogue audio is bundled. The delivery uses short phrases, deliberate pauses, a slightly quicker speaking pace, gentle equalisation and loudness normalization. The fixed clips avoid differences between installed operating-system speech voices. They remain synthesized speech; they should not be described as a human actor performance.

The generator is `scripts/generate_ninja_narration.py`. Download tools/models separately into a temporary directory, then provide their paths to that script. Generation is an authoring step, not part of the normal game build. The ordinary build uses the committed MP3 files and needs no TTS models, Python speech dependencies, API key or network speech request.

Playback uses the game's effects-volume and mute controls. It starts only after the voice button is selected, stops when paused, hidden or blocked by the session timer, and cancels older clips on scene/language changes. If audio is unavailable, the short bilingual captions remain and the story continues.
