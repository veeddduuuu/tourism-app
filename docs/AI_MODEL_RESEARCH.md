# Aaroh AI feature inventory and OpenRouter model shortlist

**Research date** · 18 December 2026 IST

**Decision** · Pilot **Qwen4 35B A3B** for routine and visual work, **DeepSeek V4.1 Flash 1214** for trip generation and substantial edits, and **GPT-6.1 Terra** or **Claude Sonnet 5.5** as a quality challenger for hard trips. Keep today's Groq path as the comparison baseline. These are candidates ranked for evaluation. Public catalog and endpoint metadata were checked. Paid inference, app-specific model accuracy, provider latency from Render and live feature availability remain unverified.

## 1. AI features in the app and roadmap

Status below comes from the master checklist, architecture, latest backend and frontend progress, UI implementation inventory, master product spec and all 16 AI specs. Progress records supersede stale gap descriptions. The harness and local planning documents are workstation references. “Present” describes repository code or a documented local pass. Provider credentials and deployment can affect availability. [Master checklist](../../tourism-harness/TASKS.md) · [Architecture audit](../../tourism-harness/ARCHITECTURE.md) · [AI specs](ai-feature-specs/README.md) · [Planner priorities](ai-feature-specs/16-planner-priorities.md) · [Backend progress](../apps/backend/BACKEND_PROGRESS.md) · [Frontend progress](../apps/frontend/FRONTEND_PROGRESS.md) · [UI checklist](AAROH_UI_IMPLEMENTATION.md) · [Master product spec](INDIA_TOURISM_CODEX_MASTER_SPEC.md)

