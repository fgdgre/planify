const ROOT = '/home/deno/functions'

Deno.serve(async (request: Request) => {
  const name = new URL(request.url).pathname.split('/')[1] ?? ''
  if (!/^[a-z][a-z0-9-]*$/.test(name)) return new Response('Not found', { status: 404 })

  try {
    await Deno.stat(`${ROOT}/${name}/index.ts`)
  } catch {
    return new Response('Not found', { status: 404 })
  }

  try {
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: `${ROOT}/${name}`,
      importMapPath: `${ROOT}/${name}/deno.json`,
      memoryLimitMb: 256,
      workerTimeoutMs: 150_000,
      noModuleCache: false,
      envVars: Object.entries(Deno.env.toObject()),
    })
    return await worker.fetch(request)
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'function_failed' }, { status: 500 })
  }
})
