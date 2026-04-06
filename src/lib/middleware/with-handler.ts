import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { Database } from "@lib/db/connection";
import { ApiResponse } from "@lib/utils/api-response";
import { ServiceError } from "@lib/errors/service-error";

export type HandlerFn = (event: APIGatewayProxyEvent) => Promise<APIGatewayProxyResult>;

export const withHandler = (fn: HandlerFn): HandlerFn => {
  return async (event) => {
    try {
      await Database.connect();
      return await fn(event);
    } catch (err) {
      if (err instanceof ServiceError) return ApiResponse.error(err.statusCode, err.message);
      console.error(err);
      return ApiResponse.serverError();
    }
  };
};
