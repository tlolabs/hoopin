import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {extname,resolve} from 'node:path'

const path = resolve('dist/web')
await stat(path+'/index.html').catch(() => { throw Error('Run npm run build before starting the server.') })
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png',
  '.ico':'image/x-icon','.svg':'image/svg+xml','.gz':'application/gzip','.txt':'text/plain; charset=utf-8'}
const server = createServer(async (request, response) => {
  const url = new URL(request.url,'http://127.0.0.1')
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
  const type = types[extname(file)]
  if (type && /^[\w.-]+$/.test(file) && ['GET','HEAD'].includes(request.method)) {
    const data = await readFile(path+'/'+file).catch(() => null)
    if (data) {
      response.writeHead(200,{'Content-Type':type,'Content-Length':data.length,'Cache-Control':'no-cache'})
      response.end(request.method === 'HEAD' ? undefined : data)
      return
    }
  }
  response.writeHead(404)
  response.end('Not found')
})
server.listen(Number(process.env.PORT || 5173),'127.0.0.1',() => {
  console.log('Hoopin’ v2 · http://127.0.0.1:'+server.address().port+'/')
})
