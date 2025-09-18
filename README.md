# Data Mastery — GPT Web Optimizer PRO (full)
## Quick start
### Server
cd server
cp .env.example .env   # add OPENAI_API_KEY
npm i
npm run start          # http://localhost:8790

### Client
cd client
npm i
npm run dev            # http://localhost:5176

## Tips
- Keep DEMO_MODE=true for instant demo; set to false for live GPT web runs.
- If you hit a blank page, the ErrorBoundary will show the error and stack.
- Use the Sanity widget at the bottom to ping /api/health.
