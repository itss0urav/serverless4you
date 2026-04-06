# v0 — Serverless User API

A JWT-authenticated REST API built with AWS Lambda, TypeScript, MongoDB, and Serverless Framework.

## Stack

TypeScript, Node.js 20, AWS Lambda, MongoDB (Mongoose), Zod, JWT, bcrypt, esbuild

## Setup

```bash
yarn install
cp .env.example .env   # fill in your values
```

## .env

```
STAGE=dev
MONGODB_URI=mongodb://localhost:27017/lambda
JWT_SECRET=your-secret-key
```

## Deploy

```bash
yarn sls deploy
```

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /auth/register | No | Register a new user |
| POST | /auth/login | No | Login and get JWT token |
| GET | /users | Yes | List users (paginated) |
| GET | /users/{id} | Yes | Get user by userId |
| PATCH | /users/{id} | Yes | Update user |
| DELETE | /users/{id} | Yes | Delete user |

## Docs

See [docs/](./docs/00-index.md) for a full beginner's guidebook.
