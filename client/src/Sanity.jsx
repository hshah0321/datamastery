import React from 'react'
import { Alert, Stack, Typography, Button } from '@mui/material'

export default function Sanity(){
  const [health, setHealth] = React.useState(null)
  const check = async ()=>{
    try{
      const r = await fetch('/api/health')
      const data = await r.json()
      setHealth(data)
    }catch(e){
      setHealth({ ok:false, error: String(e) })
    }
  }
  return (
    <Stack spacing={1}>
      <Alert severity="info">If you see this, React/Vite rendered correctly.</Alert>
      <Typography variant="body2" color="text.secondary">Use the button below to ping the server.</Typography>
      <Button variant="outlined" onClick={check}>Ping /api/health</Button>
      {health && <Typography variant="caption" color="text.secondary">Response: {JSON.stringify(health)}</Typography>}
    </Stack>
  )
}