| Feature | What exists or is planned | Proposed route |
|---|---|---|
| Plan with Aarohi and grounded itinerary generation · 01, 16A | Natural-language trip brief and a multi-step Groq-backed planner. Draft extracts route, dates, party and INR budget. Planner uses catalog and trip evidence. | Qwen4 for the brief and low-risk extraction. DeepSeek 1214 for full generation. Terra or Sonnet on hard cases. |
| Conversational trip editor and contradiction critic · 04, 10 | Edit proposals, apply/reject/undo, locked stops, route ordering and budget checks exist. Deeper contradiction detection is specified. | Qwen4 for localized edits. DeepSeek 1214 for cross-day edits and rebuilds. GPT-6 Luna or gpt-oss-120b as an independent reviewer of ambiguous conflicts. Code enforces patch rules and owns persistence. |
| Weather reroute and live day adaptation · 03, 16B | Open-Meteo and rain alternatives are present. Late arrival and lighter-day adjustments are specified. | Use forecast and route/schedule code first. Qwen4 explains eligible options. DeepSeek handles a whole-day replan. Preserve visited and pinned stops. |
| Saved places, Surprise me and accessibility · 16C, F09 | Wishlist and Suvidha exist. Starting a trip from saved stops, affordable short-break ranking and deeper mobility-aware planning are specified. | Rank catalog candidates with distance, cost and mobility constraints. Qwen4 explains the shortlist. Planner handles rest windows and pace. |
| Ask Bharat, multilingual cultural Q&A, on-site companion · F02, 09, 11 | Reviewed English Teej/Kalbelia pilot with citations and uncertainty. Broad multilingual retrieval, a place-aware explainer and richer coverage are planned. | Keep reviewed passages first. Hybrid search with BGE-M3 and Qwen4. Compare Haiku and Gemini Flash Lite for Indian-language grounding. Abstain when evidence is missing or conflicting. |
| Sthanik Gyaan and trusted recommendations · F03, B03, 05, 12 | Catalog-backed local chat supports language and source metadata in the backend. Reviewed local tips, trust scoring and tourist-trap signals remain further work. | Qwen4 over place facts and reviewed tips. Rank using transparent evidence and review, with an optional reranker for text relevance. |
| Catalog stories, A Journey Through Time and narration · F11, 02 | Source-fed stories and device narration exist. History has a curated timeline. | Qwen4 or Haiku for scripts with source IDs. Keep device speech for interactive reading. Render and cache approved audio for place films. |
| Potli AI · F04, B04, 07 | Signed-in saved-trip packing checklist with manual edits. Pre-save and refresh refinements remain possible. | Qwen4 or gpt-oss-20b with short structured output. Preserve manual edits and recompute weather-dependent advice after a trip change. |
| Festivals, dates and web research · F08, B05, 13 | Catalog festivals and a month-level trip overlay exist. Exact dates, event/closure freshness and broad cited web search remain gaps. Reminder delivery is unconfigured. | Match date and region in code. Use official calendars first. Search only for unresolved current facts and retain date, source and confidence. |
| Tirtha Yatra · B09, 06 | Golden Temple/Amritsar planning pilot. Additional circuits, current closures, ritual data and crowd evidence are pending. | DeepSeek with reviewed rules and schedules. Source-specific date and route checks. Offer accessibility alternatives when verified. |
| Translation, voice and multilingual reading · F07, B02 | Bhashini-dependent translation and speech path, saved phrases and device TTS. Live Bhashini verification remains pending. | Keep Bhashini as the first candidate for supported pairs. Compare self-hosted IndicTrans2 for text and Whisper Large V3 Turbo for speech input. Qwen4 handles code-switched cultural answers. |
| Safarnama · Q06, 08 | Local journal, photos and export preview. Model-written trip stories are planned. | Qwen4 or Haiku using only user-selected notes and verified stops. User reviews before sharing. Optional image captions with Qwen4. |
| Offline city knowledge · 15 | Web catalog snapshot preview. Offline semantic lookup and native storage are future work. | Download reviewed content and compact index. Start with local lexical search. Consider on-device embeddings or a small model after memory and latency tests on supported phones. |
| Photo-to-place context and monument recognition · B10, 14 | Opt-in backend route accepts photos and proposes matches. Camera UI, provider setup and labeled accuracy checks are pending. | Retrieve likely catalog places first, then Qwen4 vision. Compare Gemini Flash Lite and Gemma 4. Require user confirmation, allow unknown and show reviewed context after selection. |
| Traditional attire illustration, personal try-on and AR · F10, B11 | Static garment art and fictional outfit generation URL. Personal fit preview, licensed garment assets and live AR are pending. | FLUX Klein for synthetic illustrations. FASHN VTON for consented person-plus-garment preview. Device AR/pose and 3D garments are a separate implementation. |
| Cinematic landmark videos and posters | Approved-video API and a photo slideshow are present. Generated films are roadmap work. Master spec targets 50+ five-minute films. | Pre-generate short shots with Grok Imagine Video Lite, Veo Lite or open Wan2.2. Combine with licensed footage, checked scripts, narration, captions and human review. |
| Suraksha Shield and nearby travel intelligence · B06 | Reviewed-report intake and nearby read pilot. Push, verified fares and broader coverage are pending. Nearby stays and food use external place data. | Optional Qwen4 or gpt-oss-safeguard for report triage. Official feeds, time-stamped reviewed reports and human review determine what gets shown. Open hours, fares, offers and safe-route claims require supporting data. |
| Karigar Connect and Dharohar Sevak · B07, B08 | Reviewed workshops and conservation feeds have partial backend support. Marketplace, partner operations and adoption are pending. | Optional Qwen4 for sourced craft prep and project summaries. Verified records handle schedules, partners, bookings and funding. |
| Historical reconstructions, Passport and localization | Kaal Darshan removal/cleanup is on the checklist. Passport badges and check-ins are rule-based. App UI localization calls for reviewed strings. | Preserve curated history. Commission or generate explicitly labeled reconstructions only if independently approved for a history feature. Use standard app logic for check-ins and reviewed translations for UI strings. |

## 2. Open-weight and budget text / vision models

Prices are **USD per million input / output tokens**, from the public OpenRouter catalog snapshot. Some rates are promotional or vary by serving endpoint, routing tier, cache, modality and context. “Open weights” is the catalog classification for the listed checkpoints unless a license is explicitly named. Test the endpoint's tools, JSON Schema, images and reasoning modes together. Text output is assumed throughout this table. [OpenRouter model catalog](https://openrouter.ai/api/v1/models) · [Provider selection](https://openrouter.ai/docs/guides/routing/provider-selection) · [Structured outputs](https://openrouter.ai/blog/structured-output-llm/)

