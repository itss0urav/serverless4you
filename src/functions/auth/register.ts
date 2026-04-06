import { APIGatewayProxyEvent } from "aws-lambda";
import { withHandler } from "@lib/middleware/with-handler";
import { validate } from "@lib/utils/validate";
import { ApiResponse } from "@lib/utils/api-response";
import { registerSchema } from "@lib/schemas/auth.schema";
import { AuthService } from "@lib/services/auth.service";

export const handler = withHandler(async (event: APIGatewayProxyEvent) => {
  const parsed = validate(registerSchema, JSON.parse(event.body || "{}"));
  if (!parsed.success) return ApiResponse.badRequest(parsed.errors);

  const result = await AuthService.register(parsed.data);
  return ApiResponse.created(result);
});
