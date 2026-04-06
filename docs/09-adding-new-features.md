# Chapter 9: Adding New Features

This chapter teaches you how to extend the project. We'll walk through adding a complete new feature — **Products** — so you learn the pattern.

## The Checklist

Every new feature needs these files:

1. **Model** — What does a "product" look like in the database?
2. **Schema** — What rules must the input follow?
3. **Service** — What logic does the feature need?
4. **Handler(s)** — Which API endpoints does it expose?
5. **serverless.yml** — Register the new routes

## Step 1: Create the Model

**File: `src/lib/db/models/product.model.ts`**

```typescript
import { model, Model, models, Schema, Document } from "mongoose";
import { nanoid } from "nanoid";

export interface IProduct {
  productId: string;
  name: string;
  price: number;
  description: string;
}

export interface IProductDocument extends IProduct, Document {}

const productSchema = new Schema<IProductDocument>(
  {
    productId: { type: String, required: true, unique: true, default: () => nanoid() },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    description: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const ProductModel: Model<IProductDocument> =
  models.Product || model("Product", productSchema);
```

**Copy the user model, change:**
- Interface fields
- Schema fields
- Model name ("Product")

## Step 2: Create the Schema

**File: `src/lib/schemas/product.schema.ts`**

```typescript
import z from "zod";

export const createProductSchema = z.object({
  name: z.string().min(1, "Name is required"),
  price: z.number().positive("Price must be positive"),
  description: z.string().min(1, "Description is required"),
});

export const updateProductSchema = createProductSchema.partial();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
```

**New concept: `.partial()`** — Makes ALL fields optional. Equivalent to adding `.optional()` to every field. Perfect for update schemas.

## Step 3: Create the Service

**File: `src/lib/services/product.service.ts`**

```typescript
import { ProductModel } from "@lib/db/models/product.model";
import { ServiceError } from "@lib/errors/service-error";
import { CreateProductInput, UpdateProductInput } from "@lib/schemas/product.schema";

export class ProductService {
  static async create(input: CreateProductInput) {
    return ProductModel.create(input);
  }

  static async findAll(page = 1, limit = 20) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const skip = (Math.max(page, 1) - 1) * safeLimit;

    const [products, total] = await Promise.all([
      ProductModel.find().skip(skip).limit(safeLimit).sort({ createdAt: -1 }),
      ProductModel.countDocuments(),
    ]);

    return {
      products,
      pagination: { page: Math.max(page, 1), limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  static async findByProductId(productId: string) {
    const product = await ProductModel.findOne({ productId });
    if (!product) throw new ServiceError(404, "Product not found");
    return product;
  }

  static async update(productId: string, input: UpdateProductInput) {
    const product = await ProductModel.findOneAndUpdate({ productId }, input, { new: true, runValidators: true });
    if (!product) throw new ServiceError(404, "Product not found");
    return product;
  }

  static async remove(productId: string) {
    const product = await ProductModel.findOneAndDelete({ productId });
    if (!product) throw new ServiceError(404, "Product not found");
    return product;
  }
}
```

Same pattern as `UserService`. Copy, rename, adjust.

## Step 4: Create the Handlers

**File: `src/functions/products/create.ts`**

```typescript
import { withAuth } from "@lib/middleware/with-auth";
import { validate } from "@lib/utils/validate";
import { ApiResponse } from "@lib/utils/api-response";
import { createProductSchema } from "@lib/schemas/product.schema";
import { ProductService } from "@lib/services/product.service";

export const handler = withAuth(async (event) => {
  const parsed = validate(createProductSchema, JSON.parse(event.body || "{}"));
  if (!parsed.success) return ApiResponse.badRequest(parsed.errors);

  const product = await ProductService.create(parsed.data);
  return ApiResponse.created(product);
});
```

Create similar files for `list.ts`, `get.ts`, `update.ts`, `delete.ts` — following the same patterns from Chapter 7.

## Step 5: Register Routes in serverless.yml

Add to the `functions:` section:

```yaml
  createProduct:
    handler: src/functions/products/create.handler
    events:
      - httpApi:
          path: /products
          method: post

  listProducts:
    handler: src/functions/products/list.handler
    events:
      - httpApi:
          path: /products
          method: get

  getProduct:
    handler: src/functions/products/get.handler
    events:
      - httpApi:
          path: /products/{id}
          method: get

  updateProduct:
    handler: src/functions/products/update.handler
    events:
      - httpApi:
          path: /products/{id}
          method: patch

  deleteProduct:
    handler: src/functions/products/delete.handler
    events:
      - httpApi:
          path: /products/{id}
          method: delete
```

## Step 6: Verify and Deploy

```bash
npx tsc --noEmit    # check for type errors
yarn sls deploy      # deploy to AWS
```

That's it. The architecture makes adding features mechanical — you're filling in templates, not inventing patterns.

## Summary: The Recipe

For any new entity:

| What to create | Where | Template |
|---------------|-------|----------|
| Model | `src/lib/db/models/<name>.model.ts` | Copy `user.model.ts` |
| Schema | `src/lib/schemas/<name>.schema.ts` | Copy `user.schema.ts` |
| Service | `src/lib/services/<name>.service.ts` | Copy `user.service.ts` |
| Handlers | `src/functions/<name>/*.ts` | Copy from `functions/users/` |
| Routes | `serverless.yml` | Add to `functions:` section |
