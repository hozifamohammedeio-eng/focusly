/** Only what these helpers need from a form, so they can be tested without a browser. */
type PasswordForm = { elements: { namedItem(name: string): unknown } };
const field = (form: PasswordForm, name: string) => form.elements.namedItem(name) as HTMLInputElement | null;

/** Called on submit: blocks the form while the two passwords differ. */
export function markPasswordMismatch(form: PasswordForm, message: string) {
  field(form, "confirm")?.setCustomValidity(field(form, "password")?.value === field(form, "confirm")?.value ? "" : message);
}

/**
 * Called on every edit. A custom error stays on the field until it is cleared, and while it is there the browser
 * stops the submit before onSubmit can compare the passwords again, so the form would stay blocked until a refresh.
 */
export function clearPasswordMismatch(form: PasswordForm) {
  field(form, "confirm")?.setCustomValidity("");
}
