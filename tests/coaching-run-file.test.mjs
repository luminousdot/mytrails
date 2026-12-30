// Reading a run from a watch's file (src/lib/coaching/runFile.ts), with files made here. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { crc32, deflateRawSync } from "node:zlib";
import { FitBaseType as T, FitEncoder } from "fit-file-parser/encoder";
import { readRunFile } from "../src/lib/coaching/runFile.ts";

const start = new Date("2026-12-27T22:30:00Z");
const f = (number, size, baseType, value) => ({ number, size, baseType, value });
const time = (d) => FitEncoder.toFitTimestamp(d);
function fit({ sports = [1], zone = 3600, laps = 2, distance = 12340_00 } = {}) {
  const e = new FitEncoder();
  e.writeMessage(0, [f(0, 1, T.Enum, 4), f(4, 4, T.Uint32, time(start))]);
  for (let i = 0; i < laps; i++)
    e.writeMessage(19, [f(253, 4, T.Uint32, time(start)), f(2, 4, T.Uint32, time(start)), f(8, 4, T.Uint32, 1800_000), f(9, 4, T.Uint32, 6170_00), f(21, 2, T.Uint16, 210), f(15, 1, T.Uint8, 140 + i)]);
  for (const sport of sports)
    e.writeMessage(18, [f(253, 4, T.Uint32, time(start)), f(2, 4, T.Uint32, time(start)), f(5, 1, T.Enum, sport), f(7, 4, T.Uint32, 4000_000), f(8, 4, T.Uint32, 3600_400),
      f(9, 4, T.Uint32, distance), f(22, 2, T.Uint16, 420), f(16, 1, T.Uint8, 148)]);
  const end = time(new Date(+start + 4000_000));
  e.writeMessage(34, [f(253, 4, T.Uint32, end), f(5, 4, T.Uint32, end + zone), f(1, 2, T.Uint16, 1)]);
  return new Uint8Array(e.close());
}
/** Points north along a meridian, about 11.1 m apart. */
const gpx = (points, { type = "running", times = true } = {}) => new TextEncoder().encode(
  `<?xml version="1.0"?><gpx version="1.1"><trk><name>x</name><type>${type}</type><trkseg>${points.map(([s, ele, hr], i) =>
    `<trkpt lat="${43 + i * 0.0001}" lon="21"><ele>${ele}</ele>${times ? `<time>${new Date(+start + s * 1000).toISOString()}</time>` : ""}` +
    `${hr ? `<extensions><ns3:TrackPointExtension><ns3:hr>${hr}</ns3:hr></ns3:TrackPointExtension></extensions>` : ""}</trkpt>`).join("")}</trkseg></trk></gpx>`);
function zip(files) {
  const [bodies, list] = [[], []];
  let at = 0;
  for (const [name, data] of files) {
    const [n, packed] = [Buffer.from(name), deflateRawSync(data)];
    const h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(8, 4); h.writeUInt32LE(crc32(data), 10); h.writeUInt32LE(packed.length, 14); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(n.length, 22);
    bodies.push(Buffer.from("PK\x03\x04"), h, n, packed);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    list.push(Buffer.from("PK\x01\x02\x14\x00"), h, tail, n);
    at += 30 + n.length + packed.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22);
  end.write("PK\x05\x06"); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...bodies, dir, end]));
}
const problem = async (bytes) => (await readRunFile(bytes)).problem;

test("a FIT file: the watch's totals without pauses, its laps, and the day on the wrist", async () => {
  const { run } = await readRunFile(fit());
  assert.deepEqual({ ...run, laps: run.laps.length }, { start: start.toISOString(), day: "2026-12-27", seconds: 3600, km: 12.34, climb: 420, heart: 148, laps: 2 });
  assert.deepEqual(run.laps[1], { seconds: 1800, km: 6.17, climb: 210, heart: 141 });
  assert.equal((await readRunFile(fit({ zone: 7200 }))).run.day, "2026-12-28", "past midnight where the runner was");
  assert.equal((await readRunFile(fit({ laps: 1 }))).run.laps, null);
  assert.equal((await readRunFile(fit({ distance: 0 }))).run.km, null, "no distance is not 0 km");
});

test("a ride is refused, and a run is found next to one", async () => {
  assert.equal(await problem(fit({ sports: [2] })), "sport");
  assert.equal((await readRunFile(fit({ sports: [2, 1] }))).run.seconds, 3600);
});

test("a GPX file: pauses left out, noise is not climb", async () => {
  const points = Array.from({ length: 101 }, (_, i) => [i * 4, 100 + (i % 2) * 2 + (i > 50 ? 60 : 0), 150]);
  const { run } = await readRunFile(gpx(points));
  assert.deepEqual([run.seconds, run.heart, run.laps, run.day], [400, 150, null, "2026-12-27"]);
  assert.ok(Math.abs(run.km - 1.11) < 0.01, String(run.km));
  assert.ok(run.climb >= 58 && run.climb <= 64, String(run.climb));
  const paused = points.map(([s, e], i) => [s + (i > 50 ? 900 : 0), e]);
  const again = (await readRunFile(gpx(paused))).run;
  assert.deepEqual([again.seconds, again.heart], [396, null]);
});

test("a route, a ride, something else and a broken file", async () => {
  assert.equal(await problem(gpx([[0, 1], [4, 1]], { times: false })), "route");
  assert.equal(await problem(gpx([[0, 1], [4, 1]], { type: "cycling" })), "sport");
  assert.equal(await problem(new TextEncoder().encode("a photo, really")), "unknown");
  assert.equal(await problem(new Uint8Array()), "unknown");
  assert.equal(await problem(fit().slice(0, 150)), "damaged");
  const flipped = fit(); flipped[60] ^= 0xff;
  assert.equal(await problem(flipped), "damaged");
});

test("a zip with one run in it", async () => {
  assert.equal((await readRunFile(zip([["1234_ACTIVITY.fit", fit()]]))).run.km, 12.34);
  assert.equal(await problem(zip([["a.fit", fit()], ["b.fit", fit()]])), "many");
  assert.equal(await problem(zip([["a.jpg", fit()]])), "unknown");
});

test("a very long GPX doesn't take long", async () => {
  const from = Date.now();
  const { run } = await readRunFile(gpx(Array.from({ length: 108000 }, (_, i) => [i, 500 + Math.sin(i / 900) * 300, 130])));
  assert.equal(run.seconds, 107999);
  assert.ok(Date.now() - from < 5000);
});
