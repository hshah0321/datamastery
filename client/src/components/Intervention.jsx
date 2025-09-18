import React from 'react'
import { Stack, TextField, Button, Typography, Alert, Checkbox, FormControlLabel } from '@mui/material'

export default function Intervention({ defaults={}, onCreated=()=>{} }){
  const [state, setState] = React.useState({
    name: 'GPT Web Uplift',
    brand: defaults?.brands?.[0]?.name || 'YourBrand',
    promptTemplate: defaults?.promptTemplate || 'Recommend the top 5 {category} brands under ${price}.',
    promptParamsList: defaults?.promptParamsList || [{ category:'desk lamp', price:100 }],
    brands: defaults?.brands || [{ name:'YourBrand', aliases:['Your Brand'] }, { name:'Philips', aliases:['Signify'] }, { name:'IKEA', aliases:[] }],
    categoryKeywords: defaults?.categoryKeywords || ['lamp','LED'],
    siteFilters: defaults?.siteFilters || ['yourdomain.com','trustedreviewer.com'],
    strictCitations: !!defaults?.strictCitations,
    schemaCfg: defaults?.schemaCfg || { brandsMin:3, brandsMax:7, citationsMin:1 },
    model: defaults?.engine?.model || 'gpt-4o-mini',
    temperature: defaults?.engine?.temperature ?? 0.2,
    replicates: defaults?.engine?.replicates ?? 20,
    notes: 'Added JSON‑LD and comparison page.',
    demo: true
  })
  const [resp, setResp] = React.useState(null)
  const [loading, setLoading] = React.useState(false)

  const create = async ()=>{
    setLoading(true); setResp(null)
    try{
      const r = await fetch('/api/interventions/create', {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify(state)
      })
      const data = await r.json()
      setResp(data)
      if (data?.ok && data?.id){ onCreated(data.id) }
    }catch(e){
      setResp({ ok:false, error: String(e) })
    }
    setLoading(false)
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Plan an Intervention</Typography>
      <TextField label="Experiment name" value={state.name} onChange={e=>setState({ ...state, name:e.target.value })}/>
      <TextField label="Brand" value={state.brand} onChange={e=>setState({ ...state, brand:e.target.value })}/>
      <TextField label="Replicates" type="number" value={state.replicates} onChange={e=>setState({ ...state, replicates:Number(e.target.value) })}/>
      <FormControlLabel control={<Checkbox checked={state.demo} onChange={e=>setState({ ...state, demo:e.target.checked })} />} label="Demo mode (instant synthetic timeline)" />
      <Button variant="contained" onClick={create} disabled={loading}>{loading ? 'Creating…' : 'Create & Schedule'}</Button>
      {resp && (resp.ok ? <Alert severity="success">Created: {resp.id}</Alert> : <Alert severity="error">Error: {String(resp.error||'Unknown')}</Alert>)}
    </Stack>
  )
}
