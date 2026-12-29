import { jsonSuccess } from "@/lib/api-response";

export async function GET() {
  return jsonSuccess({
    emailPassword: true,
  });
}
