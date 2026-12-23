# benchlog

Personal log for hardware, builds, upgrades, benchmarks and anything else worth tracking over time.

## Folders

| Folder | What's in it |
| --- | --- |
| [`app/`](app/) | Benchlog, a warranty and inventory web app (React and Vite) for everything that plugs in. See its [README](app/README.md). |
| [`server/`](server/) | Sync server for the app, at `https://benchlog.shahgul.com`. See its [README](server/README.md). |
| [`pc-build/`](pc-build/) | The phased AM5 desktop build: plan, parts, prices and decisions. |

## Working on the app

```bash
cd app
npm install
npm run dev
```


## Planned AI Integration

- **Planned features (not yet implemented):**
  - **Invoice/receipt auto-fill** — extract hardware model, serial/SKU, purchase date, price, and warranty expiry from uploaded invoices as a draft to confirm.
  - **Build & upgrade Q&A** — compatibility and bottleneck checks grounded in the tracked `pc-build/` parts and inventory.
- **Provider & guardrails:** Use an OpenAI-compatible backend/proxy (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`; default **DeepSeek** for text Q&A, **Gemini Flash-Lite** for invoice images/PDFs). Keep API keys out of frontend bundles; app must remain 100% functional without AI.
- **Agent note:** When implementing any AI feature here, also explore the codebase and user flows for additional high-value, low-friction AI opportunities worth proposing to the owner.
