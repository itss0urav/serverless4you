# Chapter 5: Building the Foundation

Now we write the code. We'll build from the bottom up — database first, then utilities, then services, then handlers.

## 5.1 Custom Error Class

**File: `src/lib/errors/service-error.ts`**

```typescript
export class ServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
  }
}
```

**What this does:**

JavaScript has a built-in `Error` class. When something goes wrong, you `throw new Error("message")`. But a plain Error doesn't carry an HTTP status code. We need to know: was this a 404 (not found)? 401 (unauthorized)? 409 (conflict)?

`ServiceError` extends `Error` and adds `statusCode`. Now our services can do:

```typescript
throw new ServiceError(404, "User not found");
```

And our middleware can catch it and return the right HTTP response:

```typescript
if (err instanceof ServiceError) {
  return ApiResponse.error(err.statusCode, err.message);
}
```

`instanceof` checks if an object was created from a specific class (or its parent). Since `ServiceError extends Error`, a `ServiceError` is `instanceof` both `ServiceError` AND `Error`.

---

## 5.2 Database Connection

**File: `src/lib/db/connection.ts`**

```typescript
import mongoose from "mongoose";

export class Database {
  static async connect() {
    if (mongoose.connection.readyState === 1) return;

    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI environment variable is not set");

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 30000,
    });
  }
}
```

**Line by line:**

`import mongoose from "mongoose"` — Mongoose is the library that talks to MongoDB.

`mongoose.connection.readyState === 1` — Mongoose tracks its connection status as a number:
- 0 = disconnected
- 1 = connected
- 2 = connecting
- 3 = disconnecting

If we're already connected, we skip reconnecting. This is important because Lambda reuses the same process across multiple requests. Without this check, we'd open a new database connection on EVERY request.

`process.env.MONGODB_URI` — Reads the database address from environment variables.

`await mongoose.connect(uri, ...)` — Opens a connection to MongoDB. This is an async operation (it goes over the network), so we `await` it.

**Connection options:**
- `serverSelectionTimeoutMS: 5000` — If MongoDB doesn't respond in 5 seconds, throw an error (don't hang forever)
- `socketTimeoutMS: 30000` — If a query takes more than 30 seconds, kill it

**Why is this a class with a static method?**

Because we call `Database.connect()` — it reads clearly. There's only ever one database connection, so we don't need instances (`new Database()`). The static method acts as a singleton pattern.

---

## 5.3 User Model

**File: `src/lib/db/models/user.model.ts`**

```typescript
import { model, Model, models, Schema, Document } from "mongoose";
import { nanoid } from "nanoid";

export interface IUser {
  userId: string;
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface IUserDocument extends IUser, Document { }

const userSchema = new Schema<IUserDocument>(
  {
    userId: { type: String, required: true, unique: true, default: () => nanoid() },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phoneNumber: { type: String, required: true },
    password: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        return ret;
      },
    },
  }
);

export const UserModel: Model<IUserDocument> = models.User || model("User", userSchema);
```

This is the most complex file. Let's break it down piece by piece.

**The interfaces:**

```typescript
export interface IUser {
  userId: string;
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}
```

This defines the shape of a user in TypeScript. It's a contract — any code that creates or reads a user must have these fields.

```typescript
export interface IUserDocument extends IUser, Document { }
```

Mongoose adds extra properties to database documents (like `_id`, `save()`, `toJSON()`). `Document` is a Mongoose type with all those extras. `IUserDocument` combines our fields with Mongoose's fields.

**The schema:**

```typescript
const userSchema = new Schema<IUserDocument>({ ... }, { ... });
```

A Mongoose Schema defines the structure AND rules for documents in a MongoDB collection. First argument: the fields. Second argument: options.

**Field options:**

| Option | Meaning |
|--------|---------|
| `type: String` | This field stores a string |
| `required: true` | Cannot be empty — Mongoose will throw if you try to save without it |
| `unique: true` | No two documents can have the same value (creates a database index) |
| `default: () => nanoid()` | If no value is provided, auto-generate one using nanoid |
| `select: false` | NEVER include this field in query results unless explicitly asked (`select("+password")`) |

**Why `select: false` on password?**

Every time you do `UserModel.find()` or `UserModel.findOne()`, the password is automatically excluded. You have to explicitly write `.select("+password")` to get it. This prevents accidentally leaking passwords in API responses.

**Schema options:**

`timestamps: true` — Mongoose automatically adds `createdAt` and `updatedAt` fields to every document and updates them appropriately.

`toJSON.transform` — When you call `.toJSON()` or when the document is serialized (converted to JSON for an API response), this function runs:

```typescript
transform: (_doc, ret: Record<string, unknown>) => {
  delete ret._id;    // remove MongoDB's internal ID
  delete ret.__v;    // remove Mongoose's version key
  delete ret.password; // double-safety: never leak password
  return ret;
}
```

`ret` is the plain JavaScript object version of the document. We delete fields we don't want in API responses.

**The model:**

```typescript
export const UserModel: Model<IUserDocument> = models.User || model("User", userSchema);
```

`model("User", userSchema)` creates a Mongoose model — a class that lets you query the `users` collection (Mongoose automatically lowercases and pluralizes "User" → "users").

`models.User || ...` — In Lambda, when the function is reused across requests, this code might run multiple times. Mongoose throws an error if you register the same model name twice. `models.User` checks if it's already registered and reuses it.

---

## 5.4 API Response Helper

**File: `src/lib/utils/api-response.ts`**

