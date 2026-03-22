export function parseFieldList(fieldList) {
  const fields = String(fieldList)
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean);

  if (fields.length === 0) {
    throw new Error("At least one field must be provided");
  }

  return fields;
}

export function getNestedValue(record, path) {
  return String(path)
    .split(".")
    .reduce((current, segment) => {
      if (current === null || current === undefined) {
        return undefined;
      }

      return current[segment];
    }, record);
}
