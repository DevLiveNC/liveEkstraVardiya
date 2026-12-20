import type { IncomingMessage, ServerResponse } from "node:http";
import { concordeEndpoint } from "./concorde-endpoint.ts";

export = (req: IncomingMessage, res: ServerResponse) =>
  concordeEndpoint(
    req,
    res,
    new URL(req.url ?? "/", "http://local.invalid").searchParams.get(
      "__concorde_op",
    ) ?? "",
  );