```typescript
import { APIGatewayProxyResult } from "aws-lambda";

export class ApiResponse {
  private static headers = { "Content-Type": "application/json" };

  private static json(statusCode: number, body: unknown): APIGatewayProxyResult {
    return { statusCode, headers: this.headers, body: JSON.stringify(body) };
  }

  static success(body: unknown) {
    return this.json(200, body);
  }

  static created(body: unknown) {
    return this.json(201, body);
  }

  static badRequest(errors: unknown) {
    return this.json(400, { errors });
  }

  static error(statusCode: number, message: string) {
    return this.json(statusCode, { message });
  }

  static serverError(message = "Internal server error") {
    return this.json(500, { message });
  }
}
```

AWS Lambda expects every handler to return an object with this shape:

```typescript
{
  statusCode: 200,
  headers: { "Content-Type": "application/json" },
  body: "{\"name\":\"Rahul\"}"  // must be a STRING, not an object
}
```

Writing this manually every time is tedious and error-prone. `ApiResponse` standardizes it.

`APIGatewayProxyResult` is a type from the `@types/aws-lambda` package — it tells TypeScript the exact shape Lambda expects.

`JSON.stringify(body)` converts a JavaScript object to a JSON string. Lambda requires the body to be a string.

`private static json(...)` — The `private` keyword means only other methods inside `ApiResponse` can call `json()`. External code can only use the public methods (`success`, `created`, etc.). This prevents misuse.

---

## 5.5 JWT Service

**File: `src/lib/utils/jwt.ts`**

```typescript
import jwt from "jsonwebtoken";

export interface JwtPayload {
  userId: string;
}

export class JwtService {
  private static get secret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET environment variable is not set");
    return secret;
  }

  static sign(userId: string): string {
    return jwt.sign({ userId }, this.secret, { expiresIn: "7d" });
  }

  static verify(token: string): JwtPayload {
    return jwt.verify(token, this.secret) as JwtPayload;
  }
}
```

**How JWT works:**

1. User logs in with email + password
2. Server creates a token: `jwt.sign({ userId: "abc123" }, "secret-key", { expiresIn: "7d" })`
3. This produces a string like: `eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJhYmMxMjMifQ.xxx`
4. Server sends this token to the user
5. On future requests, user sends: `Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...`
6. Server verifies: `jwt.verify(token, "secret-key")` → returns `{ userId: "abc123" }`

The token has 3 parts separated by dots:
- **Header** — algorithm used (HS256)
- **Payload** — the data (`{ userId: "abc123" }`)
- **Signature** — cryptographic proof that the server created this token

Anyone can READ the payload (it's just base64 encoded, not encrypted). But nobody can FAKE it without knowing the secret key. If you change even one character, the signature won't match and `verify()` throws an error.

`private static get secret()` — The `get` keyword makes this a "getter" — a method that looks like a property. `this.secret` calls the getter, which reads the environment variable every time. It's `private` because external code should never access the raw secret.

`{ expiresIn: "7d" }` — The token automatically expires in 7 days. After that, `verify()` throws a `TokenExpiredError`.

---

## 5.6 Validation Helper

**File: `src/lib/utils/validate.ts`**

```typescript
import { ZodError, ZodSchema } from "zod";

type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: { field: string; message: string }[] };

export function validate<T>(schema: ZodSchema<T>, input: unknown): ValidationResult<T> {
  try {
    return { success: true, data: schema.parse(input) };
  } catch (err) {
    if (err instanceof ZodError) {
      return {
        success: false,
        errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      };
    }
    throw err;
  }
}
```

**Why not just use `schema.parse()` directly?**

Zod's `schema.parse()` throws an error if validation fails. We could let it throw and catch it in middleware, but the error format is messy. This wrapper:

1. Tries to parse the input
2. If it succeeds → returns `{ success: true, data: <parsed data> }`
3. If it fails → catches the ZodError, extracts the field names and messages, and returns a clean `{ success: false, errors: [...] }`

The handler can then check:
```typescript
const parsed = validate(registerSchema, body);
if (!parsed.success) return ApiResponse.badRequest(parsed.errors);
// TypeScript now KNOWS parsed.data exists here (discriminated union)
```

`unknown` is TypeScript's safe "I don't know what type this is" type. It forces you to check the type before using it. We use it for `input` because we haven't validated it yet — it could be anything.

---

## 5.7 Validation Schemas

**File: `src/lib/schemas/auth.schema.ts`**

```typescript
import z from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 characters"),
  email: z.email("Invalid email address"),
  phoneNumber: z.string().min(6, "Phone number must have at least 6 digits"),
  password: z.string().min(8, "Password must have at least 8 characters"),
});

export const loginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
```

Zod schemas define validation rules in a declarative way:

- `z.string()` — must be a string
- `.min(8, "...")` — minimum 8 characters, with a custom error message
- `z.email(...)` — must be a valid email format
- `z.object({...})` — must be an object with these exact fields

`z.infer<typeof registerSchema>` — This is TypeScript magic. It reads the Zod schema and generates a TypeScript type automatically. The result is:

```typescript
type RegisterInput = {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}
```

You define the rules ONCE (in Zod), and the TypeScript type is generated FOR you. No duplication.

**File: `src/lib/schemas/user.schema.ts`**

```typescript
import z from "zod";

export const updateUserSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 characters").optional(),
  email: z.email("Invalid email address").optional(),
  phoneNumber: z.string().min(6, "Phone number must have at least 6 digits").optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
```

`.optional()` means the field doesn't have to be present. For updates, you might only want to change the name — you shouldn't be forced to send every field.
