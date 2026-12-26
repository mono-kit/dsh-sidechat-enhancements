/** Deterministic local OpenAI-compatible model used only by compatibility scenarios. */
import http from 'node:http'

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function textOf(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map(part => typeof part === 'string' ? part : (part?.text ?? '')).join('')
  }
  return ''
}

function titleFor(text) {
  if (text.includes('[MOCK:SLOW]')) return 'Long running task'
  if (text.includes('[MOCK:QUESTION]')) return 'Needs an answer'
  if (text.includes('[MOCK:APPROVAL]')) return 'Approval requested'
  if (text.includes('[MOCK:UNREAD]')) return 'Unread reply'
  return 'Activity lab'
}

function chunk(model, delta, finish = null) {
  return {
    id: 'chatcmpl-dsh-compat',
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  }
}

function send(res, data) { res.write(`data: ${JSON.stringify(data)}\n\n`) }

async function streamText(res, body, text, options = {}) {
  const model = body.model ?? 'dsh-compat-chat'
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  })
  send(res, chunk(model, { role: 'assistant', content: '' }))
  if (options.slowMs) {
    const parts = ['Working', ' on', ' a', ' deterministic', ' mock', ' long-running',
      ' task', '…', ' still', ' running', '…', ' almost', ' done', '…']
    const step = options.slowMs / parts.length
    for (const part of parts) {
      await sleep(step)
      send(res, chunk(model, { content: part }))
    }
  } else {
    for (const part of text.match(/.{1,24}/gs) ?? []) {
      await sleep(options.chunkMs ?? 30)
      send(res, chunk(model, { content: part }))
    }
  }
  send(res, chunk(model, {}, 'stop'))
  send(res, {
    id: 'chatcmpl-dsh-compat',
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [],
    usage: { prompt_tokens: 20, completion_tokens: 20, total_tokens: 40 },
  })
  res.write('data: [DONE]\n\n')
  res.end()
}

async function streamToolCall(res, body, name, args) {
  const model = body.model ?? 'dsh-compat-chat'
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  })
  const id = `call_dsh_compat_${Date.now()}`
  send(res, chunk(model, {
    role: 'assistant',
    content: null,
    tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: '' } }],
  }))
  await sleep(80)
  send(res, chunk(model, {
    tool_calls: [{ index: 0, id, type: 'function', function: { name, arguments: JSON.stringify(args) } }],
  }))
  send(res, chunk(model, {}, 'tool_calls'))
  send(res, {
    id: 'chatcmpl-dsh-compat',
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [],
    usage: { prompt_tokens: 20, completion_tokens: 20, total_tokens: 40 },
  })
  res.write('data: [DONE]\n\n')
  res.end()
}

/**
 * Start the local mock provider on an ephemeral loopback port.
 * @param options.slowMs duration of a `[MOCK:SLOW]` response.
 * @returns provider URL, captured requests, and a close function.
 */
export async function startMockLlm({ slowMs = 7000 } = {}) {
  const requests = []
  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/v1/models') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({
        object: 'list',
        data: [{ id: 'dsh-compat-chat', object: 'model', created: 0, owned_by: 'local-mock' }],
      }))
      return
    }
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
      res.writeHead(404)
      res.end('not found')
      return
    }
    let raw = ''
    for await (const part of req) raw += part
    let body
    try { body = JSON.parse(raw) } catch {
      res.writeHead(400)
      res.end('bad json')
      return
    }
    const messages = body.messages ?? []
    const last = messages.at(-1)
    const lastUser = [...messages].reverse().find(message => message.role === 'user')
    const userText = textOf(lastUser?.content)
    const allUserText = messages
      .filter(message => message.role === 'user')
      .map(message => textOf(message.content))
      .join('\n')
    const markerMatches = [...allUserText.matchAll(/\[MOCK:(SLOW|QUESTION|APPROVAL|UNREAD)\]/g)]
    const marker = markerMatches.length > 0
      ? `[MOCK:${markerMatches[markerMatches.length - 1][1]}]`
      : ''
    const systemText = messages
      .filter(message => message.role === 'system' || message.role === 'developer')
      .map(message => textOf(message.content))
      .join('\n')
    const hasTools = (body.tools ?? []).length > 0
    requests.push({
      time: new Date().toISOString(),
      model: body.model,
      marker,
      toolCount: (body.tools ?? []).length,
      lastRole: last?.role,
      userTail: userText.slice(-160),
    })

    if (last?.role === 'tool') {
      await streamText(res, body, 'Thanks — the mock tool result was received and this run is complete.')
      return
    }
    if (!hasTools && /title/iu.test(systemText)
      && /(generate|create|write|summarize|concise|short)/iu.test(systemText)) {
      await streamText(res, body, titleFor(marker || userText), { chunkMs: 20 })
      return
    }
    if (marker === '[MOCK:SLOW]') {
      await streamText(res, body, 'Running a deterministic mock task', { slowMs })
      return
    }
    if (marker === '[MOCK:QUESTION]') {
      await streamToolCall(res, body, 'ask_user_question', {
        questions: [{
          id: 'compat-matrix-question',
          header: 'Compatibility scenario',
          question: 'Compatibility scenario needs an answer before it continues. Which option should it use?',
          options: [
            { label: 'Continue (Recommended)', description: 'Continue the mock run.' },
            { label: 'Stop', description: 'Stop the mock run.' },
          ],
        }],
      })
      return
    }
    if (marker === '[MOCK:APPROVAL]') {
      await streamToolCall(res, body, 'bash', {
        description: 'Probe approval with a harmless outside-workspace write',
        command: "printf 'compat matrix approval probe\\n' > /tmp/dsh-compat-approval-probe.txt",
      })
      return
    }
    if (marker === '[MOCK:UNREAD]') {
      await streamText(res, body, 'This mock reply is complete. It should appear as an unread green dot when its sidechat is closed.', { chunkMs: 20 })
      return
    }
    await streamText(res, body, 'Mock reply complete. This DSH compatibility instance is using a deterministic local model.')
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('mock provider did not bind a TCP port')
  return {
    url: `http://127.0.0.1:${address.port}/v1`,
    requests,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}
