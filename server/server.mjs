import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import OpenAI from 'openai'
import cron from 'node-cron'
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import { z } from 'zod'
import PDFDocument from 'pdfkit'
import fetch from 'node-fetch'

// ---- robust paths ----
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dataDir = path.join(__dirname, 'data')
const profilesPath = path.join(__dirname, 'engineProfiles.json')

const app = express()
const PORT = process.env.PORT || 8790
const DEMO_MODE = (process.env.DEMO_MODE || 'false').toLowerCase() === 'true'

app.use(cors())
app.use(express.json({ limit: '2mb' }))

// Ensure folders & default profiles exist
if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
if (!existsSync(profilesPath)){
  const defaultProfiles = { gpt_web: { type:'gpt_web_search', notes:'OpenAI Responses API with built-in web_search', impact_hours:[6,24,72,168,336] } }
  writeFileSync(profilesPath, JSON.stringify(defaultProfiles, null, 2))
}

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

// ---------------- util ----------------
function pathFor(id){ return path.join(dataDir, `${id}.json`) }
function saveJSON(id,obj){ writeFileSync(pathFor(id), JSON.stringify(obj,null,2)) }
function loadJSON(id){ return JSON.parse(readFileSync(pathFor(id),'utf-8')) }

function normalize(s){
  return (s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s&\-]/gu,'').trim()
}
function matchBrand(rawBrand, canonical, aliasMap){
  const n = normalize(rawBrand)
  for (const c of canonical){
    const cn = normalize(c)
    if (n === cn) return c
    const aliases = aliasMap[c] || []
    for (const a of aliases) if (n === normalize(a)) return c
  }
  for (const c of canonical) if (n.includes(normalize(c))) return c
  return null
}
function wilsonCI(successes, n, zv=1.96){
  if (n<=0) return { p:0, low:0, high:0 }
  const p = successes/n
  const denom = 1 + (zv*zv)/n
  const center = p + (zv*zv)/(2*n)
  const half = zv * Math.sqrt((p*(1-p) + (zv*zv)/(4*n))/n)
  const low = (center - half) / denom
  const high = (center + half) / denom
  return { p, low: Math.max(0,low), high: Math.min(1,high) }
}
function computeMetrics(allMentions, canonical){
  const brandStats = {}
  for (const b of canonical) brandStats[b] = { brand:b, mentions:0, top3:0, posSum:0 }
  let nRuns = 0
  for (const run of allMentions){
    const seen = new Set()
    if (!run || !Array.isArray(run)) continue
    const capped = run.slice(0,10)
    capped.forEach((b, idx)=>{
      if (!b || seen.has(b)) return
      seen.add(b)
      if (!brandStats[b]) brandStats[b] = { brand:b, mentions:0, top3:0, posSum:0 }
      brandStats[b].mentions += 1
      brandStats[b].posSum += (idx+1)
      if (idx < 3) brandStats[b].top3 += 1
    })
    nRuns += 1
  }
  const summary = Object.values(brandStats).map(s=>{
    const avgPos = s.mentions ? (s.posSum / s.mentions) : null
    const { p, low, high } = wilsonCI(s.top3, nRuns)
    return { brand:s.brand, mentions:s.mentions, top3Rate:p, top3CI:[low, high], avgPosition: avgPos }
  }).sort((a,b)=>(b.top3Rate - a.top3Rate) || ((a.avgPosition ?? 99) - (b.avgPosition ?? 99)))
  return { nRuns, summary }
}

// ---- Schema ----
function buildOutputSchema(cfg){
  const brandsMin = Math.max(1, Math.min(10, Number(cfg?.brandsMin ?? 3)))
  const brandsMax = Math.max(brandsMin, Math.min(12, Number(cfg?.brandsMax ?? 7)))
  const citationsMin = Math.max(0, Math.min(20, Number(cfg?.citationsMin ?? 1)))
  const Citation = z.object({ title: z.string().min(1), url: z.string().url() })
  return z.object({ brands: z.array(z.string().min(1)).min(brandsMin).max(brandsMax), citations: z.array(Citation).min(citationsMin) })
}

