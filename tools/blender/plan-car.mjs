// Queries a local model for a reviewable plan; never executes generated code.
const [car, model = 'qwen2.5-coder:7b'] = process.argv.slice(2)
if (!car || car.length > 200) {
  console.error('Usage: node tools/blender/plan-car.mjs "2016 Ford Mustang GT" [model]')
  process.exit(1)
}
const prompt = `Prepare a Blender modeling and animation plan for ${car} in ModMyCar.
Use at most 450 words. This is a visual approximation, not engineering CAD.
Do not invent dimensions, source URLs, licenses, part compatibility or performance figures.
List reference images and measurements we must obtain first. Identify distinctive body shapes.
Give six ordered modeling stages with Blender operations, separate objects for body,
glass, four wheels, exhaust and aero, and one shared editable paint material.
Use meters, Z up, and document which direction the car faces.
Finish with a 120-frame camera orbit plan, lighting setup, and front/side/rear QA checks.
If starting from an existing asset, inspect its license and object structure first.
Output instructions only; no Python, shell commands, package installation or downloads.`
try {
  const response = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: true,
      messages: [{ role: 'user', content: prompt }],
      options: { temperature: 0.2, num_predict: 800 },
    }),
    signal: AbortSignal.timeout(240000),
  })
  if (!response.ok) throw new Error(`Ollama returned ${response.status}: ${await response.text()}`)
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  let done = false
  function print(line) {
    if (!line.trim()) return
    const chunk = JSON.parse(line)
    if (chunk.error) throw new Error(chunk.error)
    if (chunk.message?.content) process.stdout.write(chunk.message.content)
    if (chunk.done) {
      done = true
      if (chunk.done_reason === 'length') process.stderr.write('\nWarning: plan reached token limit; review for incompleteness.\n')
    }
  }
  while (true) {
    const chunk = await reader.read()
    if (chunk.done) break
    pending += chunk.value
    const lines = pending.split('\n')
    pending = lines.pop()
    lines.forEach(print)
  }
  print(pending)
  if (!done) throw new Error('Ollama stream ended before completion.')
  process.stdout.write('\n')
} catch (error) {
  console.error(`Could not finish car plan: ${error.message}`)
  process.exitCode = 1
}