| Model / OpenRouter ID | Input → output price | Fit for Aaroh |
|---|---:|---|
| [Qwen4 35B A3B](https://openrouter.ai/qwen/qwen4-35b-a3b) · Apache-2.0 | $0.020 / $0.150 | **Default pilot.** Brief, localized edits, Potli, Q&A and photo matching. Takes text/image/video. [Weights and license](https://huggingface.co/Qwen/Qwen4-35B-A3B) |
| [DeepSeek V4.1 Flash 1214](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) · open | $0.034 / $0.460 | **Planner pilot.** Pinned Dec 14 checkpoint for full itineraries, rebuilds and complex tool calls. Text/image input listed. |
| [DeepSeek V4.1 Flash](https://openrouter.ai/deepseek/deepseek-v4.1-flash) · open | $0.050 / $0.480 | Compare another Flash deployment for availability and latency. |
| [DeepSeek V4 Pro](https://openrouter.ai/deepseek/deepseek-v4-pro) · open | $0.8435 / $1.538 | Open-weight escalation for complex text-only planning. |
| [OpenAI gpt-oss-20b](https://openrouter.ai/openai/gpt-oss-20b) · Apache-2.0 | $0.030 / $0.130 | Current Groq model family. Baseline for brief, Potli and short text. Text-only. [Weights](https://huggingface.co/openai/gpt-oss-20b) |
| [OpenAI gpt-oss-120b](https://openrouter.ai/openai/gpt-oss-120b) · Apache-2.0 | $0.090 / $0.360 | Strong value challenger for structured planning and text critic. Some eligible endpoints quote $0.030 / $0.150. [Weights](https://huggingface.co/openai/gpt-oss-120b) |
| [Qwen3.5 9B](https://openrouter.ai/qwen/qwen3.5-9b) · open | $0.085 / $0.125 | Smaller self-host candidate for extraction and classification. |
| [Qwen3.8 27B](https://openrouter.ai/qwen/qwen3.8-27b) · open | $0.040 / $1.350 | Vision, local-language answers and a second multimodal comparator. Watch output cost. |
| [GLM 5.3 Flash](https://openrouter.ai/z-ai/glm-5.3-flash) · open | $0.042 / $0.184 | Cheap multimodal fallback for vision and routine structured tasks. |
| [GLM 5.3](https://openrouter.ai/z-ai/glm-5.3) · open | $0.0697 / $1.400 | Alternate text reasoner. Always-on reasoning can increase billed output. |
| [GLM 5.4](https://openrouter.ai/z-ai/glm-5.4) · open | $1.400 / $4.400 | Higher-cost open multimodal escalation candidate. |
| [MiniMax M3.1 Flash](https://openrouter.ai/minimax/minimax-m3.1-flash) · open | $0.075 / $0.300 | Budget image/video understanding and workflow alternative. |
| [Tencent Hy4 Flash](https://openrouter.ai/tencent/hy4-flash) · open | $0.070 / $0.281 | Cheap multimodal alternative for image understanding and Q&A. |
| [Reflection Beam 1.0 501B A23B](https://openrouter.ai/reflection/beam-1.0-501b-a23b) · open | $0.125 / $0.400 | Additional value challenger for harder multi-step plans. Verify eligible interactive endpoint pricing. |
| [Thinking Machines Inkling 2 Mini](https://openrouter.ai/thinkingmachines/inkling-2-mini) · open | $0.060 / $0.240 | Fast alternative for extraction and short structured tasks. |
| [Kimi K3.1 Pro](https://openrouter.ai/moonshotai/kimi-k3.1-pro) · open | $0.207 / $8.100 | Specialist challenger for complex multimodal and tool-heavy cases. Expensive output. |
| [Gemma 4 26B A4B](https://openrouter.ai/google/gemma-4-26b-a4b-it) · open | $0.0765 / $0.2295 | Google's open-weight image/video understanding challenger. |
| [Gemma 4 31B](https://openrouter.ai/google/gemma-4-31b-it) · open | $0.200 / $0.400 | Second Google open-weight candidate for multilingual vision. |
| [Mistral Small 3.2 24B](https://openrouter.ai/mistralai/mistral-small-3.2-24b-instruct) · open | $0.075 / $0.200 | Compact text/image choice for extraction and localized QA. |
| [Mistral Small 4](https://openrouter.ai/mistralai/mistral-small-2603) · open | $0.150 / $0.600 | Another structured image/text challenger. |
| [Nemotron 3.5 Lightning](https://openrouter.ai/nvidia/nemotron-3.5-lightning) · open | $0.030 / $0.150 | Fast text classification, retrieval query rewrites and extraction. |
| [Nemotron 3.5 Super VL](https://openrouter.ai/nvidia/nemotron-3.5-super-vl) · open | $0.150 / $0.470 | Photo/video QA challenger. Useful free endpoint for early checks. |
| [Liquid LFM3 1.7B](https://openrouter.ai/liquid/lfm-3-1.7b) · open | $0.080 / $0.200 | Tiny local/offline experiment for tagging and query rewriting. |
| [Llama 3.3 70B](https://openrouter.ai/meta-llama/llama-3.3-70b-instruct) · open, Llama terms | $0.590 / $0.790 | Familiar text control for a team already using Llama. Higher snapshot cost than the preferred routine routes. |

**Free evaluation** · GLM 5.3, Gemma 4 26B and 31B, Nemotron 3.5 Lightning and Super VL, and Liquid LFM3 1.7B have `:free` variants in the snapshot. Exercise schema and provider support separately on the paid variants. Free rate limits are 20 requests/min and typically 50/day, rising to 1,000/day at the qualifying credit tier. [OpenRouter free models](https://openrouter.ai/collections/free-models/)

## 3. Closed-weight models worth comparing

| Model / OpenRouter ID | Input / output per million | Use |
|---|---:|---|
| [OpenAI GPT-6 Luna](https://openrouter.ai/openai/gpt-6-luna) | $0.10 / $0.50 | Best-value OpenAI closed challenger for iterative editing, structured critic and vision. |
| [OpenAI GPT-6.1 Terra](https://openrouter.ai/openai/gpt-6.1-terra) | $1.00 / $5.00 | First paid escalation candidate for difficult itineraries. |
| [OpenAI GPT-6.2 Sol](https://openrouter.ai/openai/gpt-6.2-sol) | $2.00 / $10.00 | Hard-case reference if Terra and open finalists disagree. |
| [OpenAI GPT-6.3 Astra](https://openrouter.ai/openai/gpt-6.3-astra) | $8.00 / $40.00 | Premium audit reference on a small suite. |
| [OpenAI GPT-5 Nano](https://openrouter.ai/openai/gpt-5-nano) | $0.05 / $0.40 | Older low-cost control for classification and extraction. |
| [OpenAI GPT-5 Mini](https://openrouter.ai/openai/gpt-5-mini) | $0.25 / $2.00 | Older structured-workflow control. |
| [Anthropic Claude Haiku 5.5](https://openrouter.ai/anthropic/claude-haiku-5.5) | $0.10 / $0.50 | Compare for Safarnama, storytelling, grounded answers and low-cost edits. |
| [Anthropic Claude Sonnet 5.5](https://openrouter.ai/anthropic/claude-sonnet-5.5) | $2.00 / $10.00 | Second premium benchmark for instruction following and multi-constraint itinerary edits. |
| [Anthropic Claude Opus 5.5](https://openrouter.ai/anthropic/claude-opus-5.5) | $4.00 / $20.00 | Reference for the hardest cases and cultural nuance. |
| [Google Gemini 3.1 Flash Lite](https://openrouter.ai/google/gemini-3.1-flash-lite) | $0.25 / $1.50 | Lower-price Google vision and multilingual comparator. |
| [Google Gemini 3.5 Flash Lite](https://openrouter.ai/google/gemini-3.5-flash-lite) | $0.30 / $2.50 | Primary closed challenger for monument photos and multilingual multimodal prompts. |
| [Google Gemini 3.7 Flash](https://openrouter.ai/google/gemini-3.7-flash) | $0.75 / $3.75 | Reasoning and multimodal challenger between Lite and premium prices. |
| [Google Gemini 3.5 Flash](https://openrouter.ai/google/gemini-3.5-flash) | $1.50 / $9.00 | Stronger Google multimodal comparison for difficult vision and planning. |
| [Alibaba Qwen4 Max](https://openrouter.ai/qwen/qwen4-max) | $1.425 / $4.275 | Closed multimodal challenger for cross-day plans and image/video reasoning. |
| [Perplexity Sonar](https://openrouter.ai/perplexity/sonar) | $1.00 / $1.00 + applicable search fees | Search-native comparison for current facts. Benchmark source quality and all-in cost. |
| [Perplexity Sonar Pro](https://openrouter.ai/perplexity/sonar-pro) | $3.00 / $15.00 + applicable search fees | Compare only on multi-source research that merits the extra cost. |

## 4. Web search, retrieval and voice

- **Web search.** Resolve opening hours, dated festivals, closures, public transport notices and similar time-sensitive gaps from official sources first. Use OpenRouter's `openrouter:web_search` with a tool-capable model for remaining gaps. Compare **Parallel at $0.005/search** against **Exa standard at $0.007/search**, with documented deeper Exa modes at $0.012–$0.015. Native search can suit GPT, Claude or Gemini if its citation quality and total cost win the same tests. Start by budgeting one search for an eligible user request, and enforce a bounded loop. Record publication/fetch date, URL, relevant evidence and whether a value is confirmed or estimated. Cache public facts with a freshness window suited to each source. Use the current tool pricing page for budgeting. [Web search engines and rates](https://openrouter.ai/tool/web-search/) · [Server tool behavior](https://openrouter.ai/docs/guides/features/server-tools/overview)
- **Catalog retrieval.** Keep PostgreSQL keyword and exact entity matching. Trial multilingual **BGE-M3 ($0.010/M)** and **Qwen3 Embedding 8B ($0.010/M)** on the same queries in separate indexes. Also compare Qwen3 Embedding 4B ($0.020/M), OpenAI text-embedding-3-small ($0.020/M), Cohere Embed Multilingual v3 ($0.100/M), and Gemini Embedding 2 ($0.200/M) for multimodal retrieval. Add an optional reranker only if it improves source recall or top-result precision. Qwen3 Reranker 0.6B/8B are open-weight candidates, with Cohere Rerank 5 Fast as a hosted comparison. Measure the cost of scoring all shortlisted documents. [Embedding catalog](https://openrouter.ai/api/v1/embeddings/models) · [Rerank catalog](https://openrouter.ai/collections/rerank-models/)
- **Translation and speech.** Keep Bhashini pair discovery. Compare AI4Bharat **IndicTrans2**, MIT-licensed and covering India's 22 scheduled languages, for self-hosted text translation. For voice input compare **Whisper Large V3 Turbo** (~$0.00020/min at the catalog snapshot), Whisper Large V3 and Voxtral Mini 3B (~$0.001/min at the snapshot). Check pronunciation and transliteration of names, code-switching and low-resource languages with fluent reviewers. For prerecorded voiceovers, pilot **Gemini 2.5 Flash TTS**, **OpenAI GPT-4o Mini TTS**, or a suitable Bhashini voice; retain device TTS for interactive reading. [IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) · [Transcription catalog](https://openrouter.ai/api/v1/models?output_modalities=transcription) · [Audio APIs](https://openrouter.ai/blog/announcing-audio-apis/)

## 5. Image generation and personal try-on

| Model | Price | Best first use |
|---|---:|---|
| [FLUX 3 Image Klein](https://openrouter.ai/black-forest-labs/flux-3-image-klein) | From $0.008, 768 resolution | **Default hosted pilot** for illustrated posters, wardrobe previews and reference edits. Open weights under FLUX Kommunity terms. [Model license](https://huggingface.co/black-forest-labs/flux-3-image-klein) |
| [FLUX.2 Klein 4B](https://openrouter.ai/black-forest-labs/flux.2-klein-4b) | From $0.014 for first generated megapixel | **Permissive self-host choice.** Apache-2.0 for the 4B checkpoint. [Weights and license](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) |
| [Recraft V4.1 Flash V2](https://openrouter.ai/recraft/recraft-v4.1-flash-v2) | $0.007/image | Low-cost posters and graphic concepts from text. |
| [Seedream 5.0 Flash](https://openrouter.ai/bytedance-seed/seedream-5-0-flash) | $0.018/image | Inexpensive reference editing and batch asset creation. |
| [Qwen Image 2.1 Turbo](https://openrouter.ai/qwen/qwen-image-2.1-turbo) | $0.0184 at 1K | Low-cost hosted edits. Pro starts at $0.046 for higher-fidelity comparisons. |
| [Gemini 3.1 Flash Lite Image](https://openrouter.ai/google/gemini-3.1-flash-lite-image) | $30/M image-output tokens + inputs/text | Reference composition. OpenRouter measured about $0.034 for one 1K example in September. [Measured image comparison](https://openrouter.ai/blog/insights/image-generation-models-compared/) |
| [OpenAI GPT Image 2.6 Flare](https://openrouter.ai/openai/gpt-image-2.6-flare) | $30/M image-output tokens + inputs/text | Compare interactive editing and typography. Compare Sunburst for detail and consistency across edits. Measure actual cost at selected quality. |
| [FASHN VTON v1.5](https://fashn.ai/blog/fashn-vton-1-5-open-source-release) | $0.075/generation [via fal](https://fal.ai/models/fal-ai/fashn/tryon/v1.5), or self-host | **Personal try-on pilot.** Apache-2.0 specialist using person and garment images. Validate sari drapes, dupattas, turbans and multilayer outfits separately. |

Use reviewed photos for place identification and factual destination imagery. Label generated artwork as illustration. For user-photo tools, obtain purpose-specific consent, minimize data sent, remove unnecessary metadata, verify provider retention terms and make deletion available. Virtual try-on previews appearance. Sizing and fit need their own measurements and validation.

## 6. Video generation

| Model | Example rate | Pilot use |
|---|---:|---|
| [TBC mischief 1](https://openrouter.ai/tbc/mischief-1) | $0.005/s 480p, $0.010/s 720p | Cheapest storyboard candidate. 3- or 5-second landscape clips. |
| [Grok Imagine Video 1.5 Lite](https://openrouter.ai/x-ai/grok-imagine-video-1.5-lite) | $0.020/s 480p, $0.030/s 720p, $0.01/reference image | **First cheap hosted pilot** for short photo-to-video shots, including portrait formats. |
| [Google Veo 3.1 Lite](https://openrouter.ai/google/veo-3.1-lite) | $0.030/s silent or $0.050/s with audio at 720p | **First quality comparison** for budget landmark shots. |
| [Google Gemini Omni 1.2 Flash](https://openrouter.ai/google/gemini-omni-1.2-flash) | $0.023172/s 360p or $0.069504/s 720p with audio | Drafts, reference-driven edits and extensions. |
| [ByteDance Seedance 2.0 Mini](https://openrouter.ai/bytedance/seedance-2.0-mini) | ~$0.034/s at 480p in OpenRouter comparison | Reference-driven movements. Token-based video bill varies by settings and inputs. |
| [Alibaba Wan 3.0](https://openrouter.ai/alibaba/wan-3.0) | Catalog rate $0.050/s 480p, $0.100/s 720p before any promotion | Longer reference-guided shots. Check live promotion and input fees. |
| [Google Veo 3.1 Fast](https://openrouter.ai/google/veo-3.1-fast) | $0.080/s silent at 720p | Higher budget control if Lite fails quality review. |
| [MiniMax Hailuo 3 Max](https://openrouter.ai/minimax/hailuo-3-max) | $0.050/s 480p, $0.080/s 768p | Alternative for camera movement and image-to-video. |
| [Meta Muse Video 2](https://openrouter.ai/meta/muse-video-2) | $0.080/s 720p output, separate video-input charges | Synchronized audio and reference-driven generation. |
| [Runway Gen 4.5](https://openrouter.ai/runway/gen-4.5) | $0.120/s | Premium short-shot comparison. |
| [Wan2.2](https://github.com/Wan-Video/Wan2.2) | Self-host GPU cost | **First open video pilot.** Apache-2.0. Benchmark short image-to-video clips and total GPU time per accepted shot. |
| [LTX 2.3](https://github.com/Lightricks/LTX-2) | Self-host GPU cost | Open-weight synchronized audio/video alternative. Review the checkpoint's community license before release. |

These rates use the [live video catalog](https://openrouter.ai/api/v1/videos/models) and the [OpenRouter image-to-video comparison](https://openrouter.ai/blog/insights/image-to-video-models-compared/). Sora and Kling appear in older OpenRouter coverage. Neither appeared in the current public video-model endpoint snapshot, so availability needs rechecking before selection.

Start with a three-landmark editorial pilot. Use an async job, poll for completion and store accepted assets for playback with captions through the existing curated-video path. At $0.03/second, five minutes of fully generated footage starts at $9 per film and $450 for 50 films, before rejected takes, editing, input charges, narration or storage. Short generated shots mixed with licensed footage make the five-minute goal easier to budget. Preserve real architectural detail and label synthetic scenes. [OpenRouter video workflow](https://openrouter.ai/blog/video-generation-api/)

## 7. Planner release gate

1. **Use the same fixtures across candidates.** Start with the existing Jaipur fixture, itinerary editor tests, known-answer Ask Bharat cases and retrieval fixtures. Add multi-city 5–7 day trips, Indian currency phrasing, group versus individual budgets, multi-lingual requests, holidays, old and conflicting evidence, and requests that cannot fit. Include photo lookalikes, unknown places and weak images.
2. **Give models bounded facts and tools.** Normalize dates in Asia/Kolkata. Retrieve catalog IDs, verified timings, estimated transfer times, weather, budget inputs and known closures before synthesis. Allow structured tool calls where they add evidence. Pass only the affected days and neighboring context for small edits.
3. **Validate before showing or applying.** Require compatible provider parameters and strict JSON Schema, followed by app validation. Check budget sums and cap, INR units, stop IDs, arrival and opening windows, feasible travel/rest intervals, pinned and visited stops, and no edits outside the user's scope. Propose a typed patch against the current trip version. Recheck at Apply, keep undo and preserve the original on failure. Show infeasibility or ask a focused question when facts or constraints conflict.
4. **Measure what matters.** Compare full task pass rate, invalid schema, unsupported place IDs, hard-constraint violations, edited-stop precision, citation correctness, refusal on unknown facts, native-speaker ratings, p50/p95 latency and full request cost with retries and reasoning. Gate release on **zero hard-constraint violations committed during tests**. Compare by feature and locale, with repeated runs on hard cases. Model selection follows these results.
5. **Route by risk and measured cost.** Qwen4 for routine work. DeepSeek for full trips and complex edits. Escalate only when a retry is justified by a specific issue. Retain a validated response or ask for clarification if the escalation still fails. Pin model and vetted serving endpoints, use capability-aware fallback, and verify data-handling terms for trip notes, voices and photos. Log model, provider, latency, usage and error type without storing sensitive prompts. [Provider routing](https://openrouter.ai/docs/guides/routing/provider-selection)

## 8. Illustrative monthly spend

These are example volumes, not a traffic forecast. Token counts are total billed tokens per workflow, including any billed reasoning. The DeepSeek and Qwen entries use catalog snapshot rates, so reprice at the chosen provider before allocating credits. USD excludes credit purchase fees, taxes, storage, other travel data providers and retries beyond the assumed token totals.

| Workload | Assumption | Estimated subtotal |
|---|---|---:|
| Routine text | 10,000 Qwen4 requests × 2k input / 500 output | $1.15 |
| Plan or rebuild | 1,000 DeepSeek 1214 workflows × 12k input / 4k output | $2.25 |
| Premium escalations | 200 additional Terra requests × 12k input / 4k output | $6.40 |
| Fresh web facts | 1,000 Parallel searches × $0.005 | $5.00 |
| Illustrations | 200 FLUX 3 Klein images × $0.008 starting rate | $1.60 |
| Generated video | 100 six-second silent 720p Veo Lite clips × $0.030/s | $18.00 |
| **Example total** | | **$34.40** |

Without video, this mix is about **$16.40**. Personal try-on is a separate line item at about **$7.50 per 100 attempts** at the fal rate. Measure billed usage per successful user outcome, particularly retries for rejected visual results. [OpenRouter account and credit pricing](https://openrouter.ai/pricing) · [FASHN hosted pricing](https://fal.ai/models/fal-ai/fashn/tryon/v1.5)
