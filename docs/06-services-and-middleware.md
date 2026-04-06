# Chapter 6: Services and Middleware

## 6.1 Auth Service

**File: `src/lib/services/auth.service.ts`**

```typescript
import bcrypt from "bcryptjs";
import { UserModel } from "@lib/db/models/user.model";
import { JwtService } from "@lib/utils/jwt";
import { ServiceError } from "@lib/errors/service-error";
import { RegisterInput, LoginInput } from "@lib/schemas/auth.schema";

export class AuthService {
  static async register(input: RegisterInput) {
    const existing = await UserModel.findOne({ email: input.email });
    if (existing) throw new ServiceError(409, "Email already exists");

    const hashedPassword = await bcrypt.hash(input.password, 10);
    const user = await UserModel.create({ ...input, password: hashedPassword });

    return { token: JwtService.sign(user.userId), user: user.toJSON() };
  }

  static async login(input: LoginInput) {
    const user = await UserModel.findOne({ email: input.email }).select("+password");
    if (!user) throw new ServiceError(401, "Invalid credentials");

    const valid = await bcrypt.compare(input.password, user.password);
    if (!valid) throw new ServiceError(401, "Invalid credentials");

    return { token: JwtService.sign(user.userId), user: user.toJSON() };
  }
}
```

### register() — step by step

**Step 1: Check for duplicate email**
```typescript
const existing = await UserModel.findOne({ email: input.email });
if (existing) throw new ServiceError(409, "Email already exists");
```
`findOne({ email: input.email })` asks MongoDB: "find me ONE document where the email field matches." If found, someone already registered with that email → throw a 409 Conflict.

**Step 2: Hash the password**
```typescript
const hashedPassword = await bcrypt.hash(input.password, 10);
```
`bcrypt.hash("mypassword", 10)` does two things:
1. Generates a random "salt" (random characters mixed into the hash, so two identical passwords produce different hashes)
2. Runs the hashing algorithm 2^10 = 1024 times (the `10` is called "salt rounds" — higher = slower but more secure)

Result: `"$2a$10$N9qo8uLOickgx2ZMRZoMye..."` — a 60-character string that cannot be reversed.

`bcrypt.hash()` is async because it's CPU-intensive. Running it asynchronously prevents it from blocking other requests.

**Step 3: Create the user**
```typescript
const user = await UserModel.create({ ...input, password: hashedPassword });
```
`{ ...input, password: hashedPassword }` — The `...` is the **spread operator**. It copies all fields from `input` (name, email, phoneNumber, password) into a new object, then overwrites `password` with the hashed version.

`UserModel.create()` inserts a new document into the `users` MongoDB collection. It also triggers the `default: () => nanoid()` on the `userId` field, auto-generating a unique ID.

**Step 4: Return token + user**
```typescript
return { token: JwtService.sign(user.userId), user: user.toJSON() };
```
`JwtService.sign(user.userId)` creates a JWT token containing the user's ID.
`user.toJSON()` converts the Mongoose document to a plain object, running the `transform` function that strips `_id`, `__v`, and `password`.

### login() — step by step

**Step 1: Find the user and include the password**
```typescript
const user = await UserModel.findOne({ email: input.email }).select("+password");
```
Remember: password has `select: false` in the schema, so it's excluded by default. `.select("+password")` explicitly includes it — we need it to compare.

**Step 2: Check the password**
```typescript
const valid = await bcrypt.compare(input.password, user.password);
if (!valid) throw new ServiceError(401, "Invalid credentials");
```
`bcrypt.compare("plaintext", "hashed")` checks if the plain password matches the hash. It returns `true` or `false`. We never decrypt the hash — bcrypt hashes the plain password the same way and checks if the results match.

**Security note:** We return "Invalid credentials" for BOTH wrong email and wrong password. If we said "Email not found" vs "Wrong password", an attacker could figure out which emails are registered.

---

## 6.2 User Service

**File: `src/lib/services/user.service.ts`**

