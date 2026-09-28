import assert from "node:assert/strict";
import { test } from "node:test";
import { addressSchema, registerSchema } from "./schema";

test("회원가입 주소지는 필수이며 공백만 입력할 수 없다", () => {
  assert.equal(addressSchema.safeParse(undefined).success, false);
  assert.equal(addressSchema.safeParse("   ").success, false);
  assert.equal(addressSchema.safeParse("가".repeat(201)).success, false);
  assert.equal(addressSchema.parse("  서울시 강남구 테헤란로 1, 101호  "), "서울시 강남구 테헤란로 1, 101호");

  const validRegistration = {
    username: "sample-user",
    password: "example-password",
    name: "테스트",
    phone: "01012345678",
    birthDate: "900101",
    bankName: "예시은행",
    accountHolder: "테스트",
    accountNumber: "1234567890",
  };
  assert.equal(registerSchema.safeParse(validRegistration).success, false);
  assert.equal(registerSchema.safeParse({ ...validRegistration, region: "서울시 강남구 테헤란로 1" }).success, true);
});