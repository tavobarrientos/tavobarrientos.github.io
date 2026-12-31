// Each terminal view has room for two context lines and a five-line patch.
// Keep the examples short enough for the monitor's perspective and cursor.
export const tasks = [
  {
    prompt: 'Give the agent a memory',
    file: 'Memory.cs',
    flow: 'memory',
    code: [
      'var chat = await store',
      '    .LoadAsync(session);',
      'chat.Add(input);',
      'var reply = await bot.Ask(chat);',
      'chat.Add(reply);',
      'await store.SaveAsync(chat);',
      'return reply;'
    ]
  },
  {
    prompt: 'Connect both agents in C#',
    file: 'Flow.cs',
    flow: 'review',
    code: [
      'var dev = new Agent("Coder");',
      'var qa = new Agent("Review");',
      'var patch = await dev',
      '    .RunAsync(task);',
      'var review = await qa',
      '    .RunAsync(patch);',
      'return review;'
    ]
  },
  {
    prompt: 'Pick a model for each task',
    file: 'Router.cs',
    flow: 'router',
    code: [
      'var fast = models["mini"];',
      'var deep = models["large"];',
      'var model = task.IsComplex',
      '    ? deep',
      '    : fast;',
      'return await model',
      '    .RunAsync(task);'
    ]
  },
  {
    prompt: 'Find related memories',
    file: 'Graph.cs',
    flow: 'graph',
    code: [
      'var node = graph.Get(topic);',
      'var links = node.Links;',
      'return links',
      '    .OrderByDescending(',
      '        x => x.Weight)',
      '    .Take(3)',
      '    .Select(x => x.Target);'
    ]
  },
  {
    prompt: 'Decode a Game Boy pixel',
    file: 'Tiles.cs',
    flow: 'tiles',
    code: [
      'var lo = vram[addr];',
      'var hi = vram[addr + 1];',
      'int bit = 7 - x;',
      'int a = (lo >> bit) & 1;',
      'int b = (hi >> bit) & 1;',
      'int color = (b << 1) | a;',
      'return palette[color];'
    ]
  },
  {
    prompt: 'Stream the agent response',
    file: 'Stream.cs',
    flow: 'stream',
    code: [
      'var feed = bot.Stream(input);',
      'var text = new StringBuilder();',
      'await foreach (var part in feed)',
      '{',
      '    text.Append(part);',
      '    Console.Write(part);',
      '}'
    ]
  },
  {
    prompt: 'Search docs before replying',
    file: 'Search.cs',
    flow: 'search',
    code: [
      'var query = request.Text;',
      'var index = docs.Index;',
      'var hits = await index',
      '    .SearchAsync(query, 3);',
      'var context = Join(hits);',
      'return await bot',
      '    .AskAsync(query, context);'
    ]
  },
  {
    prompt: 'Cache model responses',
    file: 'Cache.cs',
    flow: 'cache',
    code: [
      'var key = query.Trim();',
      'var hit = cache.Get(key);',
      'if (hit is not null)',
      '    return hit;',
      'var reply = await bot.Ask(key);',
      'cache.Set(key, reply);',
      'return reply;'
    ]
  },
  {
    prompt: 'Set a timeout for tools',
    file: 'Timeout.cs',
    flow: 'timeout',
    code: [
      'var limit = TimeSpan',
      '    .FromSeconds(10);',
      'using var cts = new',
      '    CancellationTokenSource(',
      '        limit);',
      'return await tool.RunAsync(',
      '    args, cts.Token);'
    ]
  }
]

// The first task matches the static Astro render. Draw without replacement
// and exclude the last task on the first draw of the next round.
export function* taskSequence(){
  let current=tasks[0]
  let remaining=tasks.slice(1)
  yield current
  while(true){
    if(!remaining.length)remaining=tasks.slice()
    const choices=remaining.filter(task=>task!==current)
    current=choices[Math.floor(Math.random()*choices.length)]
    remaining.splice(remaining.indexOf(current),1)
    yield current
  }
}

// Share syntax colours between the static fallback and the animated SVG.
export function tokenize(line){
  return line.split(/("[^"]+"|\b(?:var|new|int|await|return|foreach|in|using|if|is|not|null|Agent|StringBuilder|CancellationTokenSource|TimeSpan|Console|\d+|[A-Za-z]+(?=\())\b)/)
    .filter(Boolean).map(word=>{
      const fill=/^["0-9]/.test(word)?'#ffc193':
        /^(var|new|int|null)$/.test(word)?'#8ebbff':
        /^(await|return|foreach|in|using|if|is|not)$/.test(word)?'#efa9ff':
        /^(Agent|StringBuilder|CancellationTokenSource|TimeSpan|Console)$/.test(word)?'#73ead6':
        /^[A-Za-z]+$/.test(word)?'#9de8ff':'#dae6ff'
      return {word,fill}
    })
}