```typescript
import { UserModel } from "@lib/db/models/user.model";
import { ServiceError } from "@lib/errors/service-error";
import { UpdateUserInput } from "@lib/schemas/user.schema";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export class UserService {
  static async findAll(page = 1, limit = DEFAULT_PAGE_SIZE) {
    const safeLimit = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
    const skip = (Math.max(page, 1) - 1) * safeLimit;

    const [users, total] = await Promise.all([
      UserModel.find().skip(skip).limit(safeLimit).sort({ createdAt: -1 }),
      UserModel.countDocuments(),
    ]);

    return {
      users,
      pagination: {
        page: Math.max(page, 1),
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  static async findByUserId(userId: string) {
    const user = await UserModel.findOne({ userId });
    if (!user) throw new ServiceError(404, "User not found");
    return user;
  }

  static async update(userId: string, input: UpdateUserInput) {
    const user = await UserModel.findOneAndUpdate({ userId }, input, {
      new: true,
      runValidators: true,
    });
    if (!user) throw new ServiceError(404, "User not found");
    return user;
  }

  static async remove(userId: string) {
    const user = await UserModel.findOneAndDelete({ userId });
    if (!user) throw new ServiceError(404, "User not found");
    return user;
  }
}
```

### findAll() — Pagination

Without pagination, `UserModel.find()` returns EVERY user in the database. If you have 1 million users, that's 1 million documents in a single response — the Lambda function would run out of memory and time out.

Pagination returns a small "page" at a time:
- Page 1: users 1-20
- Page 2: users 21-40
- Page 3: users 41-60

```typescript
const safeLimit = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
```
This clamps the limit between 1 and 100. `Math.max(limit, 1)` ensures it's at least 1. `Math.min(..., 100)` ensures it's at most 100. This prevents someone from requesting `limit=999999`.

```typescript
const skip = (Math.max(page, 1) - 1) * safeLimit;
```
`skip` calculates how many documents to skip. Page 1 skips 0, page 2 skips 20, page 3 skips 40.

```typescript
UserModel.find().skip(skip).limit(safeLimit).sort({ createdAt: -1 })
```
This is method chaining — each method returns the query, so you can chain more methods. `.sort({ createdAt: -1 })` sorts by newest first (`-1` = descending).

```typescript
const [users, total] = await Promise.all([ ... ]);
```
We run the query AND the count in parallel. Both hit the database at the same time instead of one after the other.

`Math.ceil(total / safeLimit)` calculates total pages. `Math.ceil()` rounds UP — if you have 45 users and 20 per page, that's `Math.ceil(2.25)` = 3 pages.

### findOneAndUpdate options

```typescript
{ new: true, runValidators: true }
```
- `new: true` — Return the document AFTER the update (default is before)
- `runValidators: true` — Run Mongoose schema validations on the update data

---

## 6.3 Middleware: withHandler

**File: `src/lib/middleware/with-handler.ts`**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { Database } from "@lib/db/connection";
import { ApiResponse } from "@lib/utils/api-response";
import { ServiceError } from "@lib/errors/service-error";

export type HandlerFn = (event: APIGatewayProxyEvent) => Promise<APIGatewayProxyResult>;

export const withHandler = (fn: HandlerFn): HandlerFn => {
  return async (event) => {
    try {
      await Database.connect();
      return await fn(event);
    } catch (err) {
      if (err instanceof ServiceError) return ApiResponse.error(err.statusCode, err.message);
      console.error(err);
      return ApiResponse.serverError();
    }
  };
};
```

This is a **higher-order function** — a function that takes a function as input and returns a new function. Think of it as a wrapper or decorator.

```typescript
// Without middleware — every handler repeats this:
export const handler = async (event) => {
  try {
    await Database.connect();
    // ... actual logic
  } catch (err) {
    if (err instanceof ServiceError) return ApiResponse.error(err.statusCode, err.message);
    console.error(err);
    return ApiResponse.serverError();
  }
};

