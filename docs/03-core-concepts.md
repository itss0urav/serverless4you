# Chapter 3: Core Programming Concepts

Before diving into the code, you need to understand a few fundamental concepts that this codebase uses everywhere.

## Synchronous vs Asynchronous Code

### Synchronous (Blocking)

Imagine you're at a coffee shop. You order, and you STAND AT THE COUNTER waiting until the barista makes your coffee. You can't do anything else.

```typescript
const result = doSomethingSlow(); // blocks here for 5 seconds
console.log(result);              // only runs after those 5 seconds
console.log("hello");             // runs after the line above
```

Everything runs in order, line by line. If one line is slow, everything waits.

### Asynchronous (Non-Blocking)

Now imagine you order coffee, get a buzzer, and go sit down. The buzzer will vibrate when your coffee is ready. You can do other things while waiting.

In JavaScript, database queries, API calls, and file reads are slow (they go over the network). If we waited for each one, our server would freeze.

```typescript
// This takes ~100ms (network round trip to MongoDB)
const user = await UserModel.findOne({ email: "test@example.com" });
```

## Promises

A **Promise** is JavaScript's way of representing "a value that will arrive later."

A Promise has 3 states:
- **Pending** — the operation is still running
- **Fulfilled** — the operation succeeded, here's the result
- **Rejected** — the operation failed, here's the error

```typescript
// findOne() returns a Promise
const promise = UserModel.findOne({ email: "test@example.com" });
// At this point, `promise` is pending — the database hasn't responded yet
```

## async / await

`async` and `await` are syntactic sugar (shortcuts) that make Promises easier to work with.

**Without async/await (raw Promises):**
```typescript
function getUser() {
  return UserModel.findOne({ email: "test@example.com" })
    .then((user) => {
      console.log(user);
      return user;
    })
    .catch((err) => {
      console.error(err);
    });
}
```

**With async/await:**
```typescript
async function getUser() {
  try {
    const user = await UserModel.findOne({ email: "test@example.com" });
    console.log(user);
    return user;
  } catch (err) {
    console.error(err);
  }
}
```

Same behavior. `await` pauses the function until the Promise resolves, then gives you the result. But only the function pauses — the rest of your program keeps running.

**Rules:**
- `await` can ONLY be used inside an `async` function
- An `async` function always returns a Promise
- If the awaited Promise rejects, it throws an error (caught by `try/catch`)

### Promise.all — Running Things in Parallel

Sometimes you need two slow things that don't depend on each other. Instead of waiting for one then the other, run them simultaneously:

```typescript
// SEQUENTIAL — takes 200ms (100ms + 100ms)
const users = await UserModel.find();
const count = await UserModel.countDocuments();

// PARALLEL — takes 100ms (both run at the same time)
const [users, count] = await Promise.all([
  UserModel.find(),
  UserModel.countDocuments(),
]);
```

We use this in our `withAuth` middleware to connect to the database AND verify the JWT token at the same time:

```typescript
const [, payload] = await Promise.all([
  Database.connect(),        // ~50ms
  Promise.resolve(JwtService.verify(token)), // ~1ms
]);
```

