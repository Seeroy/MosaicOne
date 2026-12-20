import { describe, expect, test } from "bun:test";
import { strToU8, zipSync } from "fflate";
import { IMPORT_ERRORS, type ImportErrorCode } from "../../import-codes.ts";
import en from "../../../locales/en.json";
import ru from "../../../locales/ru.json";
import { isUnsafePath } from "./archive.ts";
import { FILE_LIMITS, typeOf } from "./files.ts";
import { titled } from "./items.ts";
import { KEEP_LIMITS, parseKeep } from "./keep.ts";
import { ImportProblem } from "./problem.ts";
import { parseTelegram, TELEGRAM_LIMITS } from "./telegram.ts";

const NOW = new Date("2026-12-03T10:00:00Z");

const keepNote = (fields: Record<string, unknown>): Uint8Array =>
  strToU8(
    JSON.stringify({
      title: "",
      isTrashed: false,
      createdTimestampUsec: 1_700_000_000_000_000,
      userEditedTimestampUsec: 1_700_000_100_000_000,
      ...fields,
    }),
  );

const refusal = (run: () => unknown): ImportErrorCode | null => {
  try {
    run();
    return null;
  } catch (error: unknown) {
    if (error instanceof ImportProblem) return error.code;
    throw error;
  }
};

const saved = (messages: unknown[], type = "saved_messages"): Uint8Array =>
  strToU8(JSON.stringify({ name: null, type, id: 1, messages }));

