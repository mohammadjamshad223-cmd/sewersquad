import { describe, expect, it } from "vitest";
import { withNeonDefaults } from "@/server/db";

describe("withNeonDefaults", () => {
  it("adds a cold-start connect timeout to Neon URLs", () => {
    const url = withNeonDefaults("postgresql://u:p@ep-x-pooler.us-east-2.aws.neon.tech/db?sslmode=require");
    expect(new URL(url!).searchParams.get("connect_timeout")).toBe("15");
    expect(new URL(url!).searchParams.get("sslmode")).toBe("require");
  });
  it("keeps a timeout the URL already sets", () => {
    const url = "postgresql://u:p@ep-x.us-east-2.aws.neon.tech/db?connect_timeout=30";
    expect(withNeonDefaults(url)).toBe(url);
  });
  it("leaves other hosts and empty values alone", () => {
    const url = "postgresql://u:p@localhost:5432/db?schema=public";
    expect(withNeonDefaults(url)).toBe(url);
    expect(withNeonDefaults(undefined)).toBeUndefined();
  });
});
