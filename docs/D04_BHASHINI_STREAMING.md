# BHASHINI streaming for Aaroh Android

## Current verification

On December 22, 2026, the current inference credential was tested with the official `socket.io-client` against the documented `wss://dhruva-api.bhashini.gov.in` host. Engine.IO opened over WebSocket and polling. The WebSocket attempt never completed Socket.IO connection or emitted `ready`. The polling transport returned HTTP 400 on its POST. An earlier upgrade attempt against the inference pipeline HTTP path returned HTTP 403. The REST inference credential works for recorded ASR, text translation, and OCR.

These observations do not identify whether the account, connection path, routing or deployment configuration caused the failure. The public [WebSocket ASR documentation](https://bhashini-developer-portal.bhashini.co.in/docs/api/websocket-asr-api) documents the handshake and `ready` event. The [Expo SDK 54 recording presets](https://github.com/expo/expo/blob/sdk-54/packages/expo-av/src/Audio/RecordingConstants.ts) documents the clip recorder used by the current app.

## Information to request from BHASHINI

- Confirm whether our Udyat application and existing Dhruva inference credential are entitled to **streaming ASR**. If streaming uses a separate entitlement or credential, provide the activation steps.
- Provide the exact production host, Socket.IO path and namespace, Engine.IO version, authentication header or namespace-auth fields, and any IP or origin allowlist requirements.
- Provide one minimal server-side sample that reaches `ready` with the enabled account, followed by the `start`, PCM chunk, partial transcript, final transcript, and teardown formats. Include a known-good short audio sample or a sample transcript.
- Provide streaming ASR service IDs and availability for English and each of the 22 Scheduled Languages. Confirm supported speech-to-speech routes or whether each finalized transcript should go through separate NMT and TTS inference calls. Include TTS script restrictions.
- Confirm concurrent stream limits, session duration and inactivity limits, rate limits, pricing, and how audio is retained. If production and test endpoints differ, provide both.

The [BHASHINI developer guide](https://bhashini-developer-portal.bhashini.co.in/docs/api/overall-understanding) lists Digital India BHASHINI Division support. Share the application or account identifier and sanitized handshake outcomes. Keep credentials in the secret store.

## Android integration after the gateway is verified

A server-side smoke test should first reach `ready`, send a known 16 kHz mono signed 16-bit PCM sample, and receive at least one transcript. Verify each intended streaming model separately. Capture bounded PCM frames using an Android recording module compatible with the project's Expo SDK 54 development build. The existing Android recorder produces a completed M4A clip.

Relay audio through an authenticated Aaroh backend session and keep the provider key server-side. Show partial source captions as they arrive, translate finalized segments, and optionally play the translated turn. Close the mic and socket on stop, screen exit, or connection loss. Keep the recorded-turn flow available for unsupported languages and streaming outages. Verify latency, interruption and permission handling, and audio playback on a physical Android device before release.
