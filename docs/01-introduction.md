# Chapter 1: Introduction

## What Are We Building?

We are building a **REST API** — a backend service that other applications (mobile apps, websites, etc.) can talk to over the internet.

Think of it like a waiter in a restaurant. You (the app) place an order (a request), the waiter (the API) takes it to the kitchen (the server), and brings back your food (the response). The waiter doesn't cook — they just carry messages back and forth.

Our API lets users:

- **Register** — create a new account with name, email, phone, and password
- **Login** — get a secure token by providing email and password
- **List users** — see all registered users (requires login)
- **Get a user** — look up one specific user (requires login)
- **Update a user** — change a user's details (requires login)
- **Delete a user** — remove a user (requires login)

## How Is This Different From a Normal Server?

Normally, when you build a backend, you run a server — a program that stays ON 24/7 waiting for requests. You pay for every second it runs, even when nobody is using it.

We are using **serverless architecture**. Instead of running a full server, we write small **functions**. Each function handles one task (like "register a user"). These functions:

- Sleep when nobody is using them (you pay nothing)
- Wake up automatically when a request comes in
- Can handle thousands of requests at the same time
- Are managed by Amazon (AWS) — you don't worry about servers, updates, or crashes

The service that runs these functions is called **AWS Lambda**. Each of our API endpoints (like `/auth/register`) is one Lambda function.

## The Technologies We Use

Here's every technology in this project and why it exists:

### Node.js

**What:** A program that lets you run JavaScript outside a web browser.

**Why:** JavaScript was originally only for websites. Node.js lets us use it to build servers and backends. It's fast, popular, and has a massive ecosystem of ready-made packages.

### TypeScript

**What:** A programming language built on top of JavaScript. It adds "types" — rules about what kind of data variables can hold.

**Why:** In plain JavaScript, you can write `let age = "hello"` and nobody complains until the code breaks at runtime. TypeScript catches these mistakes while you're writing code. It's like a spell-checker for your logic.

Example:
```typescript
// JavaScript — this is fine, breaks later
let age = "hello";
age * 2; // NaN (not a number) — silent bug

// TypeScript — this is caught immediately
let age: number = "hello"; // ERROR: Type 'string' is not assignable to type 'number'
```

### AWS Lambda

**What:** Amazon's serverless computing service.

**Why:** We write functions, upload them to AWS, and AWS runs them for us. No servers to manage. You pay only when your function actually runs ($0.20 per 1 million requests).

### Serverless Framework

**What:** A tool that makes deploying to AWS Lambda easy.

**Why:** Deploying Lambda functions manually through the AWS website is tedious — you'd need to click through dozens of screens, set up API gateways, configure permissions, etc. The Serverless Framework lets you define everything in one file (`serverless.yml`) and deploy with a single command: `yarn sls deploy`.

### MongoDB

**What:** A database that stores data as flexible documents (like JSON objects) instead of rigid tables.

**Why:** Traditional databases (like MySQL) force you to define exact table structures upfront. MongoDB lets you store data more flexibly. A user document looks like:
```json
{
  "userId": "abc123",
  "name": "Rahul",
  "email": "rahul@example.com",
  "phoneNumber": "9876543210",
  "password": "$2a$10$hashedpasswordhere",
  "createdAt": "2026-04-06T10:30:00Z"
}
```

### Mongoose

**What:** A library that connects Node.js to MongoDB and adds structure to your data.

**Why:** MongoDB on its own is very flexible — too flexible. You could accidentally store a user without an email and it wouldn't care. Mongoose adds "schemas" — rules that say "a user MUST have a name, email, phone number, and password." It also gives us nice methods like `UserModel.find()` and `UserModel.create()`.

### Zod

**What:** A validation library for TypeScript.

**Why:** When someone sends data to our API, we need to check that it's correct BEFORE it reaches the database. Zod lets us define rules like "email must be valid" and "password must be at least 8 characters." If the data is bad, we return a helpful error message instead of crashing.

### JSON Web Tokens (JWT)

**What:** A secure way to prove that someone is logged in.

**Why:** HTTP (the protocol that powers the web) is "stateless" — the server doesn't remember you between requests. JWT solves this. When you log in, the server gives you a token (a long encoded string). On every future request, you send this token to prove who you are. It's like a concert wristband — once you get one, you can come and go without showing your ticket again.

### bcryptjs

**What:** A library that hashes (scrambles) passwords.

**Why:** NEVER store passwords as plain text. If your database gets hacked, every user's password is exposed. bcrypt turns "mypassword123" into "$2a$10$X7k..." — a scrambled string that can't be reversed. When a user logs in, bcrypt compares the scrambled versions.

### esbuild

**What:** An extremely fast JavaScript/TypeScript bundler.

**Why:** AWS Lambda doesn't understand TypeScript. esbuild converts our TypeScript code into plain JavaScript AND bundles all our files into a single file that Lambda can run. It does this in milliseconds (most bundlers take seconds).

### nanoid

**What:** A library that generates short, unique, random IDs.

**Why:** MongoDB automatically gives every document an `_id` like `507f1f77bcf86cd799439011` — ugly and internal. We generate our own clean `userId` like `V1StGXR8_Z5jdHi6B` using nanoid. This is what we expose to the outside world.

### Yarn

**What:** A package manager for Node.js — it installs and manages the libraries your project depends on.

**Why:** When we need a library (like mongoose or bcryptjs), we don't download it manually. We run `yarn add mongoose` and Yarn handles everything — downloading, version tracking, and creating a `yarn.lock` file that ensures everyone on the team gets the exact same versions.

## What You'll Learn

By the end of this guide, you will understand:

1. How to set up a Node.js + TypeScript project from scratch
2. How serverless architecture works on AWS
3. How to design a clean, scalable folder structure
4. How to connect to a database
5. How to validate incoming data
6. How to implement authentication with JWT
7. How to hash passwords securely
8. How to write class-based services
9. How middleware patterns work
10. How to deploy to AWS

Let's start building.
