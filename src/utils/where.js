import { getNestedValue } from "./fields.js";

const OPERATOR_PATTERN = /(>=|<=|!=|=|>|<)/;

export function buildWherePredicate(expression) {
  const parsed = parseWhereExpression(expression);

  return (record) => {
    const left = getNestedValue(record, parsed.field);
    return compareValues(left, parsed.operator, parsed.value);
  };
}

export function parseWhereExpression(expression) {
  const source = String(expression ?? "").trim();

  if (!source) {
    throw new Error("The --where expression cannot be empty");
  }

  const match = source.match(OPERATOR_PATTERN);
  if (!match || match.index === undefined) {
    throw new Error(`Invalid --where expression: ${source}`);
  }

  const operator = match[0];
  const field = source.slice(0, match.index).trim();
  const rawValue = source.slice(match.index + operator.length).trim();

  if (!field || !rawValue) {
    throw new Error(`Invalid --where expression: ${source}`);
  }

  return {
    field,
    operator,
    value: parseLiteral(rawValue)
  };
}

function parseLiteral(value) {
  const normalized = value.trim();

  if ((normalized.startsWith('"') && normalized.endsWith('"')) || (normalized.startsWith("'") && normalized.endsWith("'"))) {
    return normalized.slice(1, -1);
  }

  if (normalized === "true") {
    return true;
  }

  if (normalized === "false") {
    return false;
  }

  if (normalized === "null") {
    return null;
  }

  const numericValue = Number(normalized);
  if (!Number.isNaN(numericValue) && normalized !== "") {
    return numericValue;
  }

  return normalized;
}

export function compareValues(left, operator, right) {
  switch (operator) {
    case "=":
      return left === right;
    case "!=":
      return left !== right;
    case ">":
      return isComparable(left, right) && left > right;
    case "<":
      return isComparable(left, right) && left < right;
    case ">=":
      return isComparable(left, right) && left >= right;
    case "<=":
      return isComparable(left, right) && left <= right;
    default:
      return false;
  }
}

function isComparable(left, right) {
  const samePrimitiveType = typeof left === typeof right;
  return left !== undefined && right !== undefined && samePrimitiveType;
}
