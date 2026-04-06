import { withAuth } from "@lib/middleware/with-auth";
import { validate } from "@lib/utils/validate";
import { ApiResponse } from "@lib/utils/api-response";
import { updateUserSchema } from "@lib/schemas/user.schema";
import { UserService } from "@lib/services/user.service";

export const handler = withAuth(async (event) => {
  const id = event.pathParameters?.id;
  if (!id) return ApiResponse.badRequest([{ field: "id", message: "User ID is required" }]);

  const parsed = validate(updateUserSchema, JSON.parse(event.body || "{}"));
  if (!parsed.success) return ApiResponse.badRequest(parsed.errors);

  const user = await UserService.update(id, parsed.data);
  return ApiResponse.success(user);
});
