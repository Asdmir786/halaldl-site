import assert from "node:assert/strict";
import test from "node:test";
import { downloadVariants, publicFormat, safeThumbnail, type WorkerFormat } from "../src/lib/fetch/formats.ts";

const video: WorkerFormat = { format_id: "137", ext: "mp4", height: 1080, vcodec: "avc1", acodec: "none", filesize: 10_000 };
const audio: WorkerFormat = { format_id: "140", ext: "m4a", vcodec: "none", acodec: "aac", filesize: 1000 };
test("silent streams remain available while video with audio is the default when possible", () => {
  const silent = downloadVariants([video], "anonymous");
  assert.equal(silent.length, 1);
  assert.equal(silent[0].deliveryMode, "video_only");
  assert.equal(silent[0].hasAudio, false);
  const result = downloadVariants([video, audio], "anonymous");
  assert.equal(result[0].selector, "137+140");
  assert.equal(result[0].filesize, 11_000);
  assert.equal(result[0].hasAudio, true);
  assert.equal("selector" in publicFormat(result[0]), false);
  assert.equal(result[1].mediaType, "audio");
  assert.equal(result[1].ext, "m4a");
  assert.equal(result[2].deliveryMode, "video_only");
  assert.equal(result[2].selector, "137");
});
test("quality caps and combined file-size limits are enforced", () => {
  assert.equal(downloadVariants([{ ...video, height: 2160 }, audio], "anonymous").filter(f => f.mediaType === "video").length, 0);
  assert.equal(downloadVariants([{ ...video, height: 2160 }, audio], "free")[0].height, 2160);
  assert.equal(downloadVariants([{ ...video, filesize: 200 * 1048576 }, audio], "anonymous").filter(f => f.deliveryMode === "video_audio").length, 0);
});
test("muxed files retain audio and unsafe selectors never enter choices", () => {
  const formats = downloadVariants([{ ...video, acodec: "aac" }, { ...video, format_id: "--exec" }], "anonymous");
  assert.equal(formats[0].selector, "137");
  assert.deepEqual(formats.map(f => f.deliveryMode), ["video_audio", "audio", "video_only"]);
  assert.equal(formats[1].ext, "m4a");
  assert.equal(formats[1].filesize, null);
  assert.equal(formats[2].hasAudio, false);
  assert.equal(formats[2].filesize, null);
});
test("Instagram silent DASH formats work without inventing audio or guessing missing codecs", () => {
  const formats = downloadVariants([{ format_id: "0", ext: "mp4", acodec: "none" }, { format_id: "dash-1v", ext: "mp4", height: 1080, vcodec: "vp9", acodec: "none" }], "anonymous");
  assert.equal(formats.length, 1);
  assert.equal(formats[0].selector, "dash-1v");
  assert.equal(formats[0].deliveryMode, "video_only");
});
test("unknown sizes are honest and missing codecs are not called audio", () => {
  const [f] = downloadVariants([{ ...video, filesize: undefined }, audio], "anonymous");
  assert.equal(f.filesize, null);
  assert.deepEqual(downloadVariants([{ format_id: "x", ext: "mp4", acodec: "aac" }], "anonymous"), []);
});
test("portrait video is labeled by its shorter side and still respects the guest cap", () => {
  const ladder = [
    { format_id: "ig1080", ext: "mp4", width: 1080, height: 1920, vcodec: "avc1", acodec: "none", filesize: 20_000 },
    { format_id: "ig720", ext: "mp4", width: 720, height: 1280, vcodec: "avc1", acodec: "none", filesize: 12_000 },
    { format_id: "ig540", ext: "mp4", width: 540, height: 960, vcodec: "avc1", acodec: "none", filesize: 8_000 },
    { format_id: "ig360", ext: "mp4", width: 360, height: 640, vcodec: "avc1", acodec: "none", filesize: 4_000 },
    { format_id: "ig4k", ext: "mp4", width: 2160, height: 3840, vcodec: "avc1", acodec: "none", filesize: 40_000 },
    audio,
  ];
  const guest = downloadVariants(ladder, "anonymous").filter(f => f.deliveryMode === "video_only");
  assert.deepEqual(guest.map(f => f.label), ["1080p", "720p", "540p", "360p"]);
  assert.equal(downloadVariants(ladder, "free").some(f => f.label === "2160p"), true);
});
test("thumbnails must use known HTTPS media hosts", () => {
  assert.equal(safeThumbnail("https://i.ytimg.com/vi/example/default.jpg"), "https://i.ytimg.com/vi/example/default.jpg");
  assert.equal(safeThumbnail("https://scontent.cdninstagram.com/v/t51.2885-15/x.jpg"), "https://scontent.cdninstagram.com/v/t51.2885-15/x.jpg");
  for (const url of ["http://i.ytimg.com/x", "https://127.0.0.1/x", "https://i.ytimg.com.evil.test/x", "https://user:pass@i.ytimg.com/x", "https://i.ytimg.com:444/x"]) assert.equal(safeThumbnail(url), null);
});
test("Instagram image and ZIP formats stay labeled as still media", () => {
  const image = downloadVariants([{ format_id: "igimg", ext: "png", width: 1080, height: 1350, vcodec: "igimg", acodec: "none", filesize: 420_000 }], "anonymous");
  assert.equal(image.length, 1);
  assert.equal(image[0].deliveryMode, "image");
  assert.equal(image[0].mediaType, "image");
  assert.equal(image[0].hasAudio, false);
  assert.equal(image[0].filesize, 420_000);
  const zip = downloadVariants([{ format_id: "igzip", ext: "zip", vcodec: "igzip", acodec: "none", filesize: 2_000_000 }], "anonymous");
  assert.equal(zip[0].deliveryMode, "archive");
  assert.equal(zip[0].mediaType, "archive");
});
