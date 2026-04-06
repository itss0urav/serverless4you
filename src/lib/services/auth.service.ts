import bcrypt from "bcryptjs";
import { UserModel } from "@lib/db/models/user.model";
import { JwtService } from "@lib/utils/jwt";
import { ServiceError } from "@lib/errors/service-error";
import { RegisterInput, LoginInput } from "@lib/schemas/auth.schema";

export class AuthService {
  static async register(input: RegisterInput) {
    const existing = await UserModel.findOne({ email: input.email });
    if (existing) throw new ServiceError(409, "Email already exists");

    const hashedPassword = await bcrypt.hash(input.password, 10);
    const user = await UserModel.create({ ...input, password: hashedPassword });

    return { token: JwtService.sign(user.userId), user: user.toJSON() };
  }

  static async login(input: LoginInput) {
    const user = await UserModel.findOne({ email: input.email }).select("+password");
    if (!user) throw new ServiceError(401, "Invalid credentials");

    const valid = await bcrypt.compare(input.password, user.password);
    if (!valid) throw new ServiceError(401, "Invalid credentials");

    return { token: JwtService.sign(user.userId), user: user.toJSON() };
  }
}
