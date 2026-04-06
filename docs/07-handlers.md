# Chapter 7: Handlers — The Entry Points

Handlers are the thinnest layer. They have exactly three responsibilities:

1. Parse the incoming request
2. Call the service
3. Return the response

No business logic. No database queries. Just plumbing.

## 7.1 Register Handler

**File: `src/functions/auth/register.ts`**

```typescript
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
```

**How AWS finds this function:**

In `serverless.yml`:
```yaml
register:
  handler: src/functions/auth/register.handler
```

This tells AWS: "In the file `src/functions/auth/register`, call the exported function named `handler`."

**The flow:**

1. `withHandler` connects to the database
2. `JSON.parse(event.body || "{}")` converts the JSON string body into a JavaScript object. `event.body` can be `null` if no body was sent, so `|| "{}"` defaults to an empty object string to avoid `JSON.parse(null)` crashing.
3. `validate(registerSchema, ...)` checks if the body has valid name, email, phoneNumber, and password
4. If validation fails, return 400 with the error details
5. `AuthService.register(parsed.data)` does the actual work
6. Return 201 Created with the result

**What `export const handler = withHandler(async (...) => {...})` means:**

Reading inside out:
- `async (event) => { ... }` — An async arrow function (our actual handler logic)
- `withHandler(...)` — Wraps it with DB connection + error handling
- `export const handler = ...` — Makes the wrapped function available to AWS Lambda under the name `handler`

## 7.2 Login Handler

**File: `src/functions/auth/login.ts`**

```typescript
import { APIGatewayProxyEvent } from "aws-lambda";
import { withHandler } from "@lib/middleware/with-handler";
import { validate } from "@lib/utils/validate";
import { ApiResponse } from "@lib/utils/api-response";
import { loginSchema } from "@lib/schemas/auth.schema";
import { AuthService } from "@lib/services/auth.service";

export const handler = withHandler(async (event: APIGatewayProxyEvent) => {
  const parsed = validate(loginSchema, JSON.parse(event.body || "{}"));
  if (!parsed.success) return ApiResponse.badRequest(parsed.errors);

  const result = await AuthService.login(parsed.data);
  return ApiResponse.success(result);
});
```

Nearly identical to register. Differences:
- Uses `loginSchema` (only email + password, no name or phone)
- Calls `AuthService.login` instead of `register`
- Returns `200 OK` instead of `201 Created`

## 7.3 List Users Handler

**File: `src/functions/users/list.ts`**

```typescript
import { withAuth } from "@lib/middleware/with-auth";
import { ApiResponse } from "@lib/utils/api-response";
import { UserService } from "@lib/services/user.service";

export const handler = withAuth(async (event) => {
  const page = Number(event.queryStringParameters?.page) || 1;
  const limit = Number(event.queryStringParameters?.limit) || 20;

  const result = await UserService.findAll(page, limit);
  return ApiResponse.success(result);
});
```

**Key differences from auth handlers:**

1. Uses `withAuth` instead of `withHandler` — requires a valid JWT token
2. Reads from `queryStringParameters` instead of `body` — for GET requests, data comes in the URL: `GET /users?page=2&limit=10`
3. `Number(...)` converts the string query parameter to a number. If it's not a valid number, `Number(undefined)` returns `NaN`, and `NaN || 1` evaluates to `1` (the default).

## 7.4 Get Single User Handler

**File: `src/functions/users/get.ts`**

```typescript
import { withAuth } from "@lib/middleware/with-auth";
import { ApiResponse } from "@lib/utils/api-response";
import { UserService } from "@lib/services/user.service";

export const handler = withAuth(async (event) => {
  const id = event.pathParameters?.id;
  if (!id) return ApiResponse.badRequest([{ field: "id", message: "User ID is required" }]);

  const user = await UserService.findByUserId(id);
  return ApiResponse.success(user);
});
```

`event.pathParameters?.id` — When the URL is `/users/{id}` and someone calls `GET /users/V1StGXR8_Z5j`, the `{id}` part becomes `event.pathParameters.id = "V1StGXR8_Z5j"`.

## 7.5 Update User Handler

**File: `src/functions/users/update.ts`**

```typescript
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
```

This combines both patterns:
- Path parameter for `id` (which user to update)
- Body for the data to update (validated against `updateUserSchema`)

Since `updateUserSchema` has all fields as `.optional()`, you can send just `{ "name": "New Name" }` without providing email and phone.

## 7.6 Delete User Handler

**File: `src/functions/users/delete.ts`**

```typescript
import { withAuth } from "@lib/middleware/with-auth";
import { ApiResponse } from "@lib/utils/api-response";
import { UserService } from "@lib/services/user.service";

export const handler = withAuth(async (event) => {
  const id = event.pathParameters?.id;
  if (!id) return ApiResponse.badRequest([{ field: "id", message: "User ID is required" }]);

  await UserService.remove(id);
  return ApiResponse.success({ message: "User deleted" });
});
```

The simplest handler. Get the ID, call the service, return a success message.

## The Pattern

Notice every handler follows the same pattern:

```
1. Parse input (body, path params, or query params)
2. Validate if needed
3. Call the service
4. Return the response
```

When you add a new endpoint, you follow this exact same pattern. The handler should never be more than 10-15 lines.
