import { test, expect } from "@playwright/test";
import { numberToInput, parseDecimalInput, parseMoneyInput } from "@/lib/form-number";
import {
  appointmentToFormInput,
  makeAppointmentFormSchema,
} from "@/components/appointment-form-schema";

const schema = makeAppointmentFormSchema((key) => key);
const errorsOf = (values: object) => {
  const result = schema.safeParse(values);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
};

test.describe("numbers typed in a form", () => {
  test("decimals with a point or a comma", () => {
    expect(parseDecimalInput("36.5")).toBe(36.5);
    expect(parseDecimalInput(" 36,5 ")).toBe(36.5);
    expect(parseDecimalInput("3,250")).toBe(3.25);
    expect(parseDecimalInput("48.123456")).toBe(48.123456);
    expect(parseDecimalInput("36,")).toBe(36);
    expect(parseDecimalInput(12)).toBe(12);
  });

  test("an empty box is not 0", () => {
    for (const empty of ["", "  ", null, undefined]) expect(parseDecimalInput(empty)).toBeUndefined();
  });

  test("text that is not a number is NaN, never a silent empty", () => {
    for (const bad of ["38 c", "abc", "1.2.3", "1e3", "0x10", "-", ".", "Infinity"]) {
      expect(parseDecimalInput(bad), bad).toBeNaN();
    }
  });

  test("prices", () => {
    expect(parseMoneyInput("1 500")).toBe(1500);
    expect(parseMoneyInput("1\u202f500,50")).toBe(1500.5);
    expect(parseMoneyInput("25,5")).toBe(25.5);
    expect(parseMoneyInput("1,500")).toBeNaN();
    expect(parseMoneyInput("0")).toBe(0);
  });

  test("stored number to box text", () => {
    expect(numberToInput(0)).toBe("0");
    expect(numberToInput(undefined)).toBe("");
  });
});

test.describe("visit form schema", () => {
  test("a new empty visit is valid and sends no numbers", () => {
    const result = schema.safeParse(appointmentToFormInput());
    expect(result.success).toBe(true);
    expect(result.data?.temperature).toBeUndefined();
    expect(result.data?.cost).toBeUndefined();
    expect(schema.safeParse({}).success).toBe(true);
  });

  test("converts the text boxes and keeps every decimal", () => {
    const result = schema.safeParse({ ...appointmentToFormInput(), head: "48,125", arm: "15.375", height: "110" });
    expect(result.data).toMatchObject({ head: 48.125, arm: 15.375, height: 110 });
  });

  const limits: [string, number, number, string][] = [
    ["temperature", 30, 45, "temperatureRange"],
    ["pulse", 20, 300, "pulseRange"],
    ["sao2", 0, 100, "sao2Range"],
    ["systolic", 30, 300, "systolicRange"],
    ["diastolic", 20, 200, "diastolicRange"],
    ["respiratory", 5, 80, "respiratoryRange"],
  ];
  for (const [field, min, max, message] of limits) {
    test(`${field} has the limits of the server`, () => {
      expect(errorsOf({ [field]: String(min) })).toEqual({});
      expect(errorsOf({ [field]: String(max) })).toEqual({});
      expect(errorsOf({ [field]: String(min - 1) })).toEqual({ [field]: message });
      expect(errorsOf({ [field]: String(max + 1) })).toEqual({ [field]: message });
    });
  }

  test("text in a number box is an error on that field", () => {
    expect(errorsOf({ weight: "12 kg", cost: "1,500" })).toEqual({
      weight: "invalidNumber",
      cost: "invalidNumber",
    });
  });
});