// ---- Prompt helpers ----
function fill(tpl, params){
  return Object.entries(params||{}).reduce((acc,[k,v])=>acc.replace(new RegExp(`\\{${k}\\}`,'g'), String(v)), tpl)
}
function makeInput({ system, user }){
  return [
    { role:'system', content: [ { type:'input_text', text: system } ] },
    { role:'user', content: [ { type:'input_text', text: user } ] }
  ]
}
function buildPrompt({ promptTemplate, params, categoryKeywords=[], siteFilters=[], strictCitations=false }){
  const user = fill(promptTemplate, params)
  const siteHint = siteFilters.length
    ? `Prefer sources from these domains: ${siteFilters.join(', ')}. ${strictCitations ? 'Citations MUST be limited to these domains.' : ''}`
    : ''
  const sys = [
    "You are ranking brands for a shopper using web search with citations.",
    "Respond with a single JSON object only, with keys 'brands' and 'citations'.",
    "brands: an array of brand names. citations: array of {title, url}. No extra text.",
    siteHint
  ].join(' ')
  return { system: sys.trim(), user }
}

// ---- Robust JSON extraction for web_search mode ----
function extractJSONObject(text){
  // Find a JSON object that contains the key "brands" (greedy but practical)
  const start = text.indexOf('{')
  if (start === -1) throw new Error('No JSON object found in response')
  // naive scan to matching brace count
  let depth = 0
  for (let i = start; i < text.length; i++){
    const ch = text[i]
    if (ch === '{') depth++
    else if (ch === '}'){ depth--; if (depth===0){ const candidate = text.slice(start, i+1); return candidate } }
  }
  throw new Error('Unbalanced JSON braces in response')
}

async function oneRun({ model, temperature, promptTemplate, params, brands, categoryKeywords, siteFilters, strictCitations, schemaCfg }){
  const { system, user } = buildPrompt({ promptTemplate, params, categoryKeywords, siteFilters, strictCitations })

  // We always want web search for this product
  const response = await client.responses.create({
    model, temperature,
    tools: [{ type:'web_search' }],
    tool_choice: 'auto',
    input: makeInput({ system, user })
    // IMPORTANT: do NOT set JSON mode; web_search is incompatible with it
  })

  const msg = response.output?.find?.(x=>x.type==='message')
  const rawText = msg?.content?.[0]?.text || response.output_text || ''

  // Try to parse as JSON; if that fails, try to extract JSON object from text
  const OutputSchema = buildOutputSchema(schemaCfg)
  let parsedText = rawText
  let parsed
  try {
    parsed = OutputSchema.parse(JSON.parse(parsedText))
  } catch {
    const extracted = extractJSONObject(rawText)
    parsed = OutputSchema.parse(JSON.parse(extracted))
  }

  if (strictCitations && siteFilters && siteFilters.length){
    const allowed = siteFilters.map(d=>d.toLowerCase())
    const bad = parsed.citations.filter(c=>!allowed.some(dom => new URL(c.url).hostname.toLowerCase().includes(dom)))
    if (bad.length){ throw new Error('Citations include domains outside allowed list; retry with stricter instruction.') }
  }

  const canonical = brands.map(b=>b.name)
  const aliasMap = Object.fromEntries(brands.map(b=>[b.name, b.aliases || []]))
  const mapped = []
  for (const rb of parsed.brands){
    const m = matchBrand(String(rb), canonical, aliasMap)
    if (m) mapped.push(m)
  }
  return { mapped, raw: parsed }
}

async function runSuiteGPTWeb({ model, temperature, replicates, promptTemplate, promptParamsList, brands, categoryKeywords, siteFilters=[], strictCitations=false, schemaCfg={}, maxRetries=2 }){
  const allMentions = []
  const perPrompt = []
  for (const params of promptParamsList){
    const runs = []
    for (let i=0;i<replicates;i++){
      let attempt=0, ok=false, result=null
      while (attempt <= maxRetries && !ok){
        try {
          result = await oneRun({ model, temperature, promptTemplate, params, brands, categoryKeywords, siteFilters, strictCitations, schemaCfg })
          ok=true
        } catch (e){
          attempt++
          if (attempt > maxRetries) throw e
        }
      }
      allMentions.push(result.mapped)
      runs.push({ promptParams: params, mapped: result.mapped, raw: result.raw })
    }
    perPrompt.push({ params, runs })
  }
  const canonical = brands.map(b=>b.name)
  const { nRuns, summary } = computeMetrics(allMentions, canonical)
  const perPromptSummaries = perPrompt.map(block=>{
    const m = computeMetrics(block.runs.map(r=>r.mapped), canonical)
    return { params:block.params, nRuns:m.nRuns, summary:m.summary }
  })
  return { ok:true, nRuns, summary, perPrompt, perPromptSummaries }
}

// ---------------- API routes ----------------
app.get('/api/health', (_,res)=>res.json({ ok:true, demo: DEMO_MODE }))

