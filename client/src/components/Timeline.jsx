import React from 'react'
import { Stack, Typography, Alert, Table, TableHead, TableRow, TableCell, TableBody, TextField, Button } from '@mui/material'

export default function Timeline({ experimentId }){
  const [id, setId] = React.useState(experimentId || '')
  const [exp, setExp] = React.useState(null)
  const [error, setError] = React.useState(null)

  const load = async ()=>{
    setError(null); setExp(null)
    try{
      const r = await fetch(`/api/experiments/${id}`)
      const data = await r.json()
      if (!data.ok) throw new Error(data.error || 'Load error')
      setExp(data.experiment)
    }catch(e){ setError(String(e)) }
  }

  React.useEffect(()=>{ if (experimentId){ setId(experimentId); } }, [experimentId])

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Experiment Timeline</Typography>
      <Stack direction="row" spacing={1}>
        <TextField label="Experiment ID" value={id} onChange={e=>setId(e.target.value)} fullWidth/>
        <Button variant="contained" onClick={load}>Load</Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!exp && <Typography variant="body2" color="text.secondary">Enter an ID and click Load. (Create one in the Plan tab first.)</Typography>}
      {exp && (
        <>
          <Typography variant="body2" color="text.secondary">
            {exp.name} — {new Date(exp.createdAt).toLocaleString()} — Status: {exp.status}
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Slot</TableCell><TableCell>Engine</TableCell><TableCell>Top‑3 (Your Brand)</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {(exp.runs || []).map((r,i)=>(
                <TableRow key={i}>
                  <TableCell>{r.slot}</TableCell>
                  <TableCell>{r.engine}</TableCell>
                  <TableCell>{(r.result?.summary?.[0]?.top3Rate*100).toFixed(1)}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </Stack>
  )
}
