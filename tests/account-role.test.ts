import { test } from "node:test";
import assert from "node:assert/strict";
import { accountRole, memberCanAccess, signupRole } from "../src/lib/domain/account-role.ts";

test("tipo da conta: sem campo é palestrante (contas antigas)", () => {
  assert.equal(accountRole(null), "speaker");
  assert.equal(accountRole({ name: "Ana" }), "speaker");
  assert.equal(accountRole({ account: "member" }), "member");
  assert.equal(accountRole({ account: "admin" }), "speaker");
});

test("o participante só abre a própria evolução e a conta", () => {
  assert.equal(memberCanAccess("/dashboard/minha-evolucao"), true);
  assert.equal(memberCanAccess("/dashboard/conta"), true);
  assert.equal(memberCanAccess("/dashboard/conta/exportar"), true);
  assert.equal(memberCanAccess("/dashboard"), false);
  assert.equal(memberCanAccess("/dashboard/sessions/new"), false);
  assert.equal(memberCanAccess("/dashboard/contato"), false);
});

test("conta nova: convite de mentoria vira participante; senão vale a escolha", () => {
  assert.equal(signupRole("speaker", "/mentoria/abc"), "member");
  assert.equal(signupRole(undefined, "/join/PROD26"), "member");
  assert.equal(signupRole("member", "/dashboard"), "member");
  assert.equal(signupRole("speaker", "/dashboard"), "speaker");
  assert.equal(signupRole("hacker", null), "speaker");
});
