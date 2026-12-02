import { getGuestPublic } from '@/lib/guest'
import { handler, json } from '@/lib/http'

// Public: knowing the token is the authorization. Returns only that one guest.
export const GET = handler<RouteContext<'/api/guest/[token]'>>('public', async (_req, _s, ctx) => {
  const { token } = await ctx.params
  return json(await getGuestPublic(token))
})
