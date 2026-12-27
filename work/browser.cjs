// Prefer a caller-specified executable, then local Chrome, then Playwright's Chromium.
const systemChrome='C:/Program Files/Google/Chrome/Application/chrome.exe'
module.exports=process.env.CHROME_PATH||(require('node:fs').existsSync(systemChrome)?systemChrome:undefined)