describe("a Google Keep export", () => {
  test("keeps text, check lists, labels, links, pins and dates; leaves the trash out", () => {
    const archive = zipSync({
      "Takeout/Keep/shop.json": keepNote({
        title: "Acme shopping",
        listContent: [
          { text: "chairs", isChecked: true },
          { text: "desk", isChecked: false },
        ],
        labels: [{ name: "office stuff" }],
        annotations: [{ url: "https://acme.test/desk" }],
        attachments: [{ filePath: "a.png" }],
        isPinned: true,
      }),
      "Takeout/Keep/idea.json": keepNote({
        textContent: "One line idea",
        createdTimestampUsec: 1_700_000_200_000_000,
        isArchived: true,
      }),
      "Takeout/Keep/gone.json": keepNote({ title: "gone", isTrashed: true }),
      "Takeout/Keep/blank.json": keepNote({ createdTimestampUsec: 1_700_000_300_000_000 }),
      "Takeout/Keep/broken.json": strToU8("{"),
      "Takeout/Keep/idea.html": strToU8("<p>One line idea</p>"),
      "Takeout/archive_browser.json": strToU8(JSON.stringify({ other: true })),
    });
    const parsed = parseKeep(archive, NOW);
    expect(parsed).toMatchObject({ trashed: 1, empty: 1, attachments: 1, lost: 1, broken: 1 });
    expect(parsed.items.map((item) => item.title).toSorted()).toEqual([
      "Acme shopping",
      "One line idea",
    ]);
    const shop = parsed.items.find((item) => item.title === "Acme shopping");
    expect(shop).toMatchObject({
      body: "- [x] chairs\n- [ ] desk\n\nhttps://acme.test/desk\n\n#office_stuff",
      pinned: true,
      key: "created:1700000000000000",
    });
    expect(shop?.createdAt.toISOString()).toBe("2023-11-14T22:13:20.000Z");
    expect(parsed.items.find((item) => item.title === "One line idea")).toMatchObject({
      body: "",
      archived: true,
    });
  });

  test("carries the files lying next to a note, even a note that is only a picture", () => {
    const archive = zipSync({
      "Takeout/Keep/shop.json": keepNote({
        title: "Acme receipts",
        attachments: [{ filePath: "r.jpeg" }, { filePath: "setup.exe" }, { filePath: "gone.png" }],
      }),
      "Takeout/Keep/r.jpg": strToU8("picture"),
      "Takeout/Keep/setup.exe": strToU8("program"),
      "Takeout/Keep/photo.json": keepNote({
        createdTimestampUsec: 1_700_000_200_000_000,
        attachments: [{ filePath: "desk.png" }],
      }),
      "Takeout/Keep/desk.png": strToU8("desk"),
    });
    const parsed = parseKeep(archive, NOW);
    expect(parsed).toMatchObject({ attachments: 4, lost: 2, empty: 0 });
    expect(
      parsed.items.map((item) => [item.title, item.files.map((file) => file.name)]).toSorted(),
    ).toEqual([
      ["Acme receipts", ["r.jpg"]],
      ["desk.png", ["desk.png"]],
    ]);
    const small = { ...FILE_LIMITS, entryBytes: 3 };
    expect(parseKeep(archive, NOW, KEEP_LIMITS, small)).toMatchObject({ lost: 4, empty: 1 });
    expect(typeOf("r.JPG")).toEqual({ kind: "image", mime: "image/jpeg" });
    expect(typeOf("page.html")).toEqual({ kind: "file", mime: "application/octet-stream" });
  });

  test("takes the JSON of one note without an archive", () => {
    expect(parseKeep(keepNote({ textContent: "alone" }), NOW).items).toHaveLength(1);
  });

  test("refuses what holds no notes and what is no file of ours", () => {
    expect(refusal(() => parseKeep(zipSync({ "a/b.txt": strToU8("x") }), NOW))).toBe(
      "NOTES_IMPORT_NOTHING",
    );
    expect(refusal(() => parseKeep(strToU8('{"name":"Acme"}'), NOW))).toBe("NOTES_IMPORT_NOTHING");
    expect(refusal(() => parseKeep(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]), NOW))).toBe(
      "NOTES_IMPORT_UNREADABLE",
    );
  });

  test("refuses an archive whose paths climb out of it", () => {
    for (const path of ["../evil.json", "Keep/../../evil.json", "/etc/evil.json", "C:/evil.json"]) {
      expect(isUnsafePath(path), path).toBe(true);
      expect(refusal(() => parseKeep(zipSync({ [path]: keepNote({ title: "x" }) }), NOW))).toBe(
        "NOTES_IMPORT_UNSAFE_ARCHIVE",
      );
    }
    expect(isUnsafePath("Takeout/Keep/a..b.json")).toBe(false);
  });

  test("does not inflate a bomb: the limits are checked on the declared sizes", () => {
    const big = zipSync({
      "Keep/big.json": strToU8(`{"textContent":"${"a".repeat(100_000)}"}`),
      "Keep/ok.json": keepNote({ title: "small" }),
    });
    const small = { ...KEEP_LIMITS, entryBytes: 10_000 };
    expect(parseKeep(big, NOW, small)).toMatchObject({ broken: 1, items: [{ title: "small" }] });
    const many = zipSync(
      Object.fromEntries(
        Array.from({ length: 20 }, (_, n) => [`Keep/${n}.json`, keepNote({ title: `n${n}` })]),
      ),
    );
    expect(refusal(() => parseKeep(many, NOW, { ...KEEP_LIMITS, totalBytes: 500 }))).toBe(
      "NOTES_IMPORT_TOO_LARGE",
    );
    expect(refusal(() => parseKeep(many, NOW, { ...KEEP_LIMITS, entries: 5 }))).toBe(
      "NOTES_IMPORT_TOO_LARGE",
    );
  });

  test("an archive that lies about a size does not grow past it", () => {
    const archive = zipSync({ "Keep/liar.json": keepNote({ textContent: "a".repeat(5_000) }) });
    const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
    // the unpacked size in the central directory, 24 bytes into its entry
    for (let at = 0; at < archive.length - 4; at += 1) {
      if (view.getUint32(at, true) === 0x02014b50) view.setUint32(at + 24, 10, true);
    }
    // whatever fits into the declared ten bytes is not a note
    expect(refusal(() => parseKeep(archive, NOW))).toBe("NOTES_IMPORT_NOTHING");
  });
});

const message = (id: number, text: unknown, extra: Record<string, unknown> = {}) => ({
  id,
  type: "message",
  date: "2023-11-14T22:13:20",
  date_unixtime: "1700000000",
  text,
  ...extra,
});

