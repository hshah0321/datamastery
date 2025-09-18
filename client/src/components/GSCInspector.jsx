import React from 'react'
import { Stack, Typography, TextField, Button, Alert } from '@mui/material'

export default function GSCInspector(){
  const [token, setToken] = React.useState('')
  const [site, setSite] = React.useState('https://yourdomain.com')
  const [url, setUrl] = React.useState('https://yourdomain.com/new-page')
  const [resp, setResp] = React.useState(null)

  const sites = async ()=>{
    setResp(null)
    const r = await fetch('/api/gsc/sites', { headers:{ 'x-gsc-token': token } })
    setResp(await r.json())
  }
  const inspect = async ()=>{
    setResp(null)
    const r = await fetch('/api/gsc/inspect', { method:'POST', headers:{ 'x-gsc-token': token, 'Content-Type':'application/json' }, body: JSON.stringify({ siteUrl: site, url }) })
    setResp(await r.json())
  }
  const submitSitemap = async ()=>{
    setResp(null)
    const r = await fetch('/api/gsc/sitemaps/submit', { method:'POST', headers:{ 'x-gsc-token': token, 'Content-Type':'application/json' }, body: JSON.stringify({ siteUrl: site, sitemapUrl: `${site}/sitemap.xml` }) })
    setResp(await r.json())
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Google Search Console</Typography>
      <TextField label="OAuth access token" value={token} onChange={e=>setToken(e.target.value)} fullWidth/>
      <TextField label="Site URL" value={site} onChange={e=>setSite(e.target.value)} fullWidth/>
      <TextField label="Inspect URL" value={url} onChange={e=>setUrl(e.target.value)} fullWidth/>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={sites}>List Sites</Button>
        <Button variant="outlined" onClick={inspect}>Inspect URL</Button>
        <Button variant="outlined" onClick={submitSitemap}>Submit Sitemap</Button>
      </Stack>
      {resp && (resp.ok ? <Alert severity="success">OK — check console for details</Alert> : <Alert severity="error">Error: {String(resp.error||'Unknown')}</Alert>)}
      {resp && <pre style={{ whiteSpace:'pre-wrap', background:'#f5f5f5', padding:8, borderRadius:6, fontSize:12 }}>{JSON.stringify(resp, null, 2)}</pre>}
    </Stack>
  )
}
