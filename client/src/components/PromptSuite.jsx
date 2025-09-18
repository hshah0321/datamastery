import React from 'react'
import { Typography, TextField, Stack, Button, Chip, Box, Grid, Table, TableHead, TableRow, TableCell, TableBody, IconButton, FormControlLabel, Checkbox } from '@mui/material'
import { Add, Delete } from '@mui/icons-material'

export default function PromptSuite({
  brands, setBrands, promptTemplate, setPromptTemplate, promptParamsList, setPromptParamsList,
  categoryKeywords, setCategoryKeywords, siteFilters, setSiteFilters, strictCitations, setStrictCitations
}){
  const [cat, setCat] = React.useState('desk lamp')
  const [price, setPrice] = React.useState(100)
  const [kw, setKw] = React.useState('')
  const [site, setSite] = React.useState('')

  const addVariant = ()=> setPromptParamsList(prev=>[...prev, { category:cat, price }])
  const addBrand = ()=> setBrands(prev=>[...prev, { name:'New Brand', aliases:[] }])
  const updBrand = (i, val)=>{ const c = brands.slice(); c[i].name = val; setBrands(c) }
  const addAlias = (i)=>{ const c=brands.slice(); c[i].aliases = c[i].aliases||[]; c[i].aliases.push('alias'); setBrands(c) }
  const updAlias = (bi, ai, val)=>{ const c=brands.slice(); c[bi].aliases[ai]=val; setBrands(c) }
  const delAlias = (bi, ai)=>{ const c=brands.slice(); c[bi].aliases.splice(ai,1); setBrands(c) }
  const delBrand = (i)=>{ const c=brands.slice(); c.splice(i,1); setBrands(c) }

  const addKw = ()=>{ if (kw && !categoryKeywords.includes(kw)) { setCategoryKeywords([...categoryKeywords, kw]); setKw('') } }
  const delKw = (x)=> setCategoryKeywords(categoryKeywords.filter(k=>k!==x))

  const addSite = ()=>{ if (site && !siteFilters.includes(site)) { setSiteFilters([...siteFilters, site]); setSite('') } }
  const delSite = (s)=> setSiteFilters(siteFilters.filter(x=>x!==s))

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Prompt Suite</Typography>
      <TextField label="Prompt Template" value={promptTemplate} onChange={e=>setPromptTemplate(e.target.value)} helperText="Use {category} and {price}" fullWidth/>
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={6}><TextField label="Category" value={cat} onChange={e=>setCat(e.target.value)} fullWidth/></Grid>
        <Grid item xs={6}><TextField type="number" label="Max Price" value={price} onChange={e=>setPrice(Number(e.target.value))} fullWidth/></Grid>
        <Grid item xs={12}><Button startIcon={<Add/>} onClick={addVariant} variant="contained">Add Variant</Button></Grid>
      </Grid>

      <Typography variant="subtitle1">Variants</Typography>
      <Table size="small"><TableHead><TableRow><TableCell>Category</TableCell><TableCell>Price</TableCell></TableRow></TableHead>
        <TableBody>{promptParamsList.map((p,i)=>(<TableRow key={i}><TableCell>{p.category}</TableCell><TableCell>${p.price}</TableCell></TableRow>))}</TableBody></Table>

      <Typography variant="h6">Category hints</Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField label="Add keyword" value={kw} onChange={e=>setKw(e.target.value)}/>
        <Button onClick={addKw} variant="outlined">Add</Button>
      </Stack>
      <Box sx={{ mt:1 }}>{categoryKeywords.map((k,i)=>(<Chip key={i} label={k} onDelete={()=>delKw(k)} sx={{ mr:1, mb:1 }}/>))}</Box>

      <Typography variant="h6">Site filters</Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField label="Add domain (ex: yourdomain.com)" value={site} onChange={e=>setSite(e.target.value)}/>
        <Button onClick={addSite} variant="outlined">Add</Button>
      </Stack>
      <Box sx={{ mt:1 }}>{siteFilters.map((s,i)=>(<Chip key={i} label={s} onDelete={()=>delSite(s)} sx={{ mr:1, mb:1 }}/>))}</Box>
      <FormControlLabel control={<Checkbox checked={strictCitations} onChange={e=>setStrictCitations(e.target.checked)} />} label="Strict: Limit citations to these domains" />

      <Typography variant="h6">Brands & aliases</Typography>
      {brands.map((b,i)=>(
        <Box key={i} sx={{ border:'1px dashed #ddd', p:1.5, mb:1, borderRadius:1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField label="Brand" value={b.name} onChange={e=>updBrand(i,e.target.value)} />
            <Button color="error" onClick={()=>delBrand(i)}>Delete</Button>
            <Button size="small" onClick={()=>addAlias(i)}>+ alias</Button>
          </Stack>
          <Box sx={{ mt:1 }}>{(b.aliases||[]).map((a,ai)=>(
            <Chip key={ai} label={<input style={{ border:'none', outline:'none', background:'transparent', width: Math.max(60, a.length*8) }} value={a} onChange={e=>updAlias(i,ai,e.target.value)} />} onDelete={()=>delAlias(i,ai)} sx={{ mr:1, mb:1 }}/>
          ))}</Box>
        </Box>
      ))}
      <Button variant="outlined" onClick={addBrand}>Add Brand</Button>
    </Stack>
  )
}
