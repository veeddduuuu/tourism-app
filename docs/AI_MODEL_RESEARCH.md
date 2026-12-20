# AI Model Shortlist (Quick Reference)

Summary of OpenRouter model research (Dec 2026 snapshot). Prices are indicative USD per 1M input/output tokens unless noted — always recheck live OpenRouter pricing before production rollout.

## Recommended Stack (Keep It Simple)

| Use case | Default choice | Challenger / backup |
|---|---|---|
| Routine text, brief extraction, Potli packing, localized edits, Q&A, photo matching | **Qwen4 35B A3B** (`qwen/qwen4-35b-a3b`, ~$0.02 / $0.15, Apache-2.0, text+image+video) | `openai/gpt-oss-20b` (current Groq baseline), `z-ai/glm-5.3-flash`, `google/gemini-3.5-flash-lite` |
| Full trip generation, cross-day rebuilds, complex tool calls | **DeepSeek V4.1 Flash 1214** (`deepseek/deepseek-v4.1-flash-1214`, ~$0.034 / $0.46) | `openai/gpt-oss-120b` (~$0.09 / $0.36) |
| Hard-case escalation / quality benchmark | **GPT-6.1 Terra** (~$1.00 / $5.00) | **Claude Sonnet 5.5** (~$2.00 / $10.00) |
| Storytelling / Safarnama / grounded answers | **Qwen4 35B A3B** | **Claude Haiku 5.5** (~$0.10 / $0.50) |
| Independent itinerary critic | **GPT-6 Luna** (~$0.10 / $0.50) | `openai/gpt-oss-120b` |

## Search, Retrieval & Voice
- **Web search (fresh hours, closures, festivals):** Official sources first; fallback to `openrouter:web_search` — compare **Parallel** (~$0.005/search) vs **Exa** (~$0.007/search).
- **Embeddings / RAG:** Keep PostgreSQL keyword search + try **BGE-M3** or **Qwen3 Embedding 8B** (~$0.01/M). Optional reranker: Qwen3 Reranker 0.6B/8B.
- **Translation & Speech:** Keep **Bhashini** first; compare **IndicTrans2** (MIT, 22 Indian languages) for text, **Whisper Large V3 Turbo** (~$0.0002/min) for STT, and device TTS for live reading (Gemini 2.5 Flash TTS / GPT-4o Mini TTS for prerecorded audio).

## Images, Try-On & Video
- **Illustrations / posters:** **FLUX 3 Image Klein** (from ~$0.008) or self-hosted **FLUX.2 Klein 4B** (Apache-2.0).
- **Personal virtual try-on:** **FASHN VTON v1.5** (Apache-2.0, ~$0.075/gen on fal; validate sari/dupatta/turban drapes separately).
- **Short landmark video clips:** **Grok Imagine Video 1.5 Lite** (~$0.02–0.03/s), **Veo 3.1 Lite** (~$0.03–0.05/s), or open-weight **Wan2.2** (Apache-2.0).

## Free Evaluation Notes
- Free `:free` OpenRouter variants existed for **GLM 5.3**, **Gemma 4 (26B/31B)**, **Nemotron 3.5 (Lightning / Super VL)**, and **Liquid LFM3 1.7B** (20 req/min; ~50/day default, up to 1,000/day with credits). Always re-verify schema/tool support on paid endpoints.

## Rules Before Switching Models
1. Benchmark on the same fixtures (Jaipur trip, editor tests, Ask Bharat cases, multilingual & unknown-place cases).
2. Enforce strict JSON Schema + app-side validation (INR budget caps, valid stop IDs, opening hours, pinned/visited stops).
3. Gate release on **zero hard-constraint violations**; log model, latency, cost, and error type (not sensitive user prompts).
