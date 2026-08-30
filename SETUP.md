# Build This Project From Scratch

Follow the steps in order. Run every command, create every file with the exact contents shown.

---

## 1. Install prerequisites

```bash
node --version    # need v20 or higher
npm install -g pnpm
```

Install MongoDB locally from https://www.mongodb.com/try/download/community, or create a free cloud database at https://www.mongodb.com/atlas.

Create an AWS account at https://aws.amazon.com and configure credentials.

---

## 2. Create the project

```bash
mkdir lambda
cd lambda
pnpm init
```

---

## 3. Install dependencies

```bash
pnpm add mongoose zod bcryptjs jsonwebtoken nanoid@3
```

```bash
pnpm add -D typescript @types/node @types/aws-lambda @types/bcryptjs @types/jsonwebtoken serverless serverless-offline esbuild-plugin-path-alias
```

---

## 4. Allow build scripts for esbuild and serverless

pnpm blocks package install scripts by default. Add this block to `package.json`:

```json
"pnpm": {
  "onlyBuiltDependencies": ["esbuild", "serverless"]
}
```

Then re-run:

```bash
pnpm install
```

---

## 5. Authenticate the Serverless Framework

```bash
npx sls login
```

---

## 6. Create the folder structure

```bash
mkdir -p src/functions/auth
mkdir -p src/functions/users
mkdir -p src/lib/db/models
mkdir -p src/lib/errors
mkdir -p src/lib/middleware
mkdir -p src/lib/schemas
mkdir -p src/lib/services
mkdir -p src/lib/utils
```

---

## 7. Create `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "types": ["node"],
    "paths": {
      "@functions/*": ["${configDir}/src/functions/*"],
      "@lib/*": ["${configDir}/src/lib/*"]
    },
    "noEmit": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", ".serverless", ".esbuild"]
}
```

---

## 8. Create `esbuild.config.js`

```js
const path = require("path");
const pathAlias = require("esbuild-plugin-path-alias");

module.exports = () => ({
  bundle: true,
  minify: false,
  sourcemap: true,
  target: "node20",
  platform: "node",
  plugins: [
    pathAlias({
      "@lib": path.resolve(__dirname, "src/lib"),
      "@functions": path.resolve(__dirname, "src/functions"),
    }),
  ],
});
```

---

## 9. Create `.gitignore`

```
node_modules
.serverless
.esbuild
.env
undefined
```

---

## 10. Create `.env.example`

```
STAGE=dev
MONGODB_URI=mongodb://127.0.0.1:27017/lambda
JWT_SECRET=replace-with-a-long-random-string
```

---

## 11. Create `.env`

```bash
cp .env.example .env
```

Then edit `.env` and set a real `MONGODB_URI` and `JWT_SECRET`.

---

## 12. Create `serverless.yml`

Replace `org: nomslead` with your own Serverless Dashboard org name.

```yaml
org: nomslead
service: v0

provider:
  name: aws
  runtime: nodejs20.x
  stage: ${env:STAGE, 'dev'}
  region: ap-south-1
  timeout: 10
  memorySize: 256
  environment:
    MONGODB_URI: ${env:MONGODB_URI}
    JWT_SECRET: ${env:JWT_SECRET}
  httpApi:
    cors:
      allowedOrigins:
        - "*"
      allowedHeaders:
        - Content-Type
        - Authorization
      allowedMethods:
        - GET
        - POST
        - PATCH
        - DELETE
        - OPTIONS

build:
  esbuild:
    configFile: ./esbuild.config.js

plugins:
  - serverless-offline

custom:
  serverless-offline:
    httpPort: 3000
    reloadHandler: true

package:
  individually: true

