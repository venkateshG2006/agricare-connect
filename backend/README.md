# AgriCare Connect API

Lightweight FastAPI backend for the existing Next.js application. All crop catalog figures are illustrative demo inputs based on the frontend's current sample catalog. They are not live prices, verified local agronomy data, or forecasts.

## Windows PowerShell setup

Run these commands from the Next.js project directory:

```powershell
Set-Location C:\Users\venkatesh\Downloads\agricare-connect\agricare-connect\backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
# Optional: Copy-Item .env.example .env  (only to override defaults; no API key is needed)
python -m unittest discover -s tests -v
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API is available at `http://localhost:8000`; interactive documentation is at `http://localhost:8000/docs`.

### Local AI with Ollama

The assistant runs fully locally through [Ollama](https://ollama.com); no cloud API key is used. Generation uses `qwen2.5:3b` and embeddings use `nomic-embed-text`, both called over Ollama's local HTTP API with `httpx`.

```powershell
winget install --id Ollama.Ollama      # then start Ollama (tray app or `ollama serve`)
ollama pull qwen2.5:3b                 # ~1.9 GB download
ollama pull nomic-embed-text           # ~274 MB download
# Recommended on a 16 GB laptop (restart Ollama afterwards):
setx OLLAMA_KEEP_ALIVE 30m
setx OLLAMA_MAX_LOADED_MODELS 2
setx OLLAMA_NUM_PARALLEL 1
```

Settings (environment variables or `backend\.env`, see `.env.example`): `OLLAMA_BASE_URL` (default `http://127.0.0.1:11434`), `OLLAMA_CHAT_MODEL` (`qwen2.5:3b`), `OLLAMA_EMBEDDING_MODEL` (`nomic-embed-text`), `OLLAMA_TIMEOUT_SECONDS` (`180`), `OLLAMA_NUM_CTX` (`4096`), `OLLAMA_KEEP_ALIVE` (`30m`). Backend environment variables take precedence over the `.env` file. Keep Ollama bound to localhost; do not set `OLLAMA_HOST=0.0.0.0`.

Expected performance on a CPU-only laptop (measured on an Intel i5-12450H, 16 GB RAM, no GPU acceleration): about 4–6 generated tokens per second. A cited answer takes roughly 30–110 seconds (cold start and new excerpts at the upper end); a general answer without retrieved sources about 20–35 seconds. Close memory-heavy applications before demonstrations.

The default CORS allowlist includes `http://localhost:3000` and `http://127.0.0.1:3000`. To allow a different frontend origin, set `CORS_ORIGINS` to a comma-separated list before starting Uvicorn, for example:

```powershell
$env:CORS_ORIGINS = "http://localhost:3000,https://your-frontend.example"
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Connecting the existing frontend

Set `NEXT_PUBLIC_API_URL=http://localhost:8000` in the frontend's `.env.local` and restart the Next.js dev server. The frontend's existing API helper calls `GET /api/v1/crops/recommendations?soil=...` and `POST /api/v1/assistant/chat`; both contracts are implemented as-is. The optional Next.js development proxy can also be used by setting `FASTAPI_PROXY_URL=http://localhost:8000` in the frontend environment instead of setting `NEXT_PUBLIC_API_URL`.

The profile, irrigation, profit, and saved-plan pages currently keep their own state/calculations in the browser. The new water/profit endpoints and POST crop-recommendation alias are available for a later frontend integration, but this backend does not change those pages or persist farm profiles/plans.

## Endpoints

### `GET /api/health`

Returns `{"status":"ok"}`.

### `GET /api/v1/crops/recommendations?soil=Red`

Returns the top three crops as a JSON array, preserving the frontend's expected crop fields: `id`, `name`, `emoji`, `seasons`, `score`, `waterNeed`, `waterMm`, `durationDays`, `yieldQtlAcre`, `pricePerQtl`, `costPerAcre`, `soils`, `kc`, and `note`. Supported soils are Red, Black, Loamy, Sandy, and Clay. Optional `season` and `waterSource` query parameters refine the ranking.

`POST /api/crops/recommend` accepts a JSON farm profile (at minimum `soil`; optional `season`, `waterSource`, `areaAcres`, `irrigation`, and `organic`) and returns the same array format.

The score is a deterministic demo heuristic out of 100: soil fit contributes 50 points (50 when the crop's sample soil list includes the selected soil; otherwise 20); season contributes 25 points (25 for a match, 0 for a mismatch, or 15 when omitted); and water availability contributes 25 points according to the low/medium/high water-need table in `app/services/crops.py`. The explanation is included in each crop's `note`. This is not a validated agronomic recommendation model.

### `POST /api/water/calculate`

Example request:

```json
{
  "crop_id": "maize",
  "areaAcres": 2,
  "referenceEt0MmDay": 4.5,
  "irrigationMethod": "Drip",
  "rainfallMmWeek": 0,
  "soil": "Red"
}
```

Returns crop water need, effective rainfall, net irrigation depth, weekly water volume in kL, a method comparison, and assumptions. Formula: weekly crop need = `ET0 (mm/day) × Kc × 7`; effective rainfall = supplied rainfall × 0.8; gross irrigation depth = `max(0, crop need − effective rainfall) ÷ method efficiency`; volume = depth (mm) × acres × 4.04686 kL/(mm·acre). Efficiencies are Flood 0.50, Sprinkler 0.75, and Drip 0.90. No weather data is fetched; rainfall must be supplied and defaults to zero.

### `POST /api/profit/estimate`

Example request:

```json
{
  "cropName": "Maize",
  "areaAcres": 2,
  "yieldQtlPerAcre": 10,
  "sellingPriceInrPerQtl": 2000,
  "costsPerAcre": {
    "seeds": 1000,
    "fertiliser": 2000,
    "labour": 3000,
    "water": 500,
    "other": 500
  }
}
```

All yield, price, and cost inputs are supplied by the caller. Total cost = sum of per-acre categories × acres; revenue = yield per acre × acres × supplied price; estimated profit = revenue − total cost. No live market price or prefilled price is used.

### `POST /api/v1/assistant/chat` and `POST /api/assistant/chat`

Both routes accept `{"message":"..."}` and return `{"reply":"...", "sources":[]}`. Existing clients can continue reading only `reply`; `sources` is additive and empty when no relevant document was retrieved or cited. An optional `farm_context` object may contain `soil`, `areaAcres`, `location`, and `crop`; context is omitted from the model prompt when it is absent or empty. Example:

```json
{
  "message": "What should I consider before planting?",
  "farm_context": {
    "soil": "Red",
    "areaAcres": 6.5,
    "location": "Tumakuru, Karnataka",
    "crop": "Ragi"
  }
}
```

The assistant retrieves page-aware excerpts from a local persistent ChromaDB collection (`agricare_knowledge_nomic`) using `nomic-embed-text` embeddings, and generates answers with `qwen2.5:3b`. The model returns structured JSON internally (`answer` plus `citations`, where `citations` is restricted by a JSON schema to the IDs actually retrieved for the question); the backend places the cited IDs as inline `[S#]` markers in `reply`, then applies the same citation validation as before. The response shape is unchanged: only `reply` and `sources`. RAG responses are not active until the listed PDFs are present, successfully ingested, and retrieval is verified with a real document query. Citations use IDs such as `[S1]`; returned source metadata is built only from retrieved chunks, and unknown citation IDs are removed. A missing or irrelevant retrieval uses the existing general assistant behavior with `sources: []`. The manifest is `data\source_manifest.json`; place the five PDFs in `data\documents\` using the listed filenames before ingestion. PDF files and the persistent vector store are ignored by Git. Download them only from the supplied official URLs when TLS verification succeeds; do not bypass certificate warnings.

Configure optional retrieval settings in the backend environment or `.env`:

```powershell
$env:OLLAMA_EMBEDDING_MODEL = "nomic-embed-text"
$env:RAG_PERSIST_DIRECTORY = "C:\Users\venkatesh\Downloads\agricare-connect\agricare-connect\backend\data\chroma"
$env:RAG_COLLECTION_NAME = "agricare_knowledge_nomic"
$env:RAG_TOP_K = "3"
$env:RAG_RELEVANCE_THRESHOLD = "0.32"
```

The legacy Gemini collection `agricare_knowledge` (3072-dimension vectors) is kept unchanged in the same Chroma directory for rollback. Each new collection records its `embedding_model` in its metadata; the backend refuses to read or ingest into a collection built with a different (or unrecorded) embedding model, so it cannot mix vector spaces or modify the legacy collection.

Ingest or refresh the manifest's PDFs from the backend directory:

```powershell
Set-Location C:\Users\venkatesh\Downloads\agricare-connect\agricare-connect\backend
python -m scripts.ingest_documents
```

The script first checks that Ollama is reachable and the embedding model is pulled. Ingestion extracts text page by page, chunks with overlap, embeds in batches with the `search_document: ` prefix that `nomic-embed-text` expects, and upserts stable page/chunk IDs (`{source_id}-p{page}-c{chunk}`); stored document text keeps no prefix. Re-running it updates existing chunks and removes stale chunks for each source. The five ICAR PDFs produce 31 chunks (about 50 seconds on CPU). At question time, the query is embedded with the `search_query: ` prefix; cosine distance is compared with `RAG_RELEVANCE_THRESHOLD` (lower is more similar). The default 0.32 was calibrated on these documents: on-topic questions matched at 0.155–0.282 and off-topic questions at 0.356–0.495. Re-calibrate if documents change. A missing PDF, embedding failure, or Chroma failure is reported as an error rather than treated as an empty search.

Missing Ollama settings return a generic `503`; timeouts return `504`; an upstream `429` maps to the existing usage-limit message; Ollama not running, a model that is not pulled, incomplete model output, and retrieval failures return a generic `502` (the server log names the cause, for example `ollama pull <model>`). There is no mock or demo fallback in the backend. Provider error details are not included in responses.

**Rollback to Gemini:** restore the backed-up backend source (`backup-20261205-pre-ollama`), reinstall `google-genai`, and keep `RAG_COLLECTION_NAME=agricare_knowledge`; the legacy collection is untouched.

Invalid inputs receive FastAPI's standard JSON `422` validation response.
