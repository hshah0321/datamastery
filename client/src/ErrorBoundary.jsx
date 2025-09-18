import React from 'react'
import { Box, Paper, Typography, Stack, Button } from '@mui/material'

export default class ErrorBoundary extends React.Component {
  constructor(props){ super(props); this.state = { hasError: false, error: null, info: null } }
  static getDerivedStateFromError(error){ return { hasError: true, error } }
  componentDidCatch(error, info){ this.setState({ info }) }

  render(){
    if (this.state.hasError){
      return (
        <Box sx={{ p: 3 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Something went wrong.</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace:'pre-wrap' }}>
              {String(this.state.error || '')}
            </Typography>
            {this.state.info?.componentStack && (
              <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display:'block', whiteSpace:'pre-wrap' }}>
                {this.state.info.componentStack}
              </Typography>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button variant="contained" onClick={()=>location.reload()}>Reload</Button>
            </Stack>
          </Paper>
        </Box>
      )
    }
    return this.props.children
  }
}
