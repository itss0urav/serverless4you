import jwt from "jsonwebtoken";

export interface JwtPayload {
  userId: string;
}

export class JwtService {
  private static get secret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET environment variable is not set");
    return secret;
  }

  static sign(userId: string): string {
    return jwt.sign({ userId }, this.secret, { expiresIn: "7d" });
  }

  static verify(token: string): JwtPayload {
    return jwt.verify(token, this.secret) as JwtPayload;
  }
}
