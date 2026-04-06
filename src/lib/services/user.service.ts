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
