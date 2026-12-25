// On a Worker route, fetch(request) goes to the origin behind the address: the Pi's tunnel.
export default {
  async fetch(request, env) {
    try {
      const pi = await fetch(request.clone(), { signal: AbortSignal.timeout(4000) })
      // A 404 also falls through, so a half-updated Pi can't break the page
      if (pi.status < 400) return pi
    } catch { /* the Pi is unreachable or too slow */ }
    const backup = await env.ASSETS.fetch(request)
    const response = new Response(backup.body, backup)
    response.headers.set('x-served-by', 'cloudflare-backup')
    return response
  },
}
