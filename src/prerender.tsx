import { renderToString } from 'react-dom/server'
import App from './App'
import { LanguageProvider } from './lib/language'

export function render() { return renderToString(<LanguageProvider><App /></LanguageProvider>) }
