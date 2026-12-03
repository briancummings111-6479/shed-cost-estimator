import { getHealthPayload } from '../src/lib/lowesPricingServer.js';

export function GET() {
  return Response.json(getHealthPayload(), { status: 200 });
}