describe("a Telegram export", () => {
  test("turns saved messages into notes, with hidden links and who it came from", () => {
    const parsed = parseTelegram(
      saved([
        message(1, "Book the Acme room"),
        message(2, ["See ", { type: "text_link", text: "the plan", href: "https://acme.test/p" }]),
        message(3, "Long story\nwith a second line", { forwarded_from: "Alex" }),
        message(4, "", { photo: "photos/1.jpg" }),
        { id: 5, type: "service", text: "" },
        { nonsense: true },
      ]),
      NOW,
    );
    expect(parsed).toMatchObject({ empty: 1, attachments: 1, lost: 1, broken: 1 });
    expect(parsed.items.map((item) => [item.title, item.body])).toEqual([
      ["Book the Acme room", ""],
      ["See [the plan](https://acme.test/p)", ""],
      ["Long story", "Long story\nwith a second line\n\n— Alex"],
    ]);
    expect(parsed.items[0]?.key).toBe("message:1:1700000000");
  });

  test("reads the export of the whole account and a zip of the folder, saved messages only", () => {
    const account = {
      chats: {
        list: [
          { type: "personal_chat", messages: [message(1, "someone else")] },
          { type: "saved_messages", messages: [message(2, "mine")] },
        ],
      },
    };
    const archive = zipSync({ "ChatExport/result.json": strToU8(JSON.stringify(account)) });
    expect(parseTelegram(archive, NOW).items.map((item) => item.title)).toEqual(["mine"]);
  });

  test("carries photos and documents of a zipped folder, under the name the document had", () => {
    const messages = saved([
      message(1, "Acme contract", { file: "files/file_1.pdf", file_name: "Contract.pdf" }),
      message(2, "", { photo: "photos/1.jpg" }),
      message(3, "too big", { file: "(File not included. Change data exporting settings)" }),
    ]);
    const parsed = parseTelegram(
      zipSync({
        "ChatExport/result.json": messages,
        "ChatExport/files/file_1.pdf": strToU8("pdf"),
        "ChatExport/photos/1.jpg": strToU8("photo"),
      }),
      NOW,
    );
    expect(parsed).toMatchObject({ attachments: 3, lost: 1, empty: 0 });
    expect(parsed.items.map((item) => [item.title, item.files.map((file) => file.name)])).toEqual([
      ["Acme contract", ["Contract.pdf"]],
      ["1.jpg", ["1.jpg"]],
      ["too big", []],
    ]);
  });

  test("refuses another chat, an empty export, a broken file and an oversized one", () => {
    expect(refusal(() => parseTelegram(saved([message(1, "hi")], "personal_chat"), NOW))).toBe(
      "NOTES_IMPORT_WRONG_CHAT",
    );
    expect(refusal(() => parseTelegram(saved([]), NOW))).toBe("NOTES_IMPORT_NOTHING");
    expect(refusal(() => parseTelegram(strToU8("not json"), NOW))).toBe("NOTES_IMPORT_UNREADABLE");
    const archive = zipSync({ "result.json": saved([message(1, "a".repeat(1_000))]) });
    expect(
      refusal(() => parseTelegram(archive, NOW, { ...TELEGRAM_LIMITS, entryBytes: 100 })),
    ).toBe("NOTES_IMPORT_TOO_LARGE");
  });
});

describe("what a note is made of", () => {
  test("a long first line is shortened for the title and kept whole in the text", () => {
    const line = "word ".repeat(40).trim();
    expect(titled("", line)).toEqual({ title: `${line.slice(0, 77)}...`, body: line });
    expect(titled("  ", "  ")).toBeNull();
  });

  test("every refusal is worded in both languages", () => {
    for (const code of IMPORT_ERRORS) {
      for (const words of [ru.errors[code], en.errors[code]]) {
        expect(words.title, code).toBeTruthy();
        expect(words.explanation, code).toBeTruthy();
        expect(words.action, code).toBeTruthy();
      }
    }
  });
});
