// Pays the hulog for every demo member who is in the circle and hasn't paid this round.
// Usage (from frontend/): node scripts/demo-pay.mjs <circleId>
import fs from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { paths, log, read, invoke, addr, u32, readContractIdFromEnv } from "./lib.mjs";

const arg = process.argv[2];
if (arg === undefined || !/^\d+$/.test(arg)) {
  console.error("usage: node scripts/demo-pay.mjs <circleId>");
  process.exit(1);
}
const id = Number(arg);
const contractId = readContractIdFromEnv();
const members = JSON.parse(fs.readFileSync(paths.members, "utf8"));

let circle = await read(contractId, "get_circle", u32(id));
log(`circle ${id} "${circle.name}" round ${circle.round}/${circle.members.length} completed=${circle.completed}`);
if (circle.completed) {
  log("circle completed, nothing to pay");
  process.exit(0);
}
log(`paying round ${circle.round + 1} of ${circle.members.length} (0-based round ${circle.round}) for circle ${id}`);

for (const m of members) {
  circle = await read(contractId, "get_circle", u32(id));
  if (circle.completed) break;
  if (!circle.members.includes(m.public)) { log(`skip ${m.name}: not in circle`); continue; }
  if (circle.paid.includes(m.public)) { log(`skip ${m.name}: already paid this round`); continue; }
  const r = await invoke(Keypair.fromSecret(m.secret), contractId, "contribute", u32(id), addr(m.public));
  log(`${m.name} paid hulog, payout fired: ${r.value}`, "tx", r.hash);
}

circle = await read(contractId, "get_circle", u32(id));
log(`now round ${circle.round}, paid this round: ${circle.paid.length}, payouts: ${circle.payouts.length}, completed=${circle.completed}`);
