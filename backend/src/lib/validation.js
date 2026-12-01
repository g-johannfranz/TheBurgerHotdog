import { HttpError } from "./httpError.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRONG_PASSWORD_PATTERN =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{12,}$/;

export function requiredString(value, field, { maxLength = 200 } = {}) {
    if (typeof value !== "string" || !value.trim()) {
        throw new HttpError(400, `${field} is required.`, "INVALID_INPUT");
    }

    const clean = value.trim();
    if (clean.length > maxLength) {
        throw new HttpError(
            400,
            `${field} must be ${maxLength} characters or fewer.`,
            "INVALID_INPUT",
        );
    }
    return clean;
}

export function optionalEmail(value, field = "Email") {
    if (value === undefined || value === null || value === "") return null;
    const email = requiredString(value, field, { maxLength: 254 }).toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
        throw new HttpError(400, `${field} must be a valid email address.`, "INVALID_EMAIL");
    }
    return email;
}

export function isoDate(value, field = "Date", { optional = false } = {}) {
    if (
        optional &&
        (value === undefined || value === null || value === "")
    ) {
        return null;
    }

    const date = requiredString(value, field, { maxLength: 10 });
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date.startsWith("0000") ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
    ) {
        throw new HttpError(400, `${field} must be a valid date.`, "INVALID_DATE");
    }
    return date;
}

export function requiredEmail(value, field = "Email") {
    const email = optionalEmail(value, field);
    if (!email) {
        throw new HttpError(400, `${field} is required.`, "INVALID_EMAIL");
    }
    return email;
}

export function strongPassword(value, field = "Password") {
    if (typeof value !== "string" || !STRONG_PASSWORD_PATTERN.test(value)) {
        throw new HttpError(
            400,
            `${field} must be at least 12 characters and include an uppercase letter, a lowercase letter, a number, and a symbol.`,
            "WEAK_PASSWORD",
        );
    }
    return value;
}

export function finiteNumber(value, field, { min = 0, integer = false } = {}) {
    const number = typeof value === "number" ? value : Number(value);
    if (
        !Number.isFinite(number) ||
        (integer && !Number.isInteger(number)) ||
        number < min
    ) {
        throw new HttpError(
            400,
            `${field} must be a valid ${integer ? "whole number" : "number"} of at least ${min}.`,
            "INVALID_NUMBER",
        );
    }
    return number;
}

export function oneOf(value, field, values) {
    if (!values.includes(value)) {
        throw new HttpError(400, `${field} is not supported.`, "INVALID_INPUT");
    }
    return value;
}