// With middleware — write the boilerplate ONCE:
export const handler = withHandler(async (event) => {
  // ... just the actual logic, no try/catch, no DB connect
});
```

`APIGatewayProxyEvent` — The type for the request object AWS passes to your function. It contains:
- `event.body` — the request body (as a string)
- `event.headers` — HTTP headers
- `event.pathParameters` — URL parameters (like `{id}` in `/users/{id}`)
- `event.queryStringParameters` — query parameters (like `?page=2&limit=10`)

---

## 6.4 Middleware: withAuth

**File: `src/lib/middleware/with-auth.ts`**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { JwtService, JwtPayload } from "@lib/utils/jwt";
import { ApiResponse } from "@lib/utils/api-response";
import { Database } from "@lib/db/connection";
import { ServiceError } from "@lib/errors/service-error";

export type AuthenticatedEvent = APIGatewayProxyEvent & { auth: JwtPayload };
type AuthHandlerFn = (event: AuthenticatedEvent) => Promise<APIGatewayProxyResult>;

export const withAuth = (fn: AuthHandlerFn): ((event: APIGatewayProxyEvent) => Promise<APIGatewayProxyResult>) => {
  return async (event) => {
    try {
      const header = event.headers.authorization || event.headers.Authorization;
      if (!header?.startsWith("Bearer ")) {
        return ApiResponse.error(401, "Missing or invalid authorization header");
      }

      const [, payload] = await Promise.all([
        Database.connect(),
        Promise.resolve(JwtService.verify(header.slice(7))),
      ]);

      const authEvent = Object.assign(event, { auth: payload }) as AuthenticatedEvent;
      return await fn(authEvent);
    } catch (err) {
      if (err instanceof ServiceError) return ApiResponse.error(err.statusCode, err.message);
      if (err instanceof Error && err.name === "JsonWebTokenError") return ApiResponse.error(401, "Invalid token");
      if (err instanceof Error && err.name === "TokenExpiredError") return ApiResponse.error(401, "Token expired");
      console.error(err);
      return ApiResponse.serverError();
    }
  };
};
```

This does everything `withHandler` does PLUS authentication.

**Step 1: Extract the token**
```typescript
const header = event.headers.authorization || event.headers.Authorization;
```
HTTP headers can be lowercase or capitalized depending on the client. We check both.

```typescript
if (!header?.startsWith("Bearer ")) { ... }
```
The `?.` is **optional chaining**. If `header` is `undefined`, it returns `undefined` instead of crashing with "Cannot read property 'startsWith' of undefined." The token format must be `Bearer <token>`.

**Step 2: Verify token + connect DB in parallel**
```typescript
const [, payload] = await Promise.all([
  Database.connect(),
  Promise.resolve(JwtService.verify(header.slice(7))),
]);
```
`header.slice(7)` removes "Bearer " (7 characters) to get just the token.

`JwtService.verify()` is synchronous (instant), but we wrap it in `Promise.resolve()` so it can run alongside `Database.connect()` in `Promise.all`. The database connection takes ~50ms — we use that time to verify the token instead of doing them one after the other.

**Step 3: Attach auth info to event**
```typescript
const authEvent = Object.assign(event, { auth: payload }) as AuthenticatedEvent;
```
`Object.assign()` copies properties onto an object. We add `{ auth: { userId: "abc123" } }` to the event. Now the handler function can read `event.auth.userId` to know who's making the request.

`AuthenticatedEvent` is a custom type: `APIGatewayProxyEvent & { auth: JwtPayload }`. The `&` is an **intersection type** — it means "all the properties of APIGatewayProxyEvent PLUS an `auth` property."

**Step 4: Handle JWT-specific errors**
```typescript
if (err instanceof Error && err.name === "JsonWebTokenError") ...
if (err instanceof Error && err.name === "TokenExpiredError") ...
```
The `jsonwebtoken` library throws specific error types. We catch them and return clear 401 responses instead of a generic 500.
