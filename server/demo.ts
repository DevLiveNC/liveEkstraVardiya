import { z } from "zod";
import { db } from "./core.ts";

const request = z
  .object({
    sampleName: z
      .string()
      .trim()
      .regex(/^TEST TESIS [0-9]{2,6}$/),
    category: z.enum(["hotel", "restaurant", "event", "catering", "casino"]),
    facilityCount: z.number().int().min(1).max(20),
  })
  .strict();

export async function pilotDemo(raw: unknown) {
  const x = request.parse(raw);
  const { rows } = await db.query(
    `insert into pilot_demo_requests(sample_name,category,facility_count)
     values ($1,$2,$3)
     on conflict (sample_name,category,facility_count) do update set sample_name=excluded.sample_name
     returning id`,
    [x.sampleName, x.category, x.facilityCount],
  );
  return { reference: rows[0].id };
}
