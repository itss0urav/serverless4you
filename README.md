# v0 — Serverless User API

A JWT-authenticated REST API built with AWS Lambda, TypeScript, MongoDB, and Serverless Framework v4.

## Stack

TypeScript, Node.js 20, AWS Lambda, MongoDB (Mongoose), Zod, JWT, bcrypt.
Bundling uses the esbuild compiler built into Serverless Framework v4 — no build plugin required.

## Setup

```bash
pnpm install
cp .env.example .env   # fill in your values
sls login              # required once: v4 needs authentication
```

## .env

```
STAGE=dev
MONGODB_URI=mongodb://127.0.0.1:27017/lambda
JWT_SECRET=replace-with-a-long-random-string
```

`.env` is loaded automatically by Serverless Framework v4.

## Scripts

| Command | What it does |
|---------|--------------|
| `pnpm dev` | Run the API locally on http://localhost:3000 via serverless-offline |
| `pnpm typecheck` | Type-check without emitting files |
| `pnpm package` | Build deployment artifacts into `.serverless/` |
| `pnpm deploy` | Deploy to AWS |
| `pnpm remove` | Tear down the deployed stack |

Local development needs a running MongoDB — either a local server or a MongoDB Atlas connection string in `MONGODB_URI`.

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /auth/register | No | Register a new user |
| POST | /auth/login | No | Login and get JWT token |
| GET | /users | Yes | List users (paginated) |
| GET | /users/{id} | Yes | Get user by userId |
| PATCH | /users/{id} | Yes | Update user |
| DELETE | /users/{id} | Yes | Delete user |

Authenticated routes expect a `Authorization: Bearer <token>` header.

## Build from scratch

See [SETUP.md](./SETUP.md) for the ordered, step-by-step build of this project from an empty folder.
