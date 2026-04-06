import { withAuth } from "@lib/middleware/with-auth";
import { ApiResponse } from "@lib/utils/api-response";
import { UserService } from "@lib/services/user.service";

export const handler = withAuth(async (event) => {
  const page = Number(event.queryStringParameters?.page) || 1;
  const limit = Number(event.queryStringParameters?.limit) || 20;

  const result = await UserService.findAll(page, limit);
  return ApiResponse.success(result);
});
