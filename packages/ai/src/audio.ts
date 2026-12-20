import type {
  ChatCompletionContentPart,
  ChatCompletionContentPartInputAudio,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";

// What a recording is, read from its bytes: a declared type or a file name is only a hint

export const AUDIO_FORMATS = ["wav", "mp3", "ogg", "flac", "m4a", "aac", "aiff", "webm"] as const;
export type AudioFormat = (typeof AUDIO_FORMATS)[number];

/** What `input_audio` takes at an OpenAI-compatible provider that does not say otherwise */
const DEFAULT_INPUT_AUDIO: readonly AudioFormat[] = ["wav", "mp3"];

const ascii = (bytes: Uint8Array, from: number, to: number): string =>
  String.fromCharCode(...bytes.subarray(from, to));

export function sniffAudio(bytes: Uint8Array): AudioFormat | null {
  const head = ascii(bytes, 0, 4);
  if (head === "OggS") return "ogg";
  if (head === "fLaC") return "flac";
  if (head === "RIFF" && ascii(bytes, 8, 12) === "WAVE") return "wav";
  if (head === "FORM" && ascii(bytes, 8, 11) === "AIF") return "aiff";
  if (ascii(bytes, 4, 8) === "ftyp") return "m4a";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)
    return "webm";
  if (head.startsWith("ID3")) return "mp3";
  // an MPEG frame starts with eleven set bits, the layer bits tell ADTS AAC from MP3
  const second = bytes[1] ?? 0;
  if (bytes[0] === 0xff && (second & 0xe0) === 0xe0) return (second & 0x06) === 0 ? "aac" : "mp3";
  return null;
}

const WAV_HEADER = 44;

/** only adds a header, nothing is reencoded */
export function wavOfPcm(samples: Uint8Array, rate: number): Uint8Array {
  const file = new Uint8Array(WAV_HEADER + samples.byteLength);
  const view = new DataView(file.buffer);
  const tag = (at: number, name: string): void => file.set(new TextEncoder().encode(name), at);
  tag(0, "RIFF");
  view.setUint32(4, WAV_HEADER - 8 + samples.byteLength, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  // uncompressed, one channel, two bytes a sample
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, samples.byteLength, true);
  file.set(samples, WAV_HEADER);
  return file;
}

export interface OggOpusInfo {
  channels: number;
  seconds: number;
}

const OGG_HEADER = 27;
const OPUS_HEAD = 19;
// Opus counts its positions at 48 kHz whatever the input rate was
const OPUS_RATE = 48_000;

/** Channels and length of an Ogg Opus recording, walked page by page; null when it is anything else */
export function readOggOpus(bytes: Uint8Array): OggOpusInfo | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  let head: { channels: number; preSkip: number } | null = null;
  let last = 0n;
  while (offset + OGG_HEADER <= bytes.byteLength && ascii(bytes, offset, offset + 4) === "OggS") {
    const body = offset + OGG_HEADER + view.getUint8(offset + 26);
    if (body > bytes.byteLength) break;
    const size = bytes
      .subarray(offset + OGG_HEADER, body)
      .reduce((total, lacing) => total + lacing, 0);
    if (head === null) {
      if (body + OPUS_HEAD > bytes.byteLength || ascii(bytes, body, body + 8) !== "OpusHead")
        return null;
      head = { channels: view.getUint8(body + 9), preSkip: view.getUint16(body + 10, true) };
    }
    const position = view.getBigInt64(offset + 6, true);
    // -1 marks a page on which no packet ends
    if (position > last) last = position;
    offset = body + size;
  }
  if (head === null) return null;
  return {
    channels: head.channels,
    seconds: Math.max(Number(last) - head.preSkip, 0) / OPUS_RATE,
  };
}

type WireFormat = ChatCompletionContentPartInputAudio["input_audio"]["format"];

// the SDK names two formats, other providers take more under the same field
const isWireFormat = (format: string): format is WireFormat =>
  AUDIO_FORMATS.some((known) => known === format);

export function audioPart(bytes: Uint8Array, format: AudioFormat): ChatCompletionContentPart {
  const data = Buffer.from(bytes).toString("base64");
  if (!isWireFormat(format)) throw new Error(`unknown audio format ${String(format)}`);
  return { type: "input_audio", input_audio: { data, format } };
}

interface Hearing {
  capabilities: { audio: boolean };
  adapter: { audioFormats?: readonly AudioFormat[] | undefined };
}

/** Whether a recording of this format can be handed to the model itself */
export const hearsAudio = (role: Hearing, format: string): boolean =>
  role.capabilities.audio &&
  (role.adapter.audioFormats ?? DEFAULT_INPUT_AUDIO).some((known) => known === format);

/** The messages without the recordings `keep` refuses, the words around them stay */
export function filterAudio(
  messages: readonly ChatCompletionMessageParam[],
  keep: (format: string) => boolean,
): { messages: ChatCompletionMessageParam[]; heard: boolean } {
  let heard = false;
  const filtered = messages.map((message) => {
    if (message.role !== "user" || typeof message.content === "string") return message;
    const content = message.content.filter((part) => {
      if (part.type !== "input_audio") return true;
      const kept = keep(part.input_audio.format);
      heard ||= kept;
      return kept;
    });
    return { ...message, content };
  });
  return { messages: filtered, heard };
}
