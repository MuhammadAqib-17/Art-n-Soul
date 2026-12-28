"use client";

import { useState } from "react";
import { setUserRole } from "@/services/actions/commerce";
import type { FieldErrors } from "@/validations";
import { Button } from "../ui/button";
import { Input, Select } from "../ui/field";
import { useAction } from "./controls";

export function TeamForm() {
  const { pending, perform } = useAction();
  const [errors, setErrors] = useState<FieldErrors>({});
  return (
    <form noValidate className="grid gap-5" onSubmit={(e) => { e.preventDefault(); const node = e.currentTarget; setErrors({}); perform(() => setUserRole(Object.fromEntries(new FormData(node))), () => node.reset(), (r) => setErrors(r.errors ?? {})); }}>
      <Input label="Email" name="email" type="email" required error={errors.email} hint="They create a normal account on the website first." />
      <Select label="Access" name="role"><option value="staff">Staff</option><option value="admin">Administrator</option></Select>
      <Button type="submit" size="sm" pending={pending}>Give access</Button>
    </form>
  );
}
