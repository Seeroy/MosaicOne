import { describe, expect, test } from "bun:test";
import { fillEnv } from "./env-file.ts";

const fills = { KEY: () => "fresh" };

describe("fillEnv", () => {
  test("fills an empty variable in place", () => {
    expect(fillEnv("A=1\nKEY=\nB=2\n", fills)).toEqual({
      text: "A=1\nKEY=fresh\nB=2\n",
      added: ["KEY"],
    });
  });

  test("appends a missing variable", () => {
    expect(fillEnv("A=1\n", fills)).toEqual({ text: "A=1\nKEY=fresh\n", added: ["KEY"] });
  });

  test("never rotates a variable that is already set", () => {
    expect(fillEnv("KEY=keep\n", fills)).toEqual({ text: "KEY=keep\n", added: [] });
  });
});

describe("fillEnv for the Redis password", () => {
  const redis = { REDIS_PASSWORD: () => "fresh-hex" };

  test("adds the password to an env file made before it existed", () => {
    expect(fillEnv("POSTGRES_PASSWORD=pg\n", redis)).toEqual({
      text: "POSTGRES_PASSWORD=pg\nREDIS_PASSWORD=fresh-hex\n",
      added: ["REDIS_PASSWORD"],
    });
  });

  test("keeps the password of a running hub", () => {
    expect(fillEnv("REDIS_PASSWORD=in-use\n", redis).added).toEqual([]);
  });
});
