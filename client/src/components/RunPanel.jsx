import React from 'react'
import { Stack, Typography, TextField, Slider, Button, LinearProgress, MenuItem } from '@mui/material'

const MODELS = ['gpt-4o-mini','gpt-4o']

export default function RunPanel({ engine, setEngine, onRun, loading }){
  return (
    <Stack spacing={2}>
      <Typography variant="h6">GPT Web Settings</Typography>
      <TextField select label="Model" value={engine.model} onChange={e=>setEngine({ ...engine, model:e.target.value })}>
        {MODELS.map(m=>(<MenuItem key={m} value={m}>{m}</MenuItem>))}
      </TextField>
      <TextField type="number" label="Replicates" value={engine.replicates} onChange={e=>setEngine({ ...engine, replicates:Number(e.target.value) })} helperText="10–30 is a good start"/>
      <Typography variant="body2">Temperature: {engine.temperature}</Typography>
      <Slider min={0} max={1} step={0.05} value={engine.temperature} onChange={(_,v)=>setEngine({ ...engine, temperature:v })} />
      <Stack direction="row" spacing={1}>
        <Button variant="contained" disabled={loading} onClick={()=>onRun(false)}>{loading ? 'Running…' : 'Run Live (GPT web)'}</Button>
        <Button variant="outlined" disabled={loading} onClick={()=>onRun(true)}>Run Demo</Button>
      </Stack>
      {loading && <LinearProgress/>}
    </Stack>
  )
}
