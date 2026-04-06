# Chapter 4: Architecture — How the Code is Organized

## The Layered Architecture

Our codebase follows a simple 3-layer pattern. Each layer has ONE job:

```
Request from the internet
        |
        v
  +-----------+
  | HANDLER   |  Layer 1: Receives request, parses input, returns response
  +-----------+
        |
        v
  +-----------+
  | SERVICE   |  Layer 2: Business logic — the actual work
  +-----------+
        |
        v
  +-----------+
  | DATABASE  |  Layer 3: Reads/writes data
  +-----------+
```

**Why separate layers?**

Imagine if one function did EVERYTHING — parsed the request, checked the password, talked to the database, formatted the response. It would be 100 lines of tangled code. When something breaks, you'd have no idea where to look.

With layers:
- Handler is broken? Check the handler — it's 10 lines.
- Password check is wrong? Check the service.
- Data not saving? Check the model.

Each layer can be changed independently.

## Folder Structure Explained

```
src/
  functions/                    HANDLERS — one file per API endpoint
    auth/
      register.ts               POST /auth/register
      login.ts                  POST /auth/login
    users/
      list.ts                   GET  /users
      get.ts                    GET  /users/{id}
      update.ts                 PATCH /users/{id}
      delete.ts                 DELETE /users/{id}

  lib/                          SHARED LIBRARY — everything reusable
    db/
      connection.ts             Database class — manages MongoDB connection
      models/
        user.model.ts           User model — defines what a "user" looks like in the database

    errors/
      service-error.ts          ServiceError class — custom error with HTTP status code

    middleware/
      with-handler.ts           Wraps public routes — connects DB + catches errors
      with-auth.ts              Wraps protected routes — verifies JWT + connects DB + catches errors

    schemas/
      auth.schema.ts            Validation rules for register and login input
      user.schema.ts            Validation rules for update user input

    services/
      auth.service.ts           AuthService — register and login logic
      user.service.ts           UserService — CRUD operations on users

    utils/
      api-response.ts           ApiResponse class — builds HTTP responses
      jwt.ts                    JwtService class — sign and verify tokens
      validate.ts               validate() function — runs Zod validation
```

### Why this naming?

| Convention | Reason |
|-----------|--------|
| `auth.schema.ts` not `auth-schema.ts` | The dot separates "what" (auth) from "what kind of file" (schema). You can instantly tell it's a schema file. |
| `user.model.ts` not `user.ts` | In the `models/` folder we could guess, but `.model` makes it explicit even when you see just the filename in a search result. |
| `functions/` not `handlers/` | Matches AWS Lambda terminology — each file IS a Lambda function. |
| `lib/` not `shared/` or `common/` | Short, standard, used by most open-source projects. |

### How grouping works

Files are grouped by **domain** first (auth, users), then by **type** (schema, service, handler):

```
functions/
  auth/         <-- everything for authentication entry points
  users/        <-- everything for user entry points

schemas/
  auth.schema   <-- validation rules for auth
  user.schema   <-- validation rules for users

services/
  auth.service  <-- business logic for auth
  user.service  <-- business logic for users
```

When you add a new feature (say, "products"), you add:
- `functions/products/create.ts`, `list.ts`, etc.
- `schemas/product.schema.ts`
- `services/product.service.ts`
- `db/models/product.model.ts`

The pattern is predictable. A new developer can find anything instantly.

## The Request Flow

Let's trace what happens when someone calls `POST /auth/register`:

```
1. AWS receives HTTP request at POST /auth/register
2. AWS looks at serverless.yml and sees: handler: src/functions/auth/register.handler
3. AWS invokes the `handler` function in register.ts, passing the request as `event`

4. register.ts is wrapped in `withHandler()`:
   a. withHandler connects to MongoDB (Database.connect())
   b. withHandler calls the inner function

5. The inner function:
   a. Parses the JSON body from the request
   b. Validates it against registerSchema (must have name, email, phone, password)
   c. If validation fails → return 400 Bad Request with error details
   d. Calls AuthService.register(data)

6. AuthService.register():
   a. Checks if email already exists → if yes, throw ServiceError(409)
   b. Hashes the password with bcrypt
   c. Creates the user in MongoDB
   d. Signs a JWT token with the new user's ID
   e. Returns { token, user }

7. register.ts receives the result and returns ApiResponse.created(result)
   → HTTP 201 with JSON body

8. If ANYTHING threw an error at any step:
   → withHandler catches it
   → If it's a ServiceError, return its status code and message
   → If it's anything else, return 500 Internal Server Error
```

## What is Middleware?

Middleware is code that runs BEFORE your actual handler. It's like a security checkpoint before entering a building.

In this project we have two middleware wrappers:

### withHandler (for public routes)

```
Request → [Connect to DB] → [Run handler] → Response
                                    |
                              (if error) → [Catch and format error response]
```

Used by: `register`, `login`

### withAuth (for protected routes)

```
Request → [Check JWT token] → [Connect to DB] → [Run handler] → Response
               |                                       |
         (no token?) → 401                       (if error) → [Catch and format]
         (bad token?) → 401
         (expired?) → 401
```

Used by: `listUsers`, `getUser`, `updateUser`, `deleteUser`

The beauty is that handlers don't worry about database connections, authentication, or error handling. They just do their job.

## HTTP Methods and REST

REST is a convention for organizing API endpoints:

| Method | Meaning | Example |
|--------|---------|---------|
| `GET` | Read data (don't change anything) | `GET /users` → list all users |
| `POST` | Create something new | `POST /auth/register` → create a user |
| `PATCH` | Update part of something | `PATCH /users/abc123` → update user abc123 |
| `DELETE` | Remove something | `DELETE /users/abc123` → delete user abc123 |

The URL describes the "thing" (noun), the method describes the "action" (verb).

## HTTP Status Codes

The number in every API response that tells you what happened:

| Code | Name | When We Use It |
|------|------|---------------|
| `200` | OK | Successful read, update, or delete |
| `201` | Created | Successfully created something new (register) |
| `400` | Bad Request | The data you sent is invalid (failed validation) |
| `401` | Unauthorized | No token, bad token, or wrong password |
| `404` | Not Found | The user ID you asked for doesn't exist |
| `409` | Conflict | Email already registered |
| `500` | Internal Server Error | Something unexpected broke on our side |
