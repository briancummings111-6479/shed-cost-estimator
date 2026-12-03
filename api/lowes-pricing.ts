import { handleLowesPricingRequest } from '../src/lib/lowesPricingServer.js';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const result = await handleLowesPricingRequest(body);
  return Response.json(result.body, { status: result.status });
}
