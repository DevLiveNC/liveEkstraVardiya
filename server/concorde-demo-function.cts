import type { IncomingMessage, ServerResponse } from "node:http";
import { concordeDemo } from "./concorde-demo.ts";

export = (req: IncomingMessage, res: ServerResponse) =>
  concordeDemo(
    req,
    res,
    new URL(req.url ?? "/", "http://local.invalid").searchParams.get(
      "__concorde_op",
    ) ?? "",
  );
