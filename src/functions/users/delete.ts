import { withAuth } from "@lib/middleware/with-auth";
import { ApiResponse } from "@lib/utils/api-response";
import { UserService } from "@lib/services/user.service";

export const handler = withAuth(async (event) => {
  const id = event.pathParameters?.id;
  if (!id) return ApiResponse.badRequest([{ field: "id", message: "User ID is required" }]);

  await UserService.remove(id);
  return ApiResponse.success({ message: "User deleted" });
});
