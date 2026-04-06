# Serverless API — Beginner's Guidebook

A complete guide to understanding and rebuilding this codebase from scratch. Written for someone with zero prior knowledge.

## Chapters

### [Chapter 1: Introduction](./01-introduction.md)
What we're building, why serverless, and every technology explained in plain English.

### [Chapter 2: Project Setup](./02-project-setup.md)
Creating the project from an empty folder — installing tools, configuring TypeScript, setting up Serverless Framework, and creating the folder structure.

### [Chapter 3: Core Programming Concepts](./03-core-concepts.md)
The programming fundamentals used throughout this codebase — async/await, Promises, classes, static methods, try/catch, generics, types, imports/exports, and environment variables.

### [Chapter 4: Architecture](./04-architecture.md)
How the code is organized into layers (handler, service, database), the folder structure, how a request flows through the system, and what middleware is.

### [Chapter 5: Building the Foundation](./05-building-the-foundation.md)
Writing the core code step by step — error class, database connection, user model, API response helper, JWT service, validation helper, and Zod schemas. Every line explained.

### [Chapter 6: Services and Middleware](./06-services-and-middleware.md)
Writing the business logic (AuthService, UserService) and the middleware wrappers (withHandler, withAuth). Covers password hashing, pagination, JWT verification, and error handling.

### [Chapter 7: Handlers](./07-handlers.md)
Writing the Lambda function entry points — register, login, list, get, update, delete. The thinnest layer that connects HTTP to services.

### [Chapter 8: Deployment and Testing](./08-deployment-and-testing.md)
How to deploy to AWS, test with cURL and Postman, read logs, troubleshoot common errors, and type-check locally.

### [Chapter 9: Adding New Features](./09-adding-new-features.md)
Step-by-step walkthrough of adding a completely new feature (Products), showing the repeatable pattern for extending the codebase.

## How to Read This Guide

- **Chapters 1-3** — Read if you're new to programming or these technologies
- **Chapters 4-7** — Read to understand the codebase code-by-code
- **Chapter 8** — Read when you're ready to deploy and test
- **Chapter 9** — Read when you want to add your own features
