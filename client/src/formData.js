export function updateFormDetails(forms, id, { name, description }) {
  return forms.map((form) => form.id === id ? { ...form, name, description } : form);
}
