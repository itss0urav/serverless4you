# Chapter 8: Deployment and Testing

## Deploying to AWS

### First-time setup

1. Make sure you're logged in to Serverless:
   ```bash
   sls login
   ```

2. Make sure your `.env` has the correct values:
   ```
   STAGE=dev
   MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/lambda
   JWT_SECRET=a-long-random-string-at-least-32-characters
   ```

   For MongoDB, use a cloud database (MongoDB Atlas) — your local database won't be reachable from AWS.

### Deploy

```bash
yarn sls deploy
```

This single command:
1. Compiles your TypeScript to JavaScript using esbuild
2. Bundles each function separately (because of `package.individually: true`)
3. Zips each bundle
4. Uploads them to AWS S3 (Amazon's storage service)
5. Creates/updates Lambda functions
6. Creates/updates the API Gateway (the HTTP endpoint that routes requests to your functions)
7. Prints the API URL

You'll see output like:
```
endpoints:
  POST - https://abc123.execute-api.ap-south-1.amazonaws.com/auth/register
  POST - https://abc123.execute-api.ap-south-1.amazonaws.com/auth/login
  GET  - https://abc123.execute-api.ap-south-1.amazonaws.com/users
  GET  - https://abc123.execute-api.ap-south-1.amazonaws.com/users/{id}
  PATCH - https://abc123.execute-api.ap-south-1.amazonaws.com/users/{id}
  DELETE - https://abc123.execute-api.ap-south-1.amazonaws.com/users/{id}
```

### Deploy a single function (faster)

After the first full deploy, if you only changed one file:
```bash
yarn sls deploy function -f register
```

### Remove everything from AWS

```bash
yarn sls remove
```

This deletes all Lambda functions, the API Gateway, and everything else created by the deploy.

## Testing with cURL

cURL is a command-line tool for making HTTP requests. It comes pre-installed on most systems.

### Register a user

```bash
curl -X POST https://YOUR_API_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Rahul Kumar",
    "email": "rahul@example.com",
    "phoneNumber": "9876543210",
    "password": "mypassword123"
  }'
```

**Breakdown:**
- `-X POST` — HTTP method
- `-H "Content-Type: application/json"` — Tell the server we're sending JSON
- `-d '{...}'` — The request body (data)

**Expected response (201):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "userId": "V1StGXR8_Z5jdHi6B",
    "name": "Rahul Kumar",
    "email": "rahul@example.com",
    "phoneNumber": "9876543210",
    "createdAt": "2026-04-06T10:30:00.000Z",
    "updatedAt": "2026-04-06T10:30:00.000Z"
  }
}
```

Save the `token` value — you'll need it for protected routes.

### Login

```bash
curl -X POST https://YOUR_API_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rahul@example.com",
    "password": "mypassword123"
  }'
```

### List users (protected)

```bash
curl https://YOUR_API_URL/users \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

The `Authorization: Bearer <token>` header is how you prove you're logged in.

### Get a single user

```bash
curl https://YOUR_API_URL/users/V1StGXR8_Z5jdHi6B \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Update a user

```bash
curl -X PATCH https://YOUR_API_URL/users/V1StGXR8_Z5jdHi6B \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{"name": "Rahul K"}'
```

### Delete a user

```bash
curl -X DELETE https://YOUR_API_URL/users/V1StGXR8_Z5jdHi6B \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Testing with Postman

Postman is a popular GUI tool for testing APIs. Download it from https://www.postman.com.

1. Create a new request
2. Set the method (GET, POST, etc.) and URL
3. For POST/PATCH requests, go to the Body tab, select "raw" and "JSON", and paste your JSON body
4. For protected routes, go to the Authorization tab, select "Bearer Token", and paste your token
5. Click Send

## Common Errors and What They Mean

| Error | Cause | Fix |
|-------|-------|-----|
| `{"errors":[{"field":"email","message":"Invalid email address"}]}` | Validation failed | Fix the data you're sending |
| `{"message":"Missing or invalid authorization header"}` | No token sent on a protected route | Add `Authorization: Bearer <token>` header |
| `{"message":"Invalid token"}` | Token is corrupted or wrong | Login again to get a fresh token |
| `{"message":"Token expired"}` | Token is older than 7 days | Login again |
| `{"message":"Invalid credentials"}` | Wrong email or password | Double-check your credentials |
| `{"message":"Email already exists"}` | Tried to register with a taken email | Use a different email or login instead |
| `{"message":"User not found"}` | The userId doesn't exist | Check the ID you're passing |
| `{"message":"Internal server error"}` | Something unexpected broke | Check CloudWatch logs in AWS console |

## Viewing Logs

Lambda function logs are stored in AWS CloudWatch.

```bash
yarn sls logs -f register
```

This shows recent logs for the `register` function. The `console.error(err)` calls in our middleware write to these logs.

## Type-Checking Locally

Before deploying, always check for TypeScript errors:

```bash
npx tsc --noEmit
```

`--noEmit` means "check types but don't compile" — esbuild handles the actual compilation.

If this command produces no output, your code is clean.
