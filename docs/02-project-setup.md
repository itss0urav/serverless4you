# Chapter 2: Project Setup From Scratch

This chapter walks you through creating this entire project from an empty folder.

## Step 1: Install Prerequisites

Before writing any code, install these tools on your computer:

1. **Node.js** (v20 or later) — download from https://nodejs.org
   - This installs both `node` (the runtime) and `npm` (a package manager)
   - After installing, open your terminal and verify:
     ```bash
     node --version    # should show v20.x.x or higher
     ```

2. **Yarn** — a better package manager than npm
   ```bash
   npm install -g yarn
   yarn --version     # should show 1.x.x
   ```

3. **MongoDB** — our database
   - Option A: Install locally from https://www.mongodb.com/try/download/community
   - Option B: Create a free cloud database at https://www.mongodb.com/atlas (recommended for beginners)

4. **Serverless Framework** — our deployment tool
   ```bash
   yarn global add serverless
   sls --version      # should show 4.x.x
   ```

5. **AWS Account** — sign up at https://aws.amazon.com (free tier available)
   - After signing up, configure your credentials:
     ```bash
     sls login
     ```

## Step 2: Create the Project

```bash
mkdir lambda
cd lambda
```

### Initialize the project

```bash
yarn init -y
```

This creates `package.json` — a file that tracks your project's name, version, and dependencies (the libraries it uses). Think of it as a recipe card that lists all ingredients.

### Install dependencies

**Runtime dependencies** — libraries your code needs to run:
```bash
yarn add mongoose zod bcryptjs jsonwebtoken nanoid@3
```

| Package | Purpose |
|---------|---------|
| `mongoose` | Talk to MongoDB |
| `zod` | Validate incoming data |
| `bcryptjs` | Hash passwords |
| `jsonwebtoken` | Create and verify login tokens |
| `nanoid@3` | Generate unique user IDs (`@3` means version 3, which works with our module system) |

**Dev dependencies** — tools needed only during development, not in production:
```bash
yarn add -D typescript @types/node @types/aws-lambda @types/bcryptjs @types/jsonwebtoken esbuild serverless serverless-esbuild esbuild-plugin-path-alias
```

| Package | Purpose |
|---------|---------|
| `typescript` | The TypeScript compiler |
| `@types/node` | TypeScript type definitions for Node.js built-in features |
| `@types/aws-lambda` | TypeScript types for AWS Lambda events |
| `@types/bcryptjs` | TypeScript types for bcryptjs |
| `@types/jsonwebtoken` | TypeScript types for jsonwebtoken |
| `esbuild` | Bundles and compiles TypeScript to JavaScript |
| `serverless` | The Serverless Framework CLI |
| `serverless-esbuild` | Plugin that connects esbuild with Serverless Framework |
| `esbuild-plugin-path-alias` | Lets esbuild understand our `@lib/...` import shortcuts |

**What are `@types/` packages?**

TypeScript needs to know the "shape" of every library — what functions it exports, what arguments they take, what they return. Libraries written in TypeScript already include this information. Libraries written in plain JavaScript don't, so the community publishes separate `@types/` packages with this information. Without them, TypeScript would show errors like "Could not find a declaration file for module 'bcryptjs'."

## Step 3: Configure TypeScript

Create `tsconfig.json` in the project root:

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
    "rootDir": ".",
    "outDir": ".build",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", ".build", ".serverless", ".esbuild"]
}
```

Let's break down every line:

| Option | What It Does |
|--------|-------------|
| `target: "ES2020"` | Compile to JavaScript that supports features available in 2020 (like optional chaining `?.`) |
| `module: "commonjs"` | Use Node.js's `require()` module system (as opposed to `import/export` which Node didn't fully support until recently) |
| `lib: ["ES2020"]` | Include built-in type definitions for ES2020 features like `Promise.allSettled` |
| `types: ["node"]` | Include Node.js types (like `process`, `console`, `Buffer`) |
| `paths` | Import shortcuts — instead of `../../lib/utils/jwt`, write `@lib/utils/jwt` |
| `rootDir` | Where the source code starts |
| `outDir` | Where compiled JavaScript goes |
| `strict: true` | Enable ALL strict type checking rules — catches more bugs |
| `esModuleInterop` | Makes `import x from "lib"` work with older libraries that use `module.exports` |
| `skipLibCheck` | Don't type-check node_modules (speeds up compilation) |
| `noUnusedLocals` | Error if you declare a variable but never use it |
| `noUnusedParameters` | Error if a function has a parameter that's never used |
| `include` | Only compile files inside `src/` |
| `exclude` | Ignore these folders |

**What are path aliases?**

Without path aliases, imports look like this:
```typescript
import { Database } from "../../lib/db/connection";
```
With path aliases:
```typescript
import { Database } from "@lib/db/connection";
```
Cleaner, and you don't have to count `../` levels.

## Step 4: Configure esbuild

TypeScript path aliases (`@lib/...`) only work during type-checking. The bundler (esbuild) doesn't read `tsconfig.json`, so it wouldn't understand `@lib/...`. We need to tell esbuild about these shortcuts separately.

Create `esbuild.config.js`:

```javascript
const path = require("path");
const pathAlias = require("esbuild-plugin-path-alias");

