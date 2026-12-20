import type { IncomingMessage, ServerResponse } from "node:http";
import { concordeDemo } from "./concorde-demo.ts";
import { concordeField } from "./concorde-field.ts";

export function concordeEndpoint(
  req: IncomingMessage,
  res: ServerResponse,
  operation: string,
) {
  // Any explicitly configured field mode goes only to the independently verified
  // field lane. Missing or invalid field secrets never fall back to another DB.
  return process.env.CONCORDE_FIELD_MODE !== undefined
    ? concordeField(req, res, operation)
    : concordeDemo(req, res, operation);
}
