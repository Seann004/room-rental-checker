import { describe, expect, it } from "vitest";
import { getRules } from "@/lib/rules";

const labels = (text: string) => getRules(text).map((rule) => rule.label);

describe("getRules", () => {
  it.each([
    ["Female only. Near LRT", ["Female only"]],
    ["Ladies only, no pets", ["Female only", "No pets"]],
    ["Room for female tenant", ["Female only"]],
    ["Bilik perempuan sahaja", ["Female only"]],
    ["只限女生，包水电", ["Female only"]],
    ["Male only", ["Male only"]],
    ["Lelaki sahaja", ["Male only"]],
    ["限男生", ["Male only"]],
    ["Chinese only please", ["Chinese only"]],
    ["Prefer Malay tenant", ["Prefer Malay"]],
    ["CHINESE ONLY", ["Chinese only"]],
    ["华人优先", ["华人优先"]],
    ["No cooking allowed", ["No cooking"]],
    ["Light cooking only", ["Light cooking"]],
    ["不可煮", ["No cooking"]],
    ["Non-smoker only", ["No smoking"]],
    ["No overnight guests", ["No visitors"]],
    ["No couple", ["No couples"]],
    ["Students only", ["Students only"]],
    ["Suitable for working adults", ["For working adults"]],
  ])("reads %j", (text, expected) => {
    expect(labels(text)).toEqual(expected);
  });

  it.each([
    "Female or male welcome",
    "Fully furnished, aircond, near MRT",
    "Cooking allowed, pets ok",
    "Smoke detector installed",
    "",
  ])("finds no rule in %j", (text) => {
    expect(getRules(text)).toEqual([]);
  });

  it("does not read female as male", () => {
    expect(labels("Female only")).not.toContain("Male only");
    expect(labels("For female")).not.toContain("Male only");
  });

  it("keeps the words from the ad", () => {
    expect(getRules("LADIES ONLY")).toEqual([{ label: "Female only", phrase: "LADIES ONLY" }]);
  });
});
