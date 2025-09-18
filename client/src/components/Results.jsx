import React from 'react'
import { Typography, Alert, Table, TableHead, TableRow, TableCell, TableBody, Stack } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js'
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

function toPct(x){ return (x*100).toFixed(1) + '%' }

export default function Results({ results }){
  const theme = useTheme()
  if (!results) return <Typography variant="body2" color="text.secondary">No results yet.</Typography>
  if (!results.ok) return <Alert severity="error">Error: {String(results.error||'Unknown')}</Alert>

  const rows = results.summary || []
  const the_labels = rows.map(r=>r.brand)
  const vals = rows.map(r=>Number((r.top3Rate*100).toFixed(2)))

  const datasetColor = theme.palette.primary.main

  return (
    <Stack spacing={3}>
      <Typography variant="h6">Summary (nRuns: {results.nRuns})</Typography>
      <Bar data={{ labels: the_labels, datasets:[{ label:'Top‑3 Rate (%)', data: vals, backgroundColor: datasetColor, borderColor: datasetColor }] }}
           options={{ responsive:true, plugins:{ legend:{ position:'top' }, title:{ display:true, text:'Top‑3 Rate by Brand (GPT web)' } } }} />
      <Table size="small">
        <TableHead><TableRow><TableCell>Brand</TableCell><TableCell align="right">Mentions</TableCell><TableCell align="right">Top‑3 Rate</TableCell><TableCell align="right">95% CI</TableCell><TableCell align="right">Avg Position</TableCell></TableRow></TableHead>
        <TableBody>{rows.map((r,i)=>(
          <TableRow key={i}>
            <TableCell>{r.brand}</TableCell>
            <TableCell align="right">{r.mentions}</TableCell>
            <TableCell align="right">{toPct(r.top3Rate)}</TableCell>
            <TableCell align="right">{toPct(r.top3CI?.[0]||0)} – {toPct(r.top3CI?.[1]||0)}</TableCell>
            <TableCell align="right">{r.avgPosition ? r.avgPosition.toFixed(2) : '—'}</TableCell>
          </TableRow>
        ))}</TableBody>
      </Table>
    </Stack>
  )
}