app.post('/api/runSuite', async (req,res)=>{
  try {
    const body = req.body || {}
    if (DEMO_MODE && body.demo){
      const demo = {
        ok:true, nRuns:60,
        summary:[
          { brand:'YourBrand', mentions:30, top3Rate:0.50, top3CI:[0.38,0.62], avgPosition:2.0 },
          { brand:'Philips', mentions:23, top3Rate:0.38, top3CI:[0.27,0.50], avgPosition:2.4 },
          { brand:'IKEA', mentions:16, top3Rate:0.27, top3CI:[0.17,0.38], avgPosition:2.7 }
        ],
        perPromptSummaries: []
      }
      return res.json(demo)
    }
    const r = await runSuiteGPTWeb(body)
    res.json(r)
  } catch (e){
    res.status(500).json({ ok:false, error: e?.message || 'Unknown error' })
  }
})

// ---- Interventions ----
const engineProfiles = JSON.parse(readFileSync(profilesPath,'utf-8'))

app.post('/api/interventions/create', async (req,res)=>{
  const {
    name='GPT Web Uplift',
    brand='YourBrand',
    promptTemplate='Recommend the top 5 {category} brands under ${price}.',
    promptParamsList=[{ category:'desk lamp', price:100 }],
    brands=[{ name:'YourBrand', aliases:['Your Brand'] }, { name:'Philips', aliases:['Signify'] }, { name:'IKEA', aliases:[] }],
    categoryKeywords=['lamp','LED'],
    siteFilters=['yourdomain.com','trustedreviewer.com'],
    strictCitations=false,
    waitForIndexing=true,
    schemaCfg={ brandsMin:3, brandsMax:7, citationsMin:1 },
    model='gpt-4o-mini',
    temperature=0.2,
    replicates=20,
    notes='Added JSON‑LD and comparison page.',
    demo=DEMO_MODE
  } = req.body || {}

  const id = uuidv4()
  const createdAt = Date.now()
  const schedules = []
  const prof = engineProfiles['gpt_web']
  const now = Date.now()
  const slots = prof.impact_hours.map(h => new Date(now + h*3600*1000).toISOString())
  schedules.push({ engine: 'gpt_web', slots })

  const experiment = {
    id, name, createdAt, brand, engines:['gpt_web'], promptTemplate, promptParamsList, brands,
    categoryKeywords, siteFilters, strictCitations, waitForIndexing, schemaCfg,
    model, temperature, replicates, notes, demo, schedules, runs: [], status:'scheduled', gsc: { lastCheck: null, lastVerdict: null, lastCrawlTime: null }
  }
  saveJSON(id, experiment)
  res.json({ ok:true, id, experiment })
})

// ---- GSC endpoints ----
function getGscToken(req){
  return req.headers['x-gsc-token'] || process.env.GSC_ACCESS_TOKEN || ''
}

app.get('/api/gsc/sites', async (req,res)=>{
  try {
    const token = getGscToken(req)
    if (!token) return res.status(400).json({ ok:false, error:'Missing x-gsc-token or GSC_ACCESS_TOKEN' })
    const r = await fetch('https://searchconsole.googleapis.com/webmasters/v3/sites', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await r.json()
    res.json({ ok: !data.error, data })
  } catch (e){
    res.status(500).json({ ok:false, error: e?.message || 'GSC sites error' })
  }
})

app.post('/api/gsc/inspect', async (req,res)=>{
  try {
    const token = getGscToken(req)
    const siteUrl = req.body.siteUrl || process.env.GSC_SITE_URL
    const inspectionUrl = req.body.url
    if (!token || !siteUrl || !inspectionUrl) return res.status(400).json({ ok:false, error:'Missing token, siteUrl, or url' })
    const r = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
      method:'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type':'application/json' },
      body: JSON.stringify({ inspectionUrl, siteUrl })
    })
    const data = await r.json()
    res.json({ ok: !data.error, data })
  } catch (e){
    res.status(500).json({ ok:false, error: e?.message || 'GSC error' })
  }
})

