import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { JwtService, JwtPayload } from "@lib/utils/jwt";
import { ApiResponse } from "@lib/utils/api-response";
import { Database } from "@lib/db/connection";
import { ServiceError } from "@lib/errors/service-error";

export type AuthenticatedEvent = APIGatewayProxyEvent & { auth: JwtPayload };
type AuthHandlerFn = (event: AuthenticatedEvent) => Promise<APIGatewayProxyResult>;

export const withAuth = (fn: AuthHandlerFn): ((event: APIGatewayProxyEvent) => Promise<APIGatewayProxyResult>) => {
  return async (event) => {
    try {
      const header = event.headers.authorization || event.headers.Authorization;
      if (!header?.startsWith("Bearer ")) {
        return ApiResponse.error(401, "Missing or invalid authorization header");
      }

      const [, payload] = await Promise.all([
        Database.connect(),
        Promise.resolve(JwtService.verify(header.slice(7))),
      ]);

      const authEvent = Object.assign(event, { auth: payload }) as AuthenticatedEvent;
      return await fn(authEvent);
    } catch (err) {
      if (err instanceof ServiceError) return ApiResponse.error(err.statusCode, err.message);
      if (err instanceof Error && err.name === "JsonWebTokenError") return ApiResponse.error(401, "Invalid token");
      if (err instanceof Error && err.name === "TokenExpiredError") return ApiResponse.error(401, "Token expired");
      console.error(err);
      return ApiResponse.serverError();
    }
  };
};
