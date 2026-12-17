// Read-only add-on probe: no modeling code is executed.
import net from 'node:net'
const socket = net.createConnection({ host: '127.0.0.1', port: 9876 })
let buffer = ''
socket.setTimeout(5000)
socket.on('connect', () => socket.write(JSON.stringify({ type: 'get_scene_info', params: {} })))
socket.on('data', chunk => {
  buffer += chunk.toString()
  if (buffer.length > 2_000_000) { socket.destroy(new Error('Response too large')); return }
  let response
  try { response = JSON.parse(buffer) } catch { return }
  console.log(JSON.stringify(response, null, 2))
  if (response.status !== 'success') process.exitCode = 1
  socket.end()
})
socket.on('timeout', () => socket.destroy(new Error('Blender did not respond within five seconds.')))
socket.on('error', error => { console.error(`Blender connection unavailable: ${error.message}`); process.exitCode = 1 })
socket.on('end', () => {
  try { JSON.parse(buffer) } catch { console.error('Incomplete Blender response.'); process.exitCode = 1 }
})
