import { APIGatewayProxyResult } from "aws-lambda";

export class ApiResponse {
  private static headers = { "Content-Type": "application/json" };

  private static json(statusCode: number, body: unknown): APIGatewayProxyResult {
    return { statusCode, headers: this.headers, body: JSON.stringify(body) };
  }

  static success(body: unknown) {
    return this.json(200, body);
  }

  static created(body: unknown) {
    return this.json(201, body);
  }

  static badRequest(errors: unknown) {
    return this.json(400, { errors });
  }

  static error(statusCode: number, message: string) {
    return this.json(statusCode, { message });
  }

  static serverError(message = "Internal server error") {
    return this.json(500, { message });
  }
}