The `[, payload]` syntax is called **destructuring** — the comma skips the first result (we don't need the return value of `Database.connect()`).

## Classes

A **class** is a blueprint for creating objects. Think of it like a cookie cutter — the cutter is the class, and each cookie is an "instance."

```typescript
class Animal {
  name: string;

  constructor(name: string) {
    this.name = name;
  }

  speak() {
    console.log(`${this.name} makes a sound`);
  }
}

const dog = new Animal("Rex");  // create an instance
dog.speak();                     // "Rex makes a sound"
```

### Static Methods

A `static` method belongs to the CLASS itself, not to instances. You call it directly on the class — no need to create an object with `new`.

```typescript
class MathHelper {
  static add(a: number, b: number): number {
    return a + b;
  }
}

MathHelper.add(2, 3); // 5 — called on the class directly
// NOT: const m = new MathHelper(); m.add(2, 3);
```

In this project, all our service classes use static methods because we don't need to create instances — there's only one `AuthService`, one `UserService`, etc.

```typescript
export class AuthService {
  static async register(input: RegisterInput) { ... }
  static async login(input: LoginInput) { ... }
}

// Usage:
const result = await AuthService.register(data);
```

### Extends (Inheritance)

A class can inherit from another class using `extends`:

```typescript
class ServiceError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message); // calls the parent class (Error) constructor
  }
}

const err = new ServiceError(404, "User not found");
err.message;    // "User not found" (inherited from Error)
err.statusCode; // 404 (our custom property)
err instanceof ServiceError; // true
err instanceof Error;        // also true!
```

`super(message)` calls the parent's constructor. `public statusCode` is a TypeScript shortcut that declares a property AND assigns it in one line.

### Private and Public

`private` means only the class itself can access it. `public` (the default) means anyone can.

```typescript
class ApiResponse {
  private static headers = { "Content-Type": "application/json" };

  // Only methods inside ApiResponse can use `this.headers`
  // Outside code CANNOT do `ApiResponse.headers` — TypeScript will error
}
```

## try / catch / throw

**throw** — Stop everything and signal an error:
```typescript
throw new Error("Something went wrong");
```

**try/catch** — Attempt something, and handle the error if it fails:
```typescript
try {
  const data = JSON.parse("invalid json");  // this will throw
  console.log(data);                         // this never runs
} catch (err) {
  console.error("Failed to parse:", err.message);
  // program continues normally here
}
```

In our codebase, services **throw** errors and middleware **catches** them:

```typescript
// In the service — throw when something is wrong
export class UserService {
  static async findByUserId(userId: string) {
    const user = await UserModel.findOne({ userId });
    if (!user) throw new ServiceError(404, "User not found");
    return user;
  }
}

// In the middleware — catch and convert to HTTP response
try {
  return await fn(event);
} catch (err) {
  if (err instanceof ServiceError) return ApiResponse.error(err.statusCode, err.message);
}
```

## Generics (The `<T>` Syntax)

Generics let you write a function that works with ANY type, while still being type-safe.

```typescript
// Without generics — only works for strings
function firstItem(arr: string[]): string {
  return arr[0];
}

// With generics — works for ANY type
function firstItem<T>(arr: T[]): T {
  return arr[0];
}

firstItem<number>([1, 2, 3]);     // returns number
firstItem<string>(["a", "b"]);    // returns string
```

The `<T>` is a placeholder. When you call the function, TypeScript replaces `T` with the actual type.

In our codebase, the `validate` function uses generics:

```typescript
export function validate<T>(schema: ZodSchema<T>, input: unknown): ValidationResult<T> { ... }
```

This means: "Whatever type the Zod schema produces, that's the type of `data` in the result." If you pass a `registerSchema` that outputs `RegisterInput`, the function returns `ValidationResult<RegisterInput>`.

## Type Aliases and Interfaces

Both define the "shape" of an object:

```typescript
// Type alias
type User = {
  name: string;
  email: string;
};

// Interface — almost identical
interface User {
  name: string;
  email: string;
}
```

The key difference: interfaces can be extended by classes (`class User implements IUser`), types are more flexible (can be unions, intersections, etc.). In this project, we use interfaces for data models and types for utility shapes.

## Union Types (The `|` Symbol)

A union type means "this value can be one of these types":

```typescript
type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: { field: string; message: string }[] };
```

This says: a validation result is EITHER `{ success: true, data: ... }` OR `{ success: false, errors: [...] }`. It can never be both. When you check `if (!parsed.success)`, TypeScript automatically knows that inside the `if` block, `parsed.errors` exists, and outside it, `parsed.data` exists. This is called **discriminated unions**.

## import / export

**export** — Make something available to other files:
```typescript
// Named export
export class AuthService { ... }
export const handler = ...;

// You can export multiple things from one file
```

**import** — Use something from another file:
```typescript
// Import specific things
import { AuthService } from "@lib/services/auth.service";

// Import everything as a namespace
import * as userService from "@lib/services/user.service";
userService.findAll();
```

## Environment Variables

Environment variables are key-value pairs stored OUTSIDE your code, in the system environment. They're used for secrets and configuration that changes between environments (dev, staging, production).

```typescript
const uri = process.env.MONGODB_URI;
// process.env is a Node.js object containing all environment variables
```

In our project, the `.env` file sets them locally, and `serverless.yml` injects them into Lambda functions on AWS.

Now you understand the language features. Let's see how the code uses them.
