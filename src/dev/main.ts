import { installChromeShim } from './chrome-shim'

installChromeShim()

// Imported dynamically so the shim is in place before the content script boots.
void import('../content/index')
