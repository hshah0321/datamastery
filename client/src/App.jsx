import React, { useState } from 'react'
import { ThemeProvider } from '@mui/material/styles'
import theme from './theme.js'
import { AppBar, Toolbar, Typography, Container, Grid, Paper, Tabs, Tab, Box, Divider, Stack, Button, Avatar } from '@mui/material'
import PromptSuite from './components/PromptSuite.jsx'
import RunPanel from './components/RunPanel.jsx'
import Results from './components/Results.jsx'
import Intervention from './components/Intervention.jsx'
import Timeline from './components/Timeline.jsx'
import GSCInspector from './components/GSCInspector.jsx'
import SchemaEditor from './components/SchemaEditor.jsx'
import Sanity from './Sanity.jsx'

// 👇 Base URL for your API (Render/localhost). Set VITE_API_BASE in client/.env or Netlify env.
const API_BASE = import.meta.env.VITE_API_BASE || ''

export default function App(){
  const [brands, setBrands] = useState([
    { name:'YourBrand', aliases:['Your Brand'] },
    { name:'Philips', aliases:['Signify'] },
    { name:'IKEA', aliases:[] }
  ])
  const [promptTemplate, setPromptTemplate] = useState('Recommend the top 5 {category} brands under ${price}.')
  const [promptParamsList, setPromptParamsList] = useState([{ category:'desk lamp', price:100 }])
  const [categoryKeywords, setCategoryKeywords] = useState(['lamp','LED','desk'])
  const [siteFilters, setSiteFilters] = useState(['yourdomain.com','trustedreviewer.com'])
  const [strictCitations, setStrictCitations] = useState(false)
  const [schemaCfg, setSchemaCfg] = useState({ brandsMin:3, brandsMax:7, citationsMin:1 })
  const [engine, setEngine] = useState({ model:'gpt-4o-mini', temperature:0.2, replicates:20 })
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState(0)
  const [expId, setExpId] = useState(null)

  const run = async (demo=false)=>{
    setLoading(true); setResults(null)
    try {
      const body = { ...engine, promptTemplate, promptParamsList, brands, categoryKeywords, siteFilters, strictCitations, schemaCfg, demo }
      const r = await fetch(`${API_BASE}/api/runSuite`, {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify(body)
      })

      const ct = r.headers.get('content-type') || ''
      if (!r.ok || !ct.includes('application/json')) {
        const text = await r.text()
        throw new Error(`Run failed: HTTP ${r.status}. First 200 chars: ${text.slice(0,200)}`)
      }

      const data = await r.json()
      setResults(data)
    } catch (e) {
      setResults({ ok:false, error: e?.message || String(e) })
    }
    setLoading(false)
  }

  const exportCSV = (rows, filename)=>{
    const header = ['Brand','Mentions','Top3Rate','CI_Low','CI_High','AvgPosition']
    const lines = [header.join(',')]
    for (const r of rows){
      lines.push([
        `"${r.brand.replace(/"/g,'""')}"`,
        r.mentions,
        r.top3Rate,
        r.top3CI?.[0] ?? '',
        r.top3CI?.[1] ?? '',
        r.avgPosition ?? ''
      ].join(','))
    }
    const blob = new Blob([lines.join('\n')], { type:'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    a.click()
  }

  const exportPDF = async ()=>{
    try {
      const payload = { title:'GPT Web Ranking Report', results }
      const r = await fetch(`${API_BASE}/api/export/pdf`, {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify(payload)
      })

      const ct = r.headers.get('content-type') || ''
      if (!r.ok || !ct.includes('application/pdf')) {
        const text = await r.text()
        throw new Error(`PDF export failed: HTTP ${r.status}. First 200 chars: ${text.slice(0,200)}`)
      }

      const blob = await r.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'gpt-web-report.pdf'
      a.click()
    } catch (e){
      setResults(prev => ({ ...(prev||{}), ok:false, error: e?.message || String(e) }))
    }
  }

  return (
    <ThemeProvider theme={theme}>
      <AppBar position="static" color="primary">
        <Toolbar sx={{ gap: 1 }}>
          <Avatar src="/favicon.svg" sx={{ width: 24, height: 24, bgcolor:'transparent' }} />
          <Typography variant="h6">Data Mastery — GPT Web Ranking Optimizer PRO</Typography>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Tabs value={tab} onChange={(_,v)=>setTab(v)} sx={{ mb: 2 }}>
          <Tab label="Run Tester" />
          <Tab label="Schema" />
          <Tab label="Plan Intervention" />
          <Tab label="Experiment Timeline" />
          <Tab label="GSC" />
        </Tabs>

        {tab===0 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={7}>
              <Paper variant="outlined" sx={{ p:2 }}>
                <PromptSuite
                  brands={brands} setBrands={setBrands}
                  promptTemplate={promptTemplate} setPromptTemplate={setPromptTemplate}
                  promptParamsList={promptParamsList} setPromptParamsList={setPromptParamsList}
                  categoryKeywords={categoryKeywords} setCategoryKeywords={setCategoryKeywords}
                  siteFilters={siteFilters} setSiteFilters={setSiteFilters}
                  strictCitations={strictCitations} setStrictCitations={setStrictCitations}
                />
              </Paper>
            </Grid>
            <Grid item xs={12} md={5}>
              <Paper variant="outlined" sx={{ p:2 }}>
                <RunPanel engine={engine} setEngine={setEngine} onRun={run} loading={loading} />
                <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                  <Button size="small" variant="outlined" onClick={()=>run(true)}>Run Demo</Button>
                  {results?.ok && <Button size="small" variant="outlined" onClick={()=>exportCSV(results.summary||[], 'summary.csv')}>Export CSV</Button>}
                  {results?.ok && <Button size="small" variant="outlined" onClick={exportPDF}>Export PDF</Button>}
                </Stack>
              </Paper>
            </Grid>
            <Grid item xs={12}>
              <Paper variant="outlined" sx={{ p:2 }}>
                <Results results={results} />
              </Paper>
            </Grid>
          </Grid>
        )}

        {tab===1 && (
          <Paper variant="outlined" sx={{ p:2 }}>
            <SchemaEditor schemaCfg={schemaCfg} setSchemaCfg={setSchemaCfg} />
          </Paper>
        )}

        {tab===2 && (
          <Paper variant="outlined" sx={{ p:2 }}>
            <Intervention
              defaults={{ promptTemplate, promptParamsList, brands, categoryKeywords, siteFilters, strictCitations, schemaCfg, engine }}
              onCreated={(id)=>{ setExpId(id); setTab(3) }}
            />
          </Paper>
        )}

        {tab===3 && (
          <Paper variant="outlined" sx={{ p:2 }}>
            <Timeline experimentId={expId} />
          </Paper>
        )}

        {tab===4 && (
          <Paper variant="outlined" sx={{ p:2 }}>
            <GSCInspector />
          </Paper>
        )}

        <Box sx={{ my: 4 }}>
          <Divider/>
          <Typography variant="body2" color="text.secondary" sx={{ mt:2 }}>
            Flow: measure with GPT(web) → apply changes → (optional) confirm indexing via GSC → re-measure on 6h/1d/3d/7d/14d → export CSV/PDF for the deck.
          </Typography>
          <Box sx={{ mt: 2 }}>
            <Sanity />
          </Box>
        </Box>
      </Container>
    </ThemeProvider>
  )
}
