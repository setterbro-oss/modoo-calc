// Small DOM helpers used by the calculator pages. No calculation happens here.
import { parseNumberInput } from "./parse.js";

export function renderRows(container, rows) {
  container.replaceChildren(
    ...rows.map(({ label, value }) => {
      const line = document.createElement("p");
      line.append(`${label} `);
      const strong = document.createElement("strong");
      strong.textContent = value;
      line.append(strong);
      return line;
    })
  );
  container.hidden = false;
}

export function showError(errorEl, resultEl, message) {
  if (resultEl) resultEl.hidden = true;
  errorEl.textContent = message;
  errorEl.hidden = false;
}

export function clearError(errorEl) {
  errorEl.textContent = "";
  errorEl.hidden = true;
}

export function isInputError(error) {
  return error instanceof RangeError || error instanceof TypeError;
}

export function numberField(form, name) {
  return parseNumberInput(String(new FormData(form).get(name) ?? ""));
}

export function textField(form, name) {
  return String(new FormData(form).get(name) ?? "");
}

export function pad2(value) {
  return String(value).padStart(2, "0");
}

/** Today's date on the visitor's device as "YYYY-MM-DD". */
export function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/**
 * Wire a form: `compute(form)` returns rows [{label, value}] or throws a TypeError/RangeError
 * whose message is shown to the visitor.
 */
export function wireForm(form, compute) {
  const result = form.querySelector(".result");
  const error = form.querySelector(".error");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      renderRows(result, compute(form));
      clearError(error);
    } catch (caught) {
      if (!isInputError(caught)) throw caught;
      showError(error, result, caught.message);
    }
  });
}