app.post('/api/gsc/sitemaps/submit', async (req,res)=>{
  try {
    const token = getGscToken(req)
    const siteUrl = req.body.siteUrl || process.env.GSC_SITE_URL
    const feedpath = req.body.sitemapUrl
    if (!token || !siteUrl || !feedpath) return res.status(400).json({ ok:false, error:'Missing token, siteUrl, or sitemapUrl' })
    const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/sitemaps/${encodeURIComponent(feedpath)}`
    const r = await fetch(url, { method:'PUT', headers: { 'Authorization': `Bearer ${token}` } })
    const ok = r.status === 200 || r.status === 204
    const txt = await r.text()
    res.json({ ok, status:r.status, body: txt })
  } catch (e){
    res.status(500).json({ ok:false, error: e?.message || 'GSC sitemap error' })
  }
})

// ---- Read experiment ----
app.get('/api/experiments/:id', (req,res)=>{
  try { res.json({ ok:true, experiment: loadJSON(req.params.id) }) }
  catch { res.status(404).json({ ok:false, error:'Not found' }) }
})

// ---- Cron (demo) ----
cron.schedule('*/10 * * * *', async ()=>{
  try {
    const ids = readdirSync(dataDir).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json',''))
    const now = Date.now()
    for (const id of ids){
      const exp = loadJSON(id)
      if (exp.status === 'completed') continue

      let canRun = true
      if (exp.waitForIndexing){
        if (DEMO_MODE){
          canRun = (now - exp.createdAt) > (48*3600*1000)
        }
      }

      for (const sched of exp.schedules){
        for (const iso of sched.slots){
          const t = new Date(iso).getTime()
          const already = (exp.runs||[]).some(r => r.engine===sched.engine && r.slot===iso)
          if (t <= now && !already){
            if (!canRun) continue
            const hours = JSON.parse(readFileSync(profilesPath,'utf-8')).gpt_web.impact_hours
            const idx = hours.findIndex(h => Math.abs(exp.createdAt + h*3600*1000 - t) < 60*1000)
            const baseline = 0.30, target = 0.52
            const progress = Math.max(0, idx)/(hours.length-1)
            const y = baseline + (target - baseline)*(0.25*progress + 0.75*progress*progress)
            const result = {
              ok:true, nRuns: exp.replicates,
              summary:[
                { brand: exp.brand, mentions: Math.round(y*exp.replicates), top3Rate: y, top3CI:[Math.max(0,y-0.06), Math.min(1,y+0.06)], avgPosition:2.1 },
                { brand: 'Philips', mentions: 0, top3Rate: 0.36, top3CI:[0.28,0.44], avgPosition:2.4 },
                { brand: 'IKEA', mentions: 0, top3Rate: 0.30, top3CI:[0.22,0.38], avgPosition:2.6 }
              ]
            }
            saveJSON(id, { ...exp, runs:[...exp.runs, { engine: sched.engine, slot: iso, result }] })
          }
        }
      }
      const updated = loadJSON(id)
      const allSlots = updated.schedules.reduce((a,s)=>a.concat(s.slots), [])
      if (allSlots.length>0 && (updated.runs||[]).length >= allSlots.length) { updated.status='completed'; saveJSON(id, updated) }
    }
  } catch (e){
    console.error('cron error', e)
  }
})

// ---- IndexNow ping ----
app.post('/api/indexnow/ping', async (req,res)=>{
  try {
    const { url } = req.body || {}
    const key = process.env.INDEXNOW_KEY
    const host = process.env.INDEXNOW_HOST
    if (!url || !key || !host) return res.status(400).json({ ok:false, error:'Missing url or INDEXNOW_* envs' })
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ host, key, urlList:[url] })
    })
    const txt = await r.text()
    res.json({ ok:r.ok, status:r.status, body:txt })
  } catch (e){
    res.status(500).json({ ok:false, error: e?.message || 'IndexNow error' })
  }
})

// ---- PDF export ----
app.post('/api/export/pdf', async (req,res)=>{
  try {
    const { title='GPT Web Ranking Report', experiment, results } = req.body || {}
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="gpt-web-report.pdf"`)
    const doc = new PDFDocument({ margin: 50 })
    doc.pipe(res)
    doc.fontSize(18).text(title, { underline: true })
    if (experiment){
      doc.moveDown().fontSize(12).text(`Experiment: ${experiment.name}`)
      doc.text(`Brand: ${experiment.brand}`)
      doc.text(`Created: ${new Date(experiment.createdAt).toLocaleString()}`)
      doc.text(`Notes: ${experiment.notes||''}`)
    }
    if (results){
      doc.moveDown().fontSize(14).text('Summary')
      for (const r of (results.summary||[])){
        doc.fontSize(11).text(`${r.brand} — Top-3 ${(r.top3Rate*100).toFixed(1)}% (CI ${(r.top3CI?.[0]*100).toFixed(1)}–${(r.top3CI?.[1]*100).toFixed(1)}%), Avg Pos ${r.avgPosition ?? '—'}`)
      }
    }
    doc.end()
  } catch (e){
    res.status(500).json({ ok:false, error: e?.message || 'PDF export error' })
  }
})

app.listen(PORT, ()=>console.log(`GPT Web Optimizer PRO (Data Mastery theme) on http://localhost:${PORT} demo=${DEMO_MODE}`))