module.exports = () => ({
  plugins: [
    pathAlias({
      "@lib": path.resolve(__dirname, "src/lib"),
      "@functions": path.resolve(__dirname, "src/functions"),
    }),
  ],
});
```

`path.resolve(__dirname, "src/lib")` creates an absolute path to the `src/lib` folder. `__dirname` is a Node.js variable that holds the folder where the current file lives.

## Step 5: Configure Serverless Framework

Create `serverless.yml` — this is the master configuration file that tells AWS what to deploy:

```yaml
org: nomslead
service: v0

useDotenv: true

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

plugins:
  - serverless-esbuild

custom:
  esbuild:
    bundle: true
    minify: false
    sourcemap: true
    target: node20
    platform: node
    configFile: esbuild.config.js
    packager: yarn
    exclude:
      - "@aws-sdk/*"

package:
  individually: true

functions:
  register:
    handler: src/functions/auth/register.handler
    events:
      - httpApi:
          path: /auth/register
          method: post
  # ... (more functions defined here)
```

Let's understand every section:

| Section | Meaning |
|---------|---------|
| `org` / `service` | Your Serverless organization and project name |
| `useDotenv: true` | Load variables from a `.env` file automatically |
| `provider.name: aws` | We're deploying to Amazon Web Services |
| `provider.runtime: nodejs20.x` | Our functions run on Node.js version 20 |
| `provider.stage` | Environment name — `dev`, `staging`, or `prod`. Read from `.env`, defaults to `dev` |
| `provider.region: ap-south-1` | AWS data center location (Mumbai, India) |
| `provider.timeout: 10` | Each function has 10 seconds max to respond before AWS kills it |
| `provider.memorySize: 256` | Each function gets 256 MB of RAM (more RAM = faster CPU too) |
| `provider.environment` | Environment variables injected into every function |
| `httpApi.cors` | CORS settings — allow browsers from any origin to call our API |
| `package.individually: true` | Each function is bundled separately — smaller, faster cold starts |
| `functions` | Map of function name to handler file + HTTP route |

**What is CORS?**

When a website at `example.com` tries to call an API at `api.example.com`, the browser blocks it by default for security. CORS (Cross-Origin Resource Sharing) tells the browser "it's OK, I allow requests from these origins."

## Step 6: Create the .env File

```
STAGE=dev
MONGODB_URI=mongodb://localhost:27017/lambda
JWT_SECRET=your-secret-key-change-in-production
```

This file holds secrets and configuration that should NEVER be committed to git. Add it to `.gitignore`.

## Step 7: Create the Folder Structure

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

Your project should now look like:

```
lambda/
  src/
    functions/          <-- Lambda handlers (entry points for each API route)
      auth/             <-- Authentication routes (register, login)
      users/            <-- User CRUD routes (list, get, update, delete)
    lib/                <-- Shared library code
      db/               <-- Database connection and models
        models/         <-- Mongoose models (data shapes)
      errors/           <-- Custom error classes
      middleware/       <-- Request wrappers (auth check, error handling)
      schemas/          <-- Zod validation schemas (input rules)
      services/         <-- Business logic (the actual work)
      utils/            <-- Helper utilities (JWT, response builder, etc.)
  .env
  esbuild.config.js
  package.json
  serverless.yml
  tsconfig.json
```

Now you're ready to write code. Continue to Chapter 3.
