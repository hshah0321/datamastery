import React from 'react'
import { Stack, Typography, TextField } from '@mui/material'

export default function SchemaEditor({ schemaCfg, setSchemaCfg }){
  const onNum = (k)=>(e)=> setSchemaCfg({ ...schemaCfg, [k]: Number(e.target.value) })
  return (
    <Stack spacing={2}>
      <Typography variant="h6">Output Schema</Typography>
      <TextField type="number" label="Min brands" value={schemaCfg.brandsMin} onChange={onNum('brandsMin')} />
      <TextField type="number" label="Max brands" value={schemaCfg.brandsMax} onChange={onNum('brandsMax')} />
      <TextField type="number" label="Min citations" value={schemaCfg.citationsMin} onChange={onNum('citationsMin')} />
    </Stack>
  )
}