functions:
  register:
    handler: src/functions/auth/register.handler
    events:
      - httpApi:
          path: /auth/register
          method: post

  login:
    handler: src/functions/auth/login.handler
    events:
      - httpApi:
          path: /auth/login
          method: post

  listUsers:
    handler: src/functions/users/list.handler
    events:
      - httpApi:
          path: /users
          method: get

  getUser:
    handler: src/functions/users/get.handler
    events:
      - httpApi:
          path: /users/{id}
          method: get

  updateUser:
    handler: src/functions/users/update.handler
    events:
      - httpApi:
          path: /users/{id}
          method: patch

  deleteUser:
    handler: src/functions/users/delete.handler
    events:
      - httpApi:
          path: /users/{id}
          method: delete
```

---
## 13. Create `src/lib/errors/service-error.ts`

```ts
export class ServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
  }
}
```

---

## 14. Create `src/lib/db/connection.ts`

```ts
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

---

## 15. Create `src/lib/db/models/user.model.ts`

```ts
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

---

## 16. Create `src/lib/utils/api-response.ts`

```ts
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

---

## 17. Create `src/lib/utils/jwt.ts`

```ts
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

---

## 18. Create `src/lib/utils/validate.ts`

```ts
import { ZodError, ZodSchema } from "zod";

type ValidationResult<T> = { success: true; data: T } | { success: false; errors: { field: string; message: string }[] };

export function validate<T>(schema: ZodSchema<T>, input: unknown): ValidationResult<T> {
  try {
    return { success: true, data: schema.parse(input) };
  } catch (err) {
    if (err instanceof ZodError) {
      return { success: false, errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })) };
    }
    throw err;
  }
}
```

---

## 19. Create `src/lib/schemas/auth.schema.ts`

```ts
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

---

## 20. Create `src/lib/schemas/user.schema.ts`

```ts
import z from "zod";

export const updateUserSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 characters").optional(),
  email: z.email("Invalid email address").optional(),
  phoneNumber: z.string().min(6, "Phone number must have at least 6 digits").optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
```

---

## 21. Create `src/lib/services/auth.service.ts`

```ts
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

---

## 22. Create `src/lib/services/user.service.ts`

```ts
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

    return { users, pagination: { page: Math.max(page, 1), limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) } };
  }

  static async findByUserId(userId: string) {
    const user = await UserModel.findOne({ userId });
    if (!user) throw new ServiceError(404, "User not found");
    return user;
  }

  static async update(userId: string, input: UpdateUserInput) {
    const user = await UserModel.findOneAndUpdate({ userId }, input, { new: true, runValidators: true });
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

---
## 23. Create `src/lib/middleware/with-handler.ts`

```ts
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

---

## 24. Create `src/lib/middleware/with-auth.ts`

```ts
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

---

## 25. Create `src/functions/auth/register.ts`

```ts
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

---

## 26. Create `src/functions/auth/login.ts`

```ts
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

---

## 27. Create `src/functions/users/list.ts`

```ts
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

---

## 28. Create `src/functions/users/get.ts`

```ts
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

---

## 29. Create `src/functions/users/update.ts`

```ts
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

---

## 30. Create `src/functions/users/delete.ts`

```ts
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

---

## 31. Add scripts to `package.json`

Add this `scripts` block to `package.json`:

```json
"scripts": {
  "dev": "sls offline start",
  "deploy": "sls deploy",
  "remove": "sls remove",
  "package": "sls package",
  "typecheck": "tsc --noEmit"
}
```

---

## 32. Type-check

```bash
pnpm typecheck
```

Expect no output errors.

---

## 33. Start MongoDB

Make sure MongoDB is running and reachable at the `MONGODB_URI` in your `.env`.

---

## 34. Run locally

```bash
pnpm dev
```

The API is now on http://localhost:3000.

---

## 35. Test the endpoints

Register a user:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","phoneNumber":"1234567","password":"password123"}'
```

Log in and copy the `token` from the response:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

List users using that token:

```bash
curl http://localhost:3000/users \
  -H "Authorization: Bearer PASTE_TOKEN_HERE"
```

---

## 36. Build the deployment package

```bash
pnpm package
```

Artifacts appear in `.serverless/`.

---

## 37. Deploy to AWS

```bash
pnpm deploy
```

The deployed URL is printed at the end. To tear it down:

```bash
pnpm remove
```
