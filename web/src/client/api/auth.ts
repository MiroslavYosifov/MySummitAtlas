/** Send a sign-in form. The answer has a null error when it worked, and is null when the server failed. */
export async function submitSignIn(form: HTMLFormElement): Promise<{ error: string | null } | null> {
  const fields = new URLSearchParams();
  new FormData(form).forEach((value, key) => fields.set(key, String(value)));
  const response = await fetch(form.action, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: fields,
  });
  return response.ok ? response.json() : null;
}
